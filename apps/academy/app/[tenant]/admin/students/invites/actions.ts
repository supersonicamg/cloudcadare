'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { ActionDenied, MfaRequired, requireActionAccess } from '@/lib/dal'

const NEED = { permission: 'enrollment.manage', feature: 'catalog.courses' } as const

function problem(e: unknown): string {
  if (e instanceof MfaRequired) return 'This needs the two-step check first. Open My account, enter your code, then try again.'
  if (e instanceof ActionDenied) return 'You do not have permission to do that.'
  return 'Something went wrong. Try again.'
}

const dbError = (m: string) =>
  m.includes('mfa_required') ? problem(new MfaRequired())
  : m.includes('not_allowed') ? problem(new ActionDenied())
  : m.includes('expiry_in_past') ? 'The access end date is in the past. Choose a later date.'
  : 'Could not save. Try again.'

export async function removeFromList(id: string, _form: FormData): Promise<void> {
  const a = await requireActionAccess(NEED)
  const { error } = await a.db.rpc('remove_from_learner_list', { p_id: z.uuid().parse(id) })
  if (error) throw new Error(dbError(error.message))
  revalidatePath('/admin/students', 'layout')
}

export async function extendEntry(id: string, form: FormData): Promise<void> {
  const until = z.iso.date().parse(form.get('until'))
  const a = await requireActionAccess(NEED)
  const { error } = await a.db.rpc('extend_learner_list_entry', { p_id: z.uuid().parse(id), p_expires: `${until}T23:59:59+05:30` })
  if (error) throw new Error(dbError(error.message))
  revalidatePath('/admin/students', 'layout')
}
