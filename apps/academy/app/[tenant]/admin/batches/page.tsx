import Link from 'next/link'
import { requireAccess } from '@/lib/dal'
import { dateLong } from '@/lib/format'
import { Card, Empty, PageHeader, Tabs } from '../_components/ui'
import { studentPages } from '../_components/sections'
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
      <PageHeader title="Students" lead="Batches of one course share its lessons. Each batch sees only its own class recordings." />
      <Tabs label="Students" current="/admin/batches" items={studentPages(a)} />

      <div className="grid gap-5">
        <Card title="Your batches">
          {batches.length ? (
            <ul className="divide-y divide-border border-y border-border">
              {batches.map((b) => {
                const body = (
                  <>
                    <span className="block t-card !text-[17px] break-words">{b.name}</span>
                    <span className="block t-small">
                      {b.courses.length
                        ? `${b.courses.join(', ')}${b.start ? ` · from ${dateLong(b.start)}` : ''} · ${b.students} with access${b.waiting ? ` · ${b.waiting} not joined yet` : ''} · ${b.recordings} ${b.recordings === 1 ? 'recording' : 'recordings'}`
                        : 'Not used for a course yet. Choose it in the form below.'}
                    </span>
                  </>
                )
                return (
                  <li key={b.id}>
                    {b.courses.length
                      ? <Link href={`/admin/batches/${b.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 py-3 hover:bg-muted"><span className="min-w-0 flex-1">{body}</span><span className="t-label !text-primary">Students and recordings</span></Link>
                      : <div className="py-3">{body}</div>}
                  </li>
                )
              })}
            </ul>
          ) : <Empty icon="user" title="No batches yet">Create the first one below.</Empty>}
        </Card>

        <Card title="New batch">
          {courseRows.data.length
            ? <NewBatchForm courses={courseRows.data.map((c) => ({ id: c.id, title: c.title, hasBatch: taken.has(c.id) }))}
                unused={batches.filter((b) => !b.courses.length).map((b) => ({ id: b.id, name: b.name }))} />
            : <p className="t-body">Create a course first.</p>}
        </Card>
      </div>
    </>
  )
}
