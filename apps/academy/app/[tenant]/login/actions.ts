'use server'

import { after } from 'next/server'
import { describeAuthError, parseLogin, parseSignUp, safeNext, type AccountError } from '@educore/core/accounts'
import { sendEmailCode } from '@educore/core/accounts/privileged'
import { emailCodeRequired } from '@/lib/email-code'
import { connect, join, type Connection } from '@/lib/auth-connect'
import { JOINED_PATH, autoJoinListed } from '@/lib/list-claim'

export type AuthState = Partial<AccountError> & { done?: string }

async function refuse(c: Connection, r: { error: string; closed?: boolean }): Promise<AuthState> {
  if (r.closed) await c.db.auth.signOut()
  return { error: r.error }
}

/** Sends the code after the answer has gone out, so the learner reaches the code screen without waiting for the mail server. */
function sendCodeSoon(opts: Parameters<typeof sendEmailCode>[0]) {
  after(() => sendEmailCode(opts).then(() => {}, (e) => console.error('email code failed:', e)))
}

const confirmPath = (next: string) => `/signup/confirm${next === '/' ? '' : `?next=${encodeURIComponent(next)}`}`

/**
 * Where a signed-in person goes. A learner whose email is not confirmed yet, and who has neither access nor a staff role
 * (those were vetted another way), goes to the confirm step first and is sent a fresh code (the database throttles it).
 */
async function destination({ db, tenantId }: Connection, tenant: { planeId: string | null }, memberId: string, next: string): Promise<string> {
  const [m, enrolled, roles] = await Promise.all([
    db.from('tenant_members').select('email_verified_at').eq('id', memberId).single(),
    db.from('enrollments').select('id').eq('member_id', memberId).in('status', ['active', 'paused', 'completed']).limit(1),
    db.from('member_roles').select('member_id').eq('member_id', memberId).limit(1),
  ])
  // The dashboard is the signed-in default page; a safe `next` still wins.
  const home = next === '/' ? '/dashboard' : next
  // Confirmed, no course yet, not staff: a row staff added after sign-up opens the course now (plan/16 §12).
  if (m.data?.email_verified_at && !enrolled.data?.length && !roles.data?.length && (await autoJoinListed(db, tenantId))) return JOINED_PATH
  if (roles.data?.length || m.data?.email_verified_at || enrolled.data?.length) return home
  if (!(await emailCodeRequired(db, tenantId))) return home
  sendCodeSoon({ memberId, tenantId, planeId: tenant.planeId })
  return confirmPath(next)
}

export async function signUp(_prev: AuthState, form: FormData): Promise<AuthState> {
  const parsed = parseSignUp(form)
  if (!parsed.ok) return { error: parsed.error, field: parsed.field }
  const c = await connect()
  if ('error' in c) return c

  const { name, email, password, whatsapp } = parsed.data
  const { data, error } = await c.db.auth.signUp({ email, password, options: { data: { full_name: name, whatsapp } } })
  if (error) return describeAuthError(error, 'signup')
  if (!data.session) {
    // Only happens when the project still asks for email confirmation, which cannot work without a mail server.
    console.error('sign-up returned no session: turn off "Confirm email" in the Supabase project (Authentication > Sign In / Providers > Email)')
    return { error: 'Sign-up is not fully set up yet. Contact the academy.' }
  }
  const joined = await join(c, name)
  if ('error' in joined) return refuse(c, joined)
  const next = safeNext(form.get('next'))
  if (!(await emailCodeRequired(c.db, c.tenantId))) return { done: next === '/' ? '/dashboard' : next }
  // Nothing is granted until the email is confirmed (plan/16 §4.1): the code goes out now, whoever the address belongs to.
  sendCodeSoon({ memberId: joined.memberId, tenantId: c.tenantId, planeId: c.planeId })
  return { done: confirmPath(next) }
}

export async function signIn(_prev: AuthState, form: FormData): Promise<AuthState> {
  const parsed = parseLogin(form)
  if (!parsed.ok) return { error: parsed.error, field: parsed.field }
  const c = await connect()
  if ('error' in c) return c

  const { data, error } = await c.db.auth.signInWithPassword(parsed.data)
  if (error) return describeAuthError(error, 'login')
  const joined = await join(c, data.user.user_metadata.full_name)
  if ('error' in joined) return refuse(c, joined)
  return { done: await destination(c, c, joined.memberId, safeNext(form.get('next'))) }
}
