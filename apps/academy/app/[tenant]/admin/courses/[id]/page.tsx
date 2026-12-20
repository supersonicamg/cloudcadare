import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { recordingsConfig, recordingsTarget, videoServerFromEnv, videoUploadDirFromEnv } from '@educore/core/media'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess, type Access } from '@/lib/dal'
import { money } from '@/lib/money'
import { batchOfLessons, loadEnrolments, loadProgress, studentRights, topicCounts } from '@/lib/admin-students'
import { Card, Chip, PageHeader, Tabs } from '../../_components/ui'
import { Ico } from '../../_components/icons'
import { VideoUploader } from '../../_components/video-uploader'
import { AddVideos } from '../add-videos'
import { ConfirmButton } from '../../_components/confirm'
import { deleteCourse, setCourseAway, stopSelling } from '../actions'
import { EditCourseForm, PriceForm, type Head } from '../forms'
import { RecordingsPanel } from '../recordings-panel'
import { contentsLine, type ItemKind } from '@/lib/topic-items'
import { Glance, type Sale } from './glance'
import { Outline, lacksContent, type LessonRow, type SectionRow } from './outline'

export const metadata = { title: 'Course' }

const STATUS: Record<string, string> = { draft: 'Only your team can see it', review: 'In review', published: 'On the website', archived: 'Archived' }

async function loadSale(a: Access, courseId: string): Promise<Sale | null> {
  const { data: items } = await a.db.from('product_items').select('product_id').eq('course_id', courseId)
  if (!items?.length) return null
  const { data: prod } = await a.db.from('products').select('id, status').in('id', items.map((i) => i.product_id)).is('deleted_at', null).limit(1).maybeSingle()
  if (!prod) return null
  const { data: pr } = await a.db.from('prices').select('amount_minor, compare_at_minor, tax_rate_id').eq('product_id', prod.id).eq('is_active', true).eq('is_default', true).limit(1).maybeSingle()
  return { status: prod.status, price: pr?.amount_minor ?? null, compareAt: pr?.compare_at_minor ?? null, gst: Boolean(pr?.tax_rate_id) }
}

export default async function EditCourse({ params, searchParams }: PageProps<'/[tenant]/admin/courses/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const query = await searchParams
  const a = await requireAccess({ permission: 'course.view_all', feature: 'catalog.courses' }, `/admin/courses/${id}`)

  const { data: course } = await a.db.from('courses').select('*').eq('id', id).is('deleted_at', null).maybeSingle()
  if (!course) notFound()
  const manage = can(a, 'course.manage')
  const commerceOn = isEnabled(a.bundle.features, 'commerce.checkout') && holds(a, 'price.manage')
  const tab = query.tab === 'details' && manage ? 'details' : query.tab === 'price' && commerceOn ? 'price' : 'lessons'
  const published = course.status === 'published'
  const base = `/admin/courses/${id}`
  const canUpload = manage && Boolean(videoUploadDirFromEnv() && videoServerFromEnv())
    && isEnabled(a.bundle.features, 'core.media') && isEnabled(a.bundle.features, 'content.video') && can(a, 'content.upload')

  // Months only: the "parts" a course used to have inside a month are kept in the database but hidden (plan/18).
  const [secs, lessonData, sale] = await Promise.all([
    a.db.from('course_sections').select('id, label, title, position, is_published').eq('course_id', id).is('parent_id', null).is('deleted_at', null).order('position'),
    a.db.from('lessons').select('id, section_id, title, type, duration_seconds, is_preview, media_asset_id, external_url, written:body->>format, is_published, needs_look')
      .eq('course_id', id).is('deleted_at', null).order('position'),
    commerceOn ? loadSale(a, id) : Promise.resolve(null),
  ])
  const sections: SectionRow[] = secs.data ?? []
  const lessonIds = (lessonData.data ?? []).map((l) => l.id)
  const resData = lessonIds.length ? await a.db.from('lesson_resources').select('id, lesson_id, kind').in('lesson_id', lessonIds).is('deleted_at', null) : { data: [] as { id: string; lesson_id: string; kind: string }[] }
  const kinds = new Map<string, Partial<Record<ItemKind, number>>>()
  for (const r of resData.data ?? []) { const m = kinds.get(r.lesson_id) ?? {}; m[r.kind as ItemKind] = (m[r.kind as ItemKind] ?? 0) + 1; kinds.set(r.lesson_id, m) }
  const sectionIds = new Set(sections.map((s) => s.id))
  // Videos Mux is still preparing (imported recordings): they cannot be shown to students yet.
  const mediaIds = (lessonData.data ?? []).filter((l) => !l.is_published && l.media_asset_id).map((l) => l.media_asset_id!)
  const busy = mediaIds.length ? await a.db.from('media_assets').select('id').in('id', mediaIds).neq('status', 'ready') : { data: [] as { id: string }[] }
  const preparing = new Set((busy.data ?? []).map((m) => m.id))
  // Once a course has batches, a class recording with no batch is shown to no student: say so.
  const links = isEnabled(a.bundle.features, 'cohort.batches') ? await a.db.from('batch_courses').select('batches(id, name)').eq('course_id', id) : { data: [] }
  const batches = (links.data ?? []).flatMap((l) => (Array.isArray(l.batches) ? l.batches : l.batches ? [l.batches] : []))
  // Batch columns arrive with migration 40, so they are only read when the academy uses batches.
  const inBatch = batches.length ? await batchOfLessons(a, [id]) : new Map<string, string>()
  const recordingBatch = batches.length && lessonIds.length
    ? await a.db.from('lesson_resources').select('id, batch_id').in('lesson_id', lessonIds).eq('kind', 'recording').is('deleted_at', null)
    : { data: [] as { id: string; batch_id: string | null }[] }
  const noBatch = !batches.length ? 0
    : (lessonData.data ?? []).filter((l) => l.type === 'live' && !inBatch.has(l.id)).length
      + (recordingBatch.data ?? []).filter((r) => !r.batch_id && !inBatch.has((resData.data ?? []).find((x) => x.id === r.id)?.lesson_id ?? '')).length
  const recordings = recordingsConfig()
  const showRecordings = recordings?.academy === a.bundle.tenant.slug && manage && can(a, 'content.upload') && isEnabled(a.bundle.features, 'content.video')
  const lessons: LessonRow[] = (lessonData.data ?? []).filter((l) => sectionIds.has(l.section_id)).map((l) => ({ ...l, contents: contentsLine(kinds.get(l.id)), preparing: preparing.has(l.media_asset_id ?? ''),
    batch: batches.length && l.type === 'live' ? (batches.find((b) => b.id === inBatch.get(l.id))?.name ?? 'No batch yet') : null,
  }))
  const mode = tab === 'lessons' ? (query.show === 'empty' ? 'empty' : query.show === 'look' ? 'look' : null) : null
  const onlyEmpty = mode === 'empty'

  const enrolments = studentRights(a).progress ? (await loadEnrolments(a)).filter((e) => e.courseId === id) : null
  const students = enrolments ? new Set(enrolments.map((e) => e.memberId)).size : null
  const shownSections = new Set(sections.filter((s) => s.is_published).map((s) => s.id))
  const stats = enrolments?.length && tab === 'lessons'
    ? topicCounts(
      lessons.filter((l) => l.is_published && shownSections.has(l.section_id)).map((l) => ({
        id: l.id, title: l.title, courseId: id, sectionId: l.section_id, batchId: inBatch.get(l.id) ?? null, seconds: l.duration_seconds, type: l.type,
      })),
      enrolments, await loadProgress(a, { courseIds: [id] }))
    : null

  const lead = (
    <span className="page-sub">
      <Chip tone={published ? 'ok' : 'quiet'} dot>{STATUS[course.status] ?? course.status}</Chip>
      <span>{sections.length === 1 ? '1 month' : `${sections.length} months`} · {lessons.length === 1 ? '1 topic' : `${lessons.length} topics`}</span>
    </span>
  )
  const tabs = (
    <Tabs label="Course" current={tab === 'lessons' ? base : `${base}?tab=${tab}`} items={[
      { href: base, label: 'Topics' },
      ...(manage ? [{ href: `${base}?tab=details`, label: 'Details' }] : []),
      ...(commerceOn ? [{ href: `${base}?tab=price`, label: 'Price' }] : []),
    ]} />
  )
  const crumbs = [{ label: 'Courses', href: '/admin/courses' }, { label: course.title }]
  const head = { title: course.title, crumbs, lead, tabs }
  const uploads = canUpload && sections.length > 0

  if (tab === 'details') {
    const open = await a.db.from('enrollments').select('id', { count: 'exact', head: true }).eq('course_id', id).in('status', ['active', 'paused', 'completed'])
    const taken = open.error || !can(a, 'enrollment.view') ? null : (open.count ?? 0)
    const away = course.status === 'archived'
    return (
      <div className="stack">
      <EditCourseForm id={id} head={head} v={{
        title: course.title, subtitle: course.subtitle, summary: course.summary, level: course.level, deliveryMode: course.delivery_mode,
        estimatedMinutes: course.estimated_minutes, outcomes: course.outcomes, requirements: course.requirements,
        openEnrolment: ((course.settings ?? {}) as { enrolment?: string }).enrolment === 'open',
        sequential: ((course.settings ?? {}) as { sequential?: boolean }).sequential === true,
        certificate: isEnabled(a.bundle.features, 'learning.certificates') ? ((course.settings ?? {}) as { certificate?: boolean }).certificate !== false : null,
      }} />
      <Card title={away ? 'This course is put away' : 'Put this course away or delete it'} className="narrow"
        lead={away ? 'It is not on your website or in your course list.'
          : taken ? `${taken === 1 ? '1 student has' : `${taken} students have`} this course, so it cannot be put away or deleted. They would lose it.`
          : 'Putting it away keeps everything and takes it off your lists. Deleting cannot be undone here.'}>
        <div className="acts-row">
          {away && (
            <form action={setCourseAway.bind(null, id, false)}><button className="btn btn-line sm">Bring it back as a draft</button></form>
          )}
          {!away && taken === 0 && (
            <ConfirmButton action={setCourseAway.bind(null, id, true)} label="Put it away" yes="Yes, put it away" question="Take this course off your website and lists?" />
          )}
          {!published && taken === 0 && (
            <ConfirmButton action={deleteCourse.bind(null, id)} label="Delete course" yes="Yes, delete it" question={`Delete “${course.title}” and everything in it?`} />
          )}
        </div>
      </Card>
      </div>
    )
  }
  if (tab === 'price') return <Price id={id} a={a} sale={sale} head={head} />

  return (
    <>
      <PageHeader title={course.title} crumbs={crumbs} lead={lead}>
        {uploads && !mode && <a className={published || !can(a, 'course.publish') ? 'btn' : 'btn btn-line'} href="#add-videos"><Ico n="up" />Upload videos</a>}
      </PageHeader>
      {tabs}

      <div className="cols c2">
        <div className="stack">
          {noBatch > 0 && (
            <div role="status" className="note-line warn-line">
              <Ico n="alert" />
              <span>
                {noBatch === 1 ? '1 class recording has no batch' : `${noBatch} class recordings have no batch`}, so no student can see {noBatch === 1 ? 'it' : 'them'}.{' '}
                {batches.length === 1
                  ? <Link href={`/admin/batches/${batches[0]!.id}?course=${id}`} className="link">Add {noBatch === 1 ? 'it' : 'them'} to {batches[0]!.name}</Link>
                  : <Link href="/admin/batches" className="link">Choose a batch</Link>}
              </span>
            </div>
          )}
          {showRecordings && !mode && (
            <RecordingsPanel courseId={id} missing={recordings!.missing} target={recordingsTarget(course.settings)} batches={batches}
              months={sections.map((s) => ({ id: s.id, name: s.label ? `${s.label}: ${s.title}` : s.title }))} />
          )}
          <Outline courseId={id} a={a} sections={sections} lessons={lessons} manage={manage} mode={mode} base={base} stats={stats} />
        </div>

        <Glance id={id} slug={course.slug} published={published} canPublish={can(a, 'course.publish')} manage={manage} commerceOn={commerceOn} sale={sale}
          base={base} filtered={onlyEmpty} students={students}
          certificate={isEnabled(a.bundle.features, 'learning.certificates') ? ((course.settings ?? {}) as { certificate?: boolean }).certificate !== false : null}
          stats={{ lessons: lessons.length, ready: lessons.filter((l) => !lacksContent(l)).length, seconds: lessons.reduce((n, l) => n + (l.duration_seconds ?? 0), 0) }}
          months={sections.map((s) => {
            const own = lessons.filter((l) => l.section_id === s.id)
            return { id: s.id, title: s.title, lessons: own.length, need: own.filter(lacksContent).length }
          })}>
          {uploads && (
            <Card id="add-videos" title="Add videos">
              <AddVideos months={sections.map((s) => ({
                id: s.id, name: s.label && s.label !== s.title ? `${s.label}: ${s.title}` : s.title,
                box: <VideoUploader courseId={id} to={{ sectionId: s.id }} />,
              }))} />
            </Card>
          )}
          {manage && !canUpload && sections.length > 0 && (
            <p className="small">Uploading many videos at once is not set up for this academy. Add a topic, then open it to add its video.</p>
          )}
        </Glance>
      </div>
    </>
  )
}

function Price({ id, a, sale, head }: { id: string; a: Access; sale: Sale | null; head: Head }) {
  const selling = sale?.status === 'published'
  const title = selling ? 'This course is on sale' : 'This course is not on sale'
  const lead = selling ? 'Students pay this price to join.' : 'Set a price to start selling. Until then, students join only if you give them access, or if free joining is on in Details.'
  if (!can(a, 'price.manage')) {
    return (
      <>
        <PageHeader title={head.title} crumbs={head.crumbs} lead={head.lead} />
        {head.tabs}
        <Card title={title} lead={lead} className="narrow">
          <Link href={`/admin/mfa?next=${encodeURIComponent(`/admin/courses/${id}?tab=price`)}`} className="btn">Enter your security code to change the price</Link>
        </Card>
      </>
    )
  }
  return (
    <PriceForm courseId={id} head={head} title={title} lead={lead} price={sale?.price ?? null} compareAt={sale?.compareAt ?? null} gst={sale?.gst ?? true} selling={Boolean(selling)}
      now={selling && sale && sale.price !== null ? `${money(sale.price)}${sale.compareAt ? `, crossed out ${money(sale.compareAt)}` : ''}, ${sale.gst ? '18% GST included' : 'GST not included'}` : null}
      stop={selling ? <ConfirmButton action={stopSelling.bind(null, id)} label="Stop selling" yes="Yes, stop selling" question="Stop selling this course? Students who already joined keep their access." /> : null} />
  )
}
