import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { humanSize, resolvePlayback, videoServerFromEnv, videoUploadDirFromEnv } from '@educore/core/media'
import { isEnabled } from '@educore/features'
import { can, requireAccess } from '@/lib/dal'
import { dateLong } from '@/lib/format'
import { batchOfLessons, loadEnrolments, loadProgress, sees, studentRights } from '@/lib/admin-students'
import { Card, Chip, Empty } from '../../../../_components/ui'
import { FileDrop } from '../../../../_components/file-drop'
import { VideoUploader } from '../../../../_components/video-uploader'
import { Ico } from '../../../../_components/icons'
import { LessonForm } from './lesson-form'
import { StudyMaterial, type MaterialRow } from './study-material'
import { VideoPlayer } from '../../../../../learn/_components/video-player'
import { ShowSwitch } from './show-switch'
import { BatchChoice } from '../../../../batches/recording-controls'
import { TopicStats } from './stats'

export const metadata = { title: 'Topic' }

const TYPE: Record<string, string> = { video: 'Video topic', live: 'Class recording', article: 'Reading page', external_link: 'Web link', pdf: 'PDF', download: 'File to download', image: 'Picture', lab: 'Lab', document: 'Document' }

export default async function EditLesson({ params }: PageProps<'/[tenant]/admin/courses/[id]/lessons/[lessonId]'>) {
  const { id, lessonId } = await params
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(lessonId).success) notFound()
  const a = await requireAccess({ permission: 'course.manage', feature: 'catalog.courses' }, `/admin/courses/${id}/lessons/${lessonId}`)

  const { data: l } = await a.db.from('lessons').select('*').eq('id', lessonId).eq('course_id', id).is('deleted_at', null).maybeSingle()
  if (!l) notFound()
  if (l.type === 'quiz') redirect(`/admin/courses/${id}/quiz/${lessonId}`)

  const f = a.bundle.features
  const isVideo = l.type === 'video' || l.type === 'live'
  const isFile = l.type === 'pdf' || l.type === 'download'
  const { data: media } = l.media_asset_id
    ? await a.db.from('media_assets').select('title, size_bytes, status').eq('id', l.media_asset_id).maybeSingle()
    : { data: null }

  const mayVideo = isEnabled(f, 'content.video') && can(a, 'content.upload')
  const mayUpload = isEnabled(f, 'core.media') && can(a, 'content.upload') && isEnabled(f, isVideo ? 'content.video' : l.type === 'pdf' ? 'content.documents' : 'content.downloads')
  const toServer = Boolean(videoUploadDirFromEnv() && videoServerFromEnv())
  const playback = isVideo && l.media_asset_id ? await resolvePlayback(a.bundle.tenant.id, l.media_asset_id) : null

  const text = ((l.body ?? {}) as { text?: string }).text ?? ''
  const hasContent = isVideo ? Boolean(l.media_asset_id || l.external_url) : isFile ? Boolean(l.media_asset_id) : l.type === 'article' ? text.trim().length > 0 : Boolean(l.external_url)
  const hasVideo = Boolean(l.media_asset_id || l.external_url)
  const base = `/admin/courses/${id}`

  // Study material under this topic, and the other topics of the course that look like study material (to move in).
  const [resData, others] = await Promise.all([
    a.db.from('lesson_resources').select('id, kind, title, media_asset_id, external_url, body, allow_download').eq('lesson_id', lessonId).is('deleted_at', null).order('position').order('created_at'),
    a.db.from('lessons').select('id, title, type, section_id, position').eq('course_id', id).is('deleted_at', null).neq('id', lessonId).order('position'),
  ])
  const material: MaterialRow[] = (resData.data ?? []).map((r) => ({
    id: r.id, kind: r.kind, title: r.title, hasFile: Boolean(r.media_asset_id), externalUrl: r.external_url,
    text: ((r.body ?? {}) as { text?: string }).text ?? '', allowDownload: r.allow_download,
  }))
  const MOVABLE = ['pdf', 'image', 'article', 'external_link', 'lab', 'document', 'download', 'live']
  const loose = (others.data ?? []).filter((o) => MOVABLE.includes(o.type)).map((o) => ({ id: o.id, label: `${TYPE[o.type] ?? o.type}: ${o.title}` }))
  const mayFiles = isEnabled(f, 'core.media') && can(a, 'content.upload') && (isEnabled(f, 'content.documents') || isEnabled(f, 'content.downloads'))

  // Where this topic sits, and how students do with it.
  const [course, months, siblings] = await Promise.all([
    a.db.from('courses').select('title').eq('id', id).maybeSingle(),
    a.db.from('course_sections').select('id, label, title, is_published').eq('course_id', id).is('parent_id', null).is('deleted_at', null).order('position'),
    a.db.from('lessons').select('id').eq('section_id', l.section_id).eq('is_published', true).is('deleted_at', null).order('position'),
  ])
  const month = (months.data ?? []).find((m) => m.id === l.section_id)
  const monthNo = (months.data ?? []).filter((m) => m.is_published).findIndex((m) => m.id === l.section_id) + 1
  const topicNo = (siblings.data ?? []).findIndex((x) => x.id === lessonId) + 1
  const number = l.is_published && monthNo && topicNo ? `Topic ${monthNo}.${topicNo}` : null

  let stats: { finished: number; of: number; watched: number | null; stops: number[] } | null = null
  if (studentRights(a).progress && l.is_published) {
    const [enrolments, watches, batched] = await Promise.all([loadEnrolments(a), loadProgress(a, { lessonId }), batchOfLessons(a, [id])])
    const audience = new Set(enrolments.filter((e) => sees(e, { courseId: id, batchId: batched.get(lessonId) ?? null })).map((e) => e.memberId))
    const seen = watches.filter((w) => audience.has(w.memberId))
    stats = {
      of: audience.size,
      finished: seen.filter((w) => w.done).length,
      watched: seen.length ? Math.round(seen.reduce((n, w) => n + (w.done ? 100 : w.pct), 0) / seen.length) : null,
      stops: seen.filter((w) => !w.done).map((w) => w.position),
    }
  }

  const ready = !media || media.status === 'ready'
  // A class recording of a course with batches is seen by one batch only, so it is chosen here too.
  const links = l.type === 'live' && isEnabled(f, 'cohort.batches') ? await a.db.from('batch_courses').select('batches(id, name)').eq('course_id', id) : { data: [] }
  const batches = (links.data ?? []).flatMap((x) => (Array.isArray(x.batches) ? x.batches : x.batches ? [x.batches] : []))
  return (
    <>
      <LessonForm courseId={id} lessonId={lessonId} v={{
        title: l.title, summary: l.summary, type: l.type, completion: ((l.completion_rule ?? {}) as { type?: string }).type ?? 'auto', minutes: l.duration_seconds ? Math.round(l.duration_seconds / 60) : null,
        isPreview: l.is_preview, text, externalUrl: l.external_url ?? '',
        canAddVideo: mayVideo, videoFolder: videoServerFromEnv() ? a.bundle.tenant.slug : null,
        dripAvailable: isEnabled(f, 'learning.drip'),
        dripDays: ((l.unlock_rule ?? {}) as { type?: string; days?: number }).type === 'days_after_enrolment' ? ((l.unlock_rule as { days?: number }).days ?? 0) : null,
        uploadsItself: isVideo || isFile,
      }}
        head={{
          title: l.title,
          crumbs: [{ label: course.data?.title ?? 'Course', href: base }, ...(month ? [{ label: month.title, href: `${base}#month-${month.id}` }] : []), { label: number ?? 'Topic' }],
          lead: (
            <span className="page-sub">
              <Chip tone={hasContent ? 'ok' : 'warn'} dot>{hasContent ? 'Ready' : 'Needs content'}</Chip>
              <span>{TYPE[l.type] ?? l.type}</span>
              {!l.is_published && <Chip tone="quiet">Hidden from students</Chip>}
            </span>
          ),
        }}
        shown={(
          <>
            <ShowSwitch courseId={id} lessonId={lessonId} shown={l.is_published} blocked={ready ? null : 'The video is still being prepared.'} unseen={batches.length > 0 && !l.batch_id} />
            {batches.length > 0 && <BatchChoice courseId={id} lessonId={lessonId} batchId={l.batch_id} batches={batches} />}
          </>
        )}
        material={<StudyMaterial courseId={id} topicId={lessonId} rows={material} canUpload={mayFiles} loose={loose} />}
        aside={(
          <>
            {stats && <TopicStats {...stats} seconds={l.duration_seconds} />}
            <div className="pn">
              <dl className="kv">
                {month && <div><dt>Month</dt><dd>{month.title}</dd></div>}
                {l.duration_seconds ? <div><dt>Length</dt><dd>{Math.round(l.duration_seconds / 60)} min</dd></div> : null}
                <div><dt>Added</dt><dd>{dateLong(l.created_at)}</dd></div>
              </dl>
            </div>
          </>
        )}>
        {isVideo && (
          <Card title="Video">
            <div className="stack" style={{ gap: 14 }}>
              {playback?.kind === 'file' ? (
                <video key={playback.src} src={playback.src} controls preload="metadata" className="vplayer" />
              ) : playback?.kind === 'hls' ? (
                // Staff preview. Nothing is recorded as watched.
                <VideoPlayer key={l.media_asset_id} playback={playback} lessonId={lessonId} startAt={0} completed={false} title={l.title} tracked={false} />
              ) : playback && playback.kind !== 'unavailable' ? (
                <Empty icon="check" title="A video is added">It comes from {playback.kind === 'youtube' ? 'YouTube' : 'a streaming service'}. Open the topic on your website to watch it.</Empty>
              ) : playback ? (
                <Empty icon="info" title="The video cannot be played yet">{media?.status === 'processing' || media?.status === 'uploading' ? 'Mux is still preparing it. Press Check now on the course page in a few minutes.' : 'Check the video settings for this academy.'}</Empty>
              ) : l.external_url ? (
                <Empty icon="link" title="This recording opens in Microsoft Teams">Students watch it there. Upload the video to play it on your website instead.</Empty>
              ) : null}
              {media && <p className="small break-all">Current video: <b data-testid="current-file" style={{ color: 'var(--ink)' }}>{media.title ?? 'Video'}{media.size_bytes ? ` (${humanSize(media.size_bytes)})` : ''}</b></p>}
              {!mayUpload ? <p className="small">Your role or plan cannot upload videos.</p>
                : toServer ? (
                  hasVideo ? (
                    <details className="disc">
                      <summary><Ico n="up" />Replace the video</summary>
                      <div style={{ marginTop: 12 }}><VideoUploader courseId={id} to={{ lessonId }} hasVideo /></div>
                    </details>
                  ) : <VideoUploader courseId={id} to={{ lessonId }} />
                ) : l.type === 'live' ? <FileDrop courseId={id} lessonId={lessonId} type="recording" current={media ? { name: media.title ?? 'Video', size: media.size_bytes } : null} />
                : <p className="msg info">Uploading videos is not set up for this academy. Use the link option below.</p>}
            </div>
          </Card>
        )}

        {isFile && (
          <Card title={l.type === 'pdf' ? 'The PDF' : 'The file'} lead={l.type === 'pdf' ? 'Students read it on the lesson page.' : 'Students download it from the lesson page.'}>
            {mayUpload
              ? <FileDrop courseId={id} lessonId={lessonId} type={l.type as 'pdf' | 'download'} current={media ? { name: media.title ?? 'File', size: media.size_bytes } : null} />
              : <p className="small">Your role or plan cannot upload files.</p>}
          </Card>
        )}
      </LessonForm>
    </>
  )
}
