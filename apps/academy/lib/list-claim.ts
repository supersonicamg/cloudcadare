import 'server-only'
import type { Access } from '@/lib/dal'
import { kickOutbox } from '@/lib/outbox'

/** Where a learner lands after the list opened their course: the dashboard with its one-time "Welcome" banner. */
export const JOINED_PATH = '/dashboard?joined=1'

/**
 * A learner whose confirmed email is on the learner list is enrolled without pressing anything (plan/16 §12).
 * The database does the matching: it looks only at the caller's own confirmed email, makes one enrolment and does
 * nothing on a second call, so calling this at every sign-in is safe. "Join my batch now" on the dashboard stays as
 * the fallback if this fails.
 *
 * Returns true when the learner now has access through the list (just joined, or already in).
 */
export async function autoJoinListed(db: Access['db'], tenantId: string): Promise<boolean> {
  const { data, error } = await db.rpc('claim_my_list_access', { p_tenant_id: tenantId })
  if (error) {
    console.error('claim_my_list_access failed:', error.message)
    return false
  }
  if (data === 'claimed') kickOutbox() // the "You are in" email
  return data === 'claimed'
}
