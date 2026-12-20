import Link from 'next/link'
import { can, requireAccess } from '@/lib/dal'
import { loadBatchRefs } from '@/lib/admin-people'
import { dateShort, nowMs, timeShort } from '@/lib/format'
import { weekday } from '@/lib/live'
import { Empty, PageHeader } from '../_components/ui'
import { Ico } from '../_components/icons'
import { Panel } from '../_components/panel'
import { ConfirmButton } from '../_components/confirm'
import { deleteBatch } from './actions'
import { NewBatchForm } from './new-form'

export const metadata = { title: 'Batches' }

export default async function Batches({ searchParams }: PageProps<'/[tenant]/admin/batches'>) {
  const sp = await searchParams
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' }, '/admin/batches')
  const now = new Date(nowMs()).toISOString()
  const [batches, courseRows, next] = await Promise.all([
    loadBatchRefs(a),
    a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title'),
    a.db.from('live_sessions').select('batch_id, starts_at').neq('status', 'cancelled').not('batch_id', 'is', null).gte('ends_at', now).order('starts_at').limit(300),
  ])
  if (courseRows.error) throw new Error('Courses could not be read')
  const nextOf = new Map<string, string>()
  for (const s of next.data ?? []) if (!nextOf.has(s.batch_id!)) nextOf.set(s.batch_id!, s.starts_at)

  const rows = await Promise.all(batches.map(async (b) => {
    const [students, listed, sessions] = await Promise.all([
      a.db.from('enrollments').select('id', { count: 'exact', head: true }).eq('batch_id', b.id).in('status', ['active', 'paused', 'completed']),
      a.db.from('access_whitelist').select('id', { count: 'exact', head: true }).eq('batch_id', b.id).eq('status', 'waiting'),
      a.db.from('lessons').select('id', { count: 'exact', head: true }).eq('batch_id', b.id).in('type', ['live', 'video']).is('deleted_at', null),
    ])
    return { ...b, students: students.count ?? 0, waiting: listed.count ?? 0, sessions: sessions.count ?? 0, next: nextOf.get(b.id) ?? null }
  }))
  const running = rows.filter((b) => b.courseIds.length && b.status !== 'completed' && b.status !== 'cancelled')
  const finished = rows.filter((b) => b.courseIds.length && (b.status === 'completed' || b.status === 'cancelled'))
  const unused = rows.filter((b) => !b.courseIds.length)
  const courseName = new Map(courseRows.data.map((c) => [c.id, c.title]))

  const list = (items: typeof rows) => (
    <div className="todo">
      {items.map((b) => (
        <Link key={b.id} href={`/admin/batches/${b.id}`}>
          <span className="ti"><Ico n="layers" /></span>
          <span>
            <b>{b.name}</b>
            <span className="s">
              {[
                courseRows.data.length > 1 && b.courseIds.map((c) => courseName.get(c)).filter(Boolean).join(', '),
                `${b.students} ${b.students === 1 ? 'student' : 'students'}${b.waiting ? `, ${b.waiting} invited and not in yet` : ''}`,
                `${b.sessions} ${b.sessions === 1 ? 'session' : 'sessions'}`,
                b.next ? `next class ${weekday(b.next)} ${dateShort(b.next)}, ${timeShort(b.next)}` : null,
                b.takesNew ? 'new payments join here' : null,
              ].filter(Boolean).join(' · ')}
            </span>
          </span>
          <Ico n="right" className="go" />
        </Link>
      ))}
    </div>
  )

  return (
    <>
      <PageHeader title="Batches">
        {courseRows.data.length > 0 && <Link className="btn" href="/admin/batches?new=1" scroll={false}><Ico n="plus" />New batch</Link>}
      </PageHeader>
      <div className="stack">
        <section className="pn" aria-label="Running batches">
          {running.length ? list(running) : (
            <Empty icon="layers" title={courseRows.data.length ? 'No batch is running' : 'Make a course first'}>
              {courseRows.data.length ? 'Create a batch, then add its students, sessions and class times.' : 'A batch is a group of students taking one course.'}
            </Empty>
          )}
        </section>
        {finished.length > 0 && (
          <section className="pn">
            <details className="fold"><summary>Finished batches ({finished.length})</summary>{list(finished)}</details>
          </section>
        )}
        {unused.length > 0 && can(a, 'batch.manage') && (
          <section className="pn">
            <details className="fold">
              <summary>Batches no course uses ({unused.length})</summary>
              <ul className="plain-list">
                {unused.map((b) => (
                  <li key={b.id}>
                    <span>{b.name}</span>
                    {!b.students && !b.waiting && !b.sessions && <ConfirmButton action={deleteBatch.bind(null, b.id)} label="Delete" name={`Delete ${b.name}`} yes="Yes, delete" question={`Delete ${b.name}?`} />}
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}
      </div>
      {sp.new && courseRows.data.length > 0 && (
        <Panel close="/admin/batches" title="New batch">
          <NewBatchForm courses={courseRows.data} batches={batches.map((b) => ({ id: b.id, name: b.name, courseIds: b.courseIds }))} />
        </Panel>
      )}
    </>
  )
}
