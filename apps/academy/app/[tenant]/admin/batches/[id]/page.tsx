import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { can, requireAccess } from '@/lib/dal'
import { Card, PageHeader, Tabs } from '../../_components/ui'
import { Ico } from '../../_components/icons'
import { ConfirmButton } from '../../_components/confirm'
import { deleteBatch, setContent, setStudents } from '../actions'
import { EditBatchForm } from '../edit-form'
import { PickForm, type Pick } from '../pick-form'
import { ShowButton } from '../recording-controls'

export const metadata = { title: 'Batch' }

const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

type Row = Pick & { batchId: string | null }

export default async function Batch({ params, searchParams }: PageProps<'/[tenant]/admin/batches/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const sp = await searchParams
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' }, `/admin/batches/${id}`)

  const [batch, allBatches] = await Promise.all([
    a.db.from('batches').select('id, name, status, start_date, end_date, batch_courses(course_id, courses(title))').eq('id', id).maybeSingle(),
    a.db.from('batches').select('id, name'),
  ])
  if (!batch.data) notFound()
  const courses = batch.data.batch_courses.flatMap((l) => { const c = one(l.courses); return c ? [{ id: l.course_id, title: c.title }] : [] })
  const course = courses.find((c) => c.id === sp.course) ?? courses[0]
  if (!course) notFound()
  const names = new Map((allBatches.data ?? []).map((b) => [b.id, b.name]))
  const elsewhere = (batchId: string | null) => (batchId && batchId !== id ? `Now in ${names.get(batchId) ?? 'another batch'}` : null)
  const manageContent = can(a, 'course.manage')

  const [enrolled, listed, sections, lessons] = await Promise.all([
    a.db.from('enrollments').select('id, batch_id, tenant_members(display_name, email)').eq('course_id', course.id).in('status', ['active', 'paused', 'completed']).order('started_at', { ascending: false }).limit(1000),
    a.db.from('access_whitelist').select('id, batch_id, email_norm, full_name').eq('course_id', course.id).eq('status', 'waiting').order('created_at', { ascending: false }).limit(1000),
    a.db.from('course_sections').select('id, label, title, position').eq('course_id', course.id).is('parent_id', null).is('deleted_at', null).order('position'),
    a.db.from('lessons').select('id, section_id, title, type, batch_id, is_published, position, media_asset_id').eq('course_id', course.id).is('deleted_at', null).order('position'),
  ])
  if (enrolled.error || listed.error || sections.error || lessons.error) throw new Error('The batch could not be read')
  const resources = lessons.data.length
    ? await a.db.from('lesson_resources').select('id, lesson_id, title, kind, batch_id').in('lesson_id', lessons.data.map((l) => l.id)).is('deleted_at', null).order('position')
    : { data: [], error: null }
  if (resources.error) throw new Error('The batch could not be read')
  // A video still being prepared cannot be shown yet.
  const media = lessons.data.flatMap((l) => (l.type === 'live' && !l.is_published && l.media_asset_id ? [l.media_asset_id] : []))
  const busy = media.length ? await a.db.from('media_assets').select('id').in('id', media).neq('status', 'ready') : { data: [] as { id: string }[] }
  const preparing = new Set((busy.data ?? []).map((m) => m.id))

  const students: Row[] = [
    ...enrolled.data.map((e) => {
      const m = one(e.tenant_members)
      return { value: `e:${e.id}`, batchId: e.batch_id, label: m?.display_name || m?.email || 'Student', note: [m?.email, elsewhere(e.batch_id)].filter(Boolean).join(' · ') }
    }),
    ...listed.data.map((w) => ({ value: `w:${w.id}`, batchId: w.batch_id, label: w.full_name || w.email_norm, note: [w.full_name && w.email_norm, 'Not joined yet', elsewhere(w.batch_id)].filter(Boolean).join(' · ') })),
  ]

  // Lessons in reading order, month by month, each followed by its own study material.
  const recordings: Row[] = [], others: Row[] = []
  for (const s of sections.data) {
    const month = s.label ?? s.title
    for (const l of lessons.data.filter((x) => x.section_id === s.id)) {
      if (!['quiz', 'test', 'assignment'].includes(l.type)) {
        const recording = l.type === 'live'
        ;(recording ? recordings : others).push({
          value: `l:${l.id}`, batchId: l.batch_id, label: l.title,
          note: [month, !l.is_published && (recording ? l.batch_id === id && 'Hidden from students' : 'Hidden from students'), elsewhere(l.batch_id)].filter(Boolean).join(' · '),
          after: recording && manageContent && l.batch_id === id
            ? <ShowButton courseId={course.id} lessonId={l.id} title={l.title} shown={l.is_published} preparing={preparing.has(l.media_asset_id ?? '')} />
            : undefined,
        })
      }
      // Material of a lesson that belongs to a batch follows the lesson.
      if (l.batch_id) continue
      for (const r of resources.data.filter((x) => x.lesson_id === l.id)) {
        ;(r.kind === 'recording' ? recordings : others).push({ value: `r:${r.id}`, batchId: r.batch_id, label: r.title, note: [month, `in “${l.title}”`, elsewhere(r.batch_id)].filter(Boolean).join(' · ') })
      }
    }
  }

  const split = (rows: Row[]) => ({ inside: rows.filter((r) => r.batchId === id), outside: rows.filter((r) => r.batchId !== id) })
  const st = split(students), rec = split(recordings), oth = split(others)
  const loose = recordings.filter((r) => !r.batchId).length

  return (
    <>
      <PageHeader title={batch.data.name} back={{ href: '/admin/batches', label: 'All batches' }} lead={course.title} />
      <Tabs label="Course" current={`/admin/batches/${id}?course=${course.id}`} items={courses.map((c) => ({ href: `/admin/batches/${id}?course=${c.id}`, label: c.title }))} />

      <div className="stack">
        {can(a, 'batch.manage') && (
          <Card title="Batch details">
            <details className="disc">
              <summary><Ico n="down" />Change the name, dates or status</summary>
              <div className="stack" style={{ marginTop: 16 }}>
                <EditBatchForm id={id} name={batch.data.name} status={batch.data.status} start={batch.data.start_date ?? ''} end={batch.data.end_date ?? ''} />
                {!st.inside.length && !rec.inside.length && !oth.inside.length && (
                  <div><ConfirmButton action={deleteBatch.bind(null, id)} label="Delete this batch" yes="Yes, delete it" question="Delete this empty batch?" /></div>
                )}
              </div>
            </details>
          </Card>
        )}
        <Card title={`Students in this batch (${st.inside.length})`} lead="A student is in one batch of a course at a time.">
          <div className="stack">
            {st.inside.length
              ? <PickForm key="in" action={setStudents.bind(null, course.id, null)} items={st.inside} button="Take out of this batch" quiet legend="Students in this batch" />
              : <p className="tl-empty">No students yet.</p>}
            {st.outside.length > 0 && (
              <div className="stack" style={{ gap: 12 }}>
                <h3 className="h3">Add students</h3>
                <PickForm key="out" action={setStudents.bind(null, course.id, id)} items={st.outside} button="Add to this batch" legend="Students not in this batch" />
              </div>
            )}
            <p className="small">Someone missing? <Link href="/admin/students/add" className="link">Add them</Link> and choose this batch.</p>
          </div>
        </Card>

        {manageContent ? (
          <>
            <Card title={`Class recordings of this batch (${rec.inside.length})`} lead="Only this batch sees these. A recording you add here is shown to them straight away.">
              <div className="stack">
                {loose > 0 && <div role="status" className="note-line warn-line"><Ico n="alert" /><span>{loose === 1 ? '1 recording has' : `${loose} recordings have`} no batch yet. No student can see {loose === 1 ? 'it' : 'them'}.</span></div>}
                {rec.inside.length
                  ? <PickForm key="in" action={setContent.bind(null, course.id, id, false)} items={rec.inside} button="Take out of this batch" quiet legend="Recordings of this batch" />
                  : <p className="tl-empty">No recordings yet.</p>}
                {rec.outside.length > 0 && (
                  <div className="stack" style={{ gap: 12 }}>
                    <h3 className="h3">Add recordings</h3>
                    <PickForm key="out" action={setContent.bind(null, course.id, id, true)} items={rec.outside} button="Add to this batch" legend="Recordings not in this batch" />
                  </div>
                )}
              </div>
            </Card>

            <Card title="Other lessons and files" lead="Every batch sees these, unless you give one to a batch.">
              <details className="disc">
                <summary><Ico n="down" />Show lessons and files ({oth.inside.length} only for this batch)</summary>
                <div className="stack" style={{ marginTop: 16 }}>
                  {oth.inside.length > 0 && (
                    <div className="stack" style={{ gap: 12 }}>
                      <h3 className="h3">Only for this batch</h3>
                      <PickForm key="in" action={setContent.bind(null, course.id, id, false)} items={oth.inside} button="Share with every batch" quiet legend="Lessons and files of this batch" />
                    </div>
                  )}
                  {oth.outside.length > 0 && (
                    <div className="stack" style={{ gap: 12 }}>
                      <h3 className="h3">Shared or in another batch</h3>
                      <PickForm key="out" action={setContent.bind(null, course.id, id, true)} items={oth.outside} button="Keep for this batch only" quiet legend="Other lessons and files" />
                    </div>
                  )}
                </div>
              </details>
            </Card>
          </>
        ) : <p className="small">Recordings are added by people who can edit courses.</p>}
      </div>
    </>
  )
}
