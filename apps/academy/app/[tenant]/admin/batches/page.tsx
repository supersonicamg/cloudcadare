import Link from 'next/link'
import { can, requireAccess } from '@/lib/dal'
import { dateLong } from '@/lib/format'
import { Card, Empty, PageHeader } from '../_components/ui'
import { Ico } from '../_components/icons'
import { ConfirmButton } from '../_components/confirm'
import { deleteBatch } from './actions'
import { NewBatchForm } from './new-form'

export const metadata = { title: 'Batches' }

const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function Batches() {
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' }, '/admin/batches')
  const [batchRows, courseRows] = await Promise.all([
    a.db.from('batches').select('id, name, start_date, batch_courses(course_id, courses(title))').order('created_at', { ascending: false }).limit(100),
    a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title'),
  ])
  if (batchRows.error || courseRows.error) throw new Error('Batches could not be read')

  const batches = await Promise.all(batchRows.data.map(async (b) => {
    const [students, listed, lessons, items] = await Promise.all([
      a.db.from('enrollments').select('id', { count: 'exact', head: true }).eq('batch_id', b.id).in('status', ['active', 'paused', 'completed']),
      a.db.from('access_whitelist').select('id', { count: 'exact', head: true }).eq('batch_id', b.id).eq('status', 'waiting'),
      a.db.from('lessons').select('id', { count: 'exact', head: true }).eq('batch_id', b.id).eq('type', 'live').is('deleted_at', null),
      a.db.from('lesson_resources').select('id', { count: 'exact', head: true }).eq('batch_id', b.id).eq('kind', 'recording').is('deleted_at', null),
    ])
    return {
      id: b.id, name: b.name, start: b.start_date,
      courses: b.batch_courses.flatMap((l) => { const c = one(l.courses); return c ? [c.title] : [] }),
      courseIds: b.batch_courses.map((l) => l.course_id),
      students: students.count ?? 0, waiting: listed.count ?? 0, recordings: (lessons.count ?? 0) + (items.count ?? 0),
    }
  }))
  const taken = new Set(batches.flatMap((b) => b.courseIds))

  return (
    <>
      <PageHeader title="Batches" lead="Batches of one course share its lessons. Each batch sees only its own class recordings." />

      <div className="stack">
        <Card title="Your batches">
          {batches.length ? (
            <div className="todo">
              {batches.map((b) => {
                const body = (
                  <>
                    <span className="ti"><Ico n="users" /></span>
                    <span>
                      <b>{b.name}</b>
                      <span className="s">
                        {b.courses.length
                          ? `${b.courses.join(', ')}${b.start ? ` · from ${dateLong(b.start)}` : ''} · ${b.students} with access${b.waiting ? ` · ${b.waiting} not joined yet` : ''} · ${b.recordings} ${b.recordings === 1 ? 'recording' : 'recordings'}`
                          : 'Not used for a course yet. Choose it in the form below.'}
                      </span>
                    </span>
                  </>
                )
                return b.courses.length
                  ? <Link key={b.id} href={`/admin/batches/${b.id}`} aria-label={`${b.name}: students and recordings`}>{body}<Ico n="right" className="go" /></Link>
                  : <div key={b.id} className="li">{body}{can(a, 'batch.manage') && !b.students && !b.waiting && !b.recordings && <ConfirmButton action={deleteBatch.bind(null, b.id)} label="Delete" name={`Delete ${b.name}`} yes="Yes, delete" question={`Delete ${b.name}?`} />}</div>
              })}
            </div>
          ) : <Empty icon="users" title="No batches yet">Create the first one below.</Empty>}
        </Card>

        <Card title="New batch">
          {courseRows.data.length
            ? <NewBatchForm courses={courseRows.data.map((c) => ({ id: c.id, title: c.title, hasBatch: taken.has(c.id) }))}
                unused={batches.filter((b) => !b.courses.length).map((b) => ({ id: b.id, name: b.name }))} />
            : <p className="tl-empty">Create a course first.</p>}
        </Card>
      </div>
    </>
  )
}
