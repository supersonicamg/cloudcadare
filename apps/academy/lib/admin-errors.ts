import 'server-only'
import { ActionDenied, MfaRequired } from '@/lib/dal'

// What staff are told when something is refused. Plain words, never the database's own.

export const NEEDS_CODE = 'This needs your two-step code first. Reload the page and you will be asked for it.'

export function actionMessage(e: unknown): string {
  if (e instanceof MfaRequired) return NEEDS_CODE
  if (e instanceof ActionDenied) return 'You do not have permission to do that.'
  console.error('admin action:', e instanceof Error ? e.message : e)
  return 'Something went wrong. Try again.'
}

export function dbMessage(m: string): string {
  if (m.includes('mfa_required')) return NEEDS_CODE
  if (m.includes('not_allowed')) return 'You do not have permission to do that.'
  if (m.includes('expiry_in_past')) return 'That date is in the past. Choose a later one.'
  if (m.includes('member_not_found')) return 'Their account is suspended. Let them back in first.'
  if (m.includes('course_not_found')) return 'That course was not found.'
  if (m.includes('batch_not_found')) return 'That batch is not for this course.'
  if (m.includes('too_many_entries')) return 'Add at most 500 people at a time.'
  if (m.includes('name_taken')) return 'A batch with this name already exists.'
  if (m.includes('already_has_access')) return 'They already have this course.'
  console.error('admin database:', m)
  return 'Could not save. Try again.'
}
