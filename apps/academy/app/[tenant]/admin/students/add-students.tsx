import Link from 'next/link'
import { isEnabled } from '@educore/features'
import { can, requireAccess } from '@/lib/dal'
import { loadBatchRefs } from '@/lib/admin-people'
import { AddForm, type BatchChoice } from './add-form'

/** A batch's own access end, else six months after it finishes (the rule invited people already had). */
export function accessDay(b: { accessUntil: string | null; endDate: string | null }): string {
  if (b.accessUntil) return b.accessUntil
  if (!b.endDate) return ''
  const d = new Date(`${b.endDate}T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + 6)
  return d.toISOString().slice(0, 10)
}

export async function AddStudentsPanel({ batchId, close }: { batchId: string | null; close: string }) {
  const a = await requireAccess({ permission: 'member.view' }, close)
  if (!isEnabled(a.bundle.features, 'catalog.courses') || !can(a, 'enrollment.manage')) {
    return (
      <div className="sect">
        <p>Adding students needs your two-step code.</p>
        <div><Link className="btn sm" href={`/admin/mfa?next=${encodeURIComponent(`${close}?add=1`)}`}>Enter the code</Link></div>
      </div>
    )
  }
  const [courses, batches] = await Promise.all([
    a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title'),
    loadBatchRefs(a),
  ])
  if (!courses.data?.length) return <div className="sect"><p>Make a course first, then add students to it.</p></div>
  const choices: BatchChoice[] = batches.filter((b) => b.status !== 'cancelled' && b.status !== 'completed')
    .map((b) => ({ id: b.id, name: b.name, courseIds: b.courseIds, until: accessDay(b), takesNew: b.takesNew }))
  return <AddForm courses={courses.data} batches={choices} first={batchId} close={close} />
}
