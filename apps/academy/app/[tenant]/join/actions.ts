'use server'

import { describeAuthError, parseInvite, type AccountField } from '@educore/core/accounts'
import { addInvitedMember, confirmInvitedEmail, createInvitedAccount, readInvite } from '@educore/core/accounts/privileged'
import { connect, join } from '@/lib/auth-connect'
import { JOINED_PATH, autoJoinListed } from '@/lib/list-claim'

// The personal link in an invite (plan/20 §6): choose a password and you are in. The token in the link is checked again
// here; the email address is taken from the invite, never from the form.

export interface JoinState { error?: string; field?: AccountField; done?: string; /** The address already has an account. */ exists?: boolean }

const GONE = 'This link does not work any more. Ask the academy to send a new one.'

export async function acceptInvite(token: string, previous: JoinState, form: FormData): Promise<JoinState> {
  const parsed = parseInvite(form)
  if (!parsed.ok) return { error: parsed.error, field: parsed.field, exists: previous.exists }
  const c = await connect()
  if ('error' in c) return c
  const found = await readInvite(c.tenantId, String(token))
  if (!('invite' in found)) return { error: GONE }
  const { invite } = found
  const { name, password, whatsapp } = parsed.data

  const made = await createInvitedAccount({ email: invite.email, password, name, phone: whatsapp })
  if (made === 'weak') return { error: 'Choose a stronger password.', field: 'password' }
  if (made === 'failed') return { error: 'We could not create your account. Try again in a minute.' }

  const { data, error } = await c.db.auth.signInWithPassword({ email: invite.email, password })
  if (error) {
    if (made === 'exists' && error.code === 'invalid_credentials') {
      return { exists: true, field: 'password', error: 'You already have an account with this email. Enter the password you use for it.' }
    }
    return { ...describeAuthError(error, 'login'), exists: made === 'exists' }
  }

  const joined = await join(c, name)
  let memberId = 'memberId' in joined ? joined.memberId : null
  if (!memberId && 'closed' in joined && joined.closed) memberId = await addInvitedMember(c.tenantId, data.user.id, invite.email, name)
  if (!memberId) {
    await c.db.auth.signOut()
    return { error: 'error' in joined ? joined.error : 'We could not finish signing you in.' }
  }
  await confirmInvitedEmail(c.tenantId, memberId, invite.email)
  return { done: (await autoJoinListed(c.db, c.tenantId)) ? JOINED_PATH : '/dashboard' }
}
