'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { setTeamRole, type TeamResult } from '@educore/core/accounts/privileged'
import { ActionDenied, MfaRequired, requireActionAccess, type Access } from '@/lib/dal'
import type { KeepState } from '@/lib/use-keep-form'
import { ROLES } from './roles'

const NEED = { permission: 'role.manage' } as const
const role = z.enum(ROLES.map((r) => r.key) as [string, ...string[]])

const PROBLEM: Record<Exclude<TeamResult, 'ok'>, string> = {
  not_found: 'That person was not found, or their account is suspended.',
  self: 'You cannot change your own role. Ask another owner or administrator.',
  owner_only: 'Only an owner can add, change or remove an owner.',
  last_owner: 'This is the only owner. Make someone else an owner first.',
  unverified: 'They have not confirmed their email yet. Ask them to sign in and confirm it, then add them.',
  no_role: 'That role is not set up for your academy.',
  failed: 'Could not save. Try again.',
}

function message(e: unknown): string {
  if (e instanceof MfaRequired) return 'This needs the two-step check first. Open My account, enter your code, then try again.'
  if (e instanceof ActionDenied) return 'You do not have permission to do that.'
  return 'Something went wrong. Try again.'
}

/** With the email code on, only a proven address can join the team: anyone can sign up with any address. */
async function set(a: Access, memberId: string, key: string | null): Promise<TeamResult> {
  const { data } = await a.db.from('tenant_settings').select('learning').eq('tenant_id', a.bundle.tenant.id).maybeSingle()
  const needVerified = (data?.learning as { email_code?: string } | null)?.email_code !== 'off'
  const r = await setTeamRole({ tenantId: a.bundle.tenant.id, planeId: a.bundle.tenant.planeId, memberId: a.memberId, userId: a.userId }, memberId, key, needVerified)
  if (r === 'ok') revalidatePath('/admin/team')
  return r
}

export async function addToTeam(_s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), role }).safeParse({ email: form.get('email'), role: form.get('role') })
  if (!parsed.success) return { error: 'Enter their email and choose a role.' }
  try {
    const a = await requireActionAccess(NEED)
    const { data, error } = await a.db.from('tenant_members').select('id, display_name').eq('email', parsed.data.email).neq('status', 'erased').maybeSingle()
    if (error) return { error: 'Could not look them up. Try again.' }
    if (!data) return { error: 'No account uses that email. Ask them to sign up on your website first, then add them here.' }
    const r = await set(a, data.id, parsed.data.role)
    return r === 'ok' ? { saved: true, message: `${data.display_name || parsed.data.email} is on the team now.` } : { error: PROBLEM[r] }
  } catch (e) {
    return { error: message(e) }
  }
}

export async function changeRole(memberId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({ id: z.uuid(), role }).safeParse({ id: memberId, role: form.get('role') })
  if (!parsed.success) return { error: 'Choose a role.' }
  try {
    const a = await requireActionAccess(NEED)
    const r = await set(a, parsed.data.id, parsed.data.role)
    return r === 'ok' ? { saved: true, message: 'Saved.' } : { error: PROBLEM[r] }
  } catch (e) {
    return { error: message(e) }
  }
}

export async function removeFromTeam(memberId: string, _s: KeepState, _form: FormData): Promise<KeepState> {
  try {
    const a = await requireActionAccess(NEED)
    const r = await set(a, z.uuid().parse(memberId), null)
    return r === 'ok' ? { saved: true, message: 'Removed from the team.' } : { error: PROBLEM[r] }
  } catch (e) {
    return { error: message(e) }
  }
}
