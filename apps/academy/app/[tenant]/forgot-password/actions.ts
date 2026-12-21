'use server'

import { cookies, headers } from 'next/headers'
import { after } from 'next/server'
import { createServerDb, getPlane } from '@educore/auth'
import { parseReset, parseResetRequest, type AccountError } from '@educore/core/accounts'
import { resetPassword, sendPasswordResetCode } from '@educore/core/accounts/privileged'
import { tenantFromHost } from '@/lib/dal'
import { JOINED_PATH, autoJoinListed } from '@/lib/list-claim'

// Forgot password: ask for a code, then send the code back with the new password (migration 39).

/** `sentTo`: the address we were asked about, so the page moves to the code step. */
export type ResetState = Partial<AccountError> & { sentTo?: string; done?: string }

const NO_ACADEMY = 'This academy is not available.'

export async function requestReset(_prev: ResetState, form: FormData): Promise<ResetState> {
  const parsed = parseResetRequest(form)
  if (!parsed.ok) return { error: parsed.error, field: parsed.field }
  const tenant = await tenantFromHost()
  if (!tenant) return { error: NO_ACADEMY }
  const { email } = parsed.data
  // The same answer for every address, given before any mail goes out, so nobody can find out who has an account.
  after(() => sendPasswordResetCode({ email, tenantId: tenant.tenant.id, planeId: tenant.tenant.planeId })
    .catch((e) => console.error('password code email failed:', e)))
  return { sentTo: email }
}

export async function setNewPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const parsed = parseReset(form)
  if (!parsed.ok) return { error: parsed.error, field: parsed.field }
  const tenant = await tenantFromHost()
  if (!tenant) return { error: NO_ACADEMY }
  const { email, code, password } = parsed.data

  const result = await resetPassword({ email, code, password, tenantId: tenant.tenant.id, planeId: tenant.tenant.planeId })
  if (result === 'refused') return { error: 'That code is not right, or it has run out. Use the newest email, or send a new code.', field: 'code' }
  // The code is not used up by these, so the person only changes the password and presses the button again.
  if (result === 'weak_password') return { error: 'Choose a stronger password: longer, with a mix of letters and numbers.', field: 'password' }
  if (result === 'same_password') return { error: 'That is your old password. Choose a new one.', field: 'password' }
  if (result === 'failed') return { error: 'We could not change your password. Try again in a moment. Your code still works.' }

  // Log them in with the new password, and log out every other device.
  const ua = (await headers()).get('user-agent')?.slice(0, 300)
  const db = createServerDb(getPlane(tenant.tenant.planeId), await cookies(), ua ? { headers: { 'User-Agent': ua } } : undefined)
  const { error } = await db.auth.signInWithPassword({ email, password })
  if (error) return { done: '/login' }
  const { error: others } = await db.auth.signOut({ scope: 'others' })
  if (others) console.error('could not log out other devices:', others.message)
  // The code proved the email, so someone on the learner list gets their course now.
  return { done: (await autoJoinListed(db, tenant.tenant.id)) ? JOINED_PATH : '/dashboard' }
}
