import 'server-only'
import { getPlane } from '@educore/auth'
import { createPrivilegedDb } from '@educore/auth/privileged'
import { makeInviteToken, readInviteToken } from '../invite-token'

// The personal link in an invite (plan/20 §6). The person holding it may not have an account yet, so these run with the
// service key. THE TOKEN IS THE PROOF: every function here either checks it or is called only after it was checked.

const db = () => createPrivilegedDb(getPlane(null))
const secret = () => {
  const s = process.env.SUPABASE_SECRET_KEY
  if (!s) throw new Error('Missing env SUPABASE_SECRET_KEY')
  return s
}
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

/** The link for one row of the invite list. A new one each time; all of them stop once the person joins. */
export const inviteUrl = (origin: string, listId: string) => `${origin}/join/${makeInviteToken(listId, secret())}`

export interface Invite { listId: string; email: string; name: string | null; phone: string | null; course: string; batch: string | null }
export type InviteLookup = { invite: Invite } | { problem: 'bad' | 'expired' | 'used' }

export async function readInvite(tenantId: string, token: string): Promise<InviteLookup> {
  const read = readInviteToken(token, secret())
  if ('problem' in read) return read
  // `*`: the phone column arrives with migration 41.
  const { data, error } = await db().from('access_whitelist').select('*, courses(title), batches(name)').eq('tenant_id', tenantId).eq('id', read.listId).maybeSingle()
  if (error) throw new Error(`invite read failed: ${error.message}`)
  if (!data) return { problem: 'bad' }
  if (data.status !== 'waiting' || (data.expires_at && Date.parse(data.expires_at) <= Date.now())) return { problem: 'used' }
  return {
    invite: {
      listId: data.id, email: data.email_norm, name: data.full_name, phone: (data as { phone?: string | null }).phone ?? null,
      course: one(data.courses)?.title ?? 'your course', batch: one(data.batches)?.name ?? null,
    },
  }
}

/** Makes the account for an invited address, already confirmed: the link reached them. */
export async function createInvitedAccount(v: { email: string; password: string; name: string; phone: string | null }): Promise<'created' | 'exists' | 'weak' | 'failed'> {
  const { error } = await db().auth.admin.createUser({
    email: v.email, password: v.password, email_confirm: true,
    user_metadata: { full_name: v.name, ...(v.phone ? { whatsapp: v.phone } : {}) },
  })
  if (!error) return 'created'
  if (error.code === 'email_exists' || error.code === 'user_already_exists') return 'exists'
  if (error.code === 'weak_password') return 'weak'
  console.error('invited account:', error.code, error.message)
  return 'failed'
}

/**
 * For an invite-only academy, where signing up is closed: the invite is the permission to join. Adds the membership and
 * the student role if they are not there. A suspended person is not let back in.
 */
export async function addInvitedMember(tenantId: string, userId: string, email: string, name: string): Promise<string | null> {
  const d = db()
  const had = await d.from('tenant_members').select('id, status').eq('tenant_id', tenantId).eq('user_id', userId).maybeSingle()
  if (had.data) return had.data.status === 'active' ? had.data.id : null
  const added = await d.from('tenant_members').insert({ tenant_id: tenantId, user_id: userId, email, display_name: name, status: 'active' }).select('id').single()
  if (added.error) { console.error('invited member:', added.error.message); return null }
  const role = await d.from('roles').select('id').eq('tenant_id', tenantId).eq('key', 'student').maybeSingle()
  if (role.data) await d.from('member_roles').insert({ tenant_id: tenantId, member_id: added.data.id, role_id: role.data.id })
  return added.data.id
}

/** The link proves the address, so no 6-digit code is asked for. Only the member whose address the invite names. */
export async function confirmInvitedEmail(tenantId: string, memberId: string, email: string): Promise<boolean> {
  const d = db()
  const { data, error } = await d.from('tenant_members').select('email, email_verified_at').eq('tenant_id', tenantId).eq('id', memberId).maybeSingle()
  if (error || !data || String(data.email).toLowerCase() !== email) return false
  if (data.email_verified_at) return true
  const saved = await d.from('tenant_members').update({ email_verified_at: new Date().toISOString() }).eq('tenant_id', tenantId).eq('id', memberId)
  return !saved.error
}

/**
 * The phone numbers pasted with a list, kept on the invite until the person joins. Best effort: a number that cannot be
 * saved never stops the invite (the column arrives with migration 41).
 */
export async function setInvitePhones(tenantId: string, courseId: string, entries: { email: string; phone: string }[]): Promise<void> {
  for (const e of entries) {
    const { error } = await db().from('access_whitelist').update({ phone: e.phone }).eq('tenant_id', tenantId).eq('course_id', courseId).eq('email_norm', e.email)
    if (error) { console.error('invite phone:', error.message); return }
  }
}
