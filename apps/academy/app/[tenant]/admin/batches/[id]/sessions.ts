import 'server-only'
import { dayIn } from '@educore/core/reports'
import { sessionNumber } from '@educore/core/media/library'
import { isEnabled } from '@educore/features'
import type { Access } from '@/lib/dal'

// A batch's sessions (plan/20 §4): a class, its recording and its files are one row. Classes are matched to
// recordings by the day, which is how a recording is named and dated.

export type VideoState = 'ready' | 'copying' | 'preparing' | 'failed' | 'link' | null
export type Group = 'coming' | 'attention' | 'shown' | 'hidden'

export interface ClassRow { id: string; title: string; startsAt: string; endsAt: string; joinUrl: string | null; seriesId: string | null }

export interface SessionRow {
  /** The lesson id, or "c:<class id>" for a class with nothing added yet. */
  key: string
  lessonId: string | null
  number: number | null
  title: string
  type: string
  at: string | null
  shown: boolean
  video: VideoState
  mediaId: string | null
  files: number
  copying: number
  failed: number
  class: ClassRow | null
  group: Group
}

/** A past class still waiting for its recording is worth a line for this long. */
const WAITING_DAYS = 21

export async function loadBatchSessions(a: Access, batchId: string, courseId: string, now: number): Promise<SessionRow[]> {
  const tz = a.bundle.tenant.timezone
  const [lessons, classes] = await Promise.all([
    a.db.from('lessons').select('id, title, type, is_published, published_at, media_asset_id, external_url, position, lesson_resources(id, deleted_at)')
      .eq('course_id', courseId).eq('batch_id', batchId).is('deleted_at', null).order('position').limit(500),
    isEnabled(a.bundle.features, 'live.classes')
      ? a.db.from('live_sessions').select('id, title, course_id, lesson_id, starts_at, ends_at, join_url, series_id')
        .eq('batch_id', batchId).neq('status', 'cancelled').order('starts_at').limit(300)
      : { data: [], error: null },
  ])
  if (lessons.error || classes.error) throw new Error('The sessions could not be read')
  const ids = lessons.data.map((l) => l.id)
  const videoIds = lessons.data.flatMap((l) => (l.media_asset_id ? [l.media_asset_id] : []))
  const [videos, pending] = await Promise.all([
    videoIds.length ? a.db.from('media_assets').select('id, status').in('id', videoIds) : { data: [], error: null },
    ids.length ? a.db.from('media_assets').select('status, metadata').eq('kind', 'document').in('status', ['uploading', 'failed']).in('metadata->>lesson', ids) : { data: [], error: null },
  ])
  if (videos.error || pending.error) throw new Error('The sessions could not be read')
  const status = new Map(videos.data.map((v) => [v.id, v.status]))
  const copies = new Map<string, { copying: number; failed: number }>()
  for (const p of pending.data ?? []) {
    const lesson = String((p.metadata as { lesson?: string }).lesson)
    const c = copies.get(lesson) ?? { copying: 0, failed: 0 }
    if (p.status === 'failed') c.failed++; else c.copying++
    copies.set(lesson, c)
  }

  const free = new Map<string, ClassRow>(classes.data.filter((c) => !c.course_id || c.course_id === courseId)
    .map((c) => [c.id, { id: c.id, title: c.title, startsAt: c.starts_at, endsAt: c.ends_at, joinUrl: c.join_url, seriesId: c.series_id }]))
  const byLesson = new Map(classes.data.flatMap((c) => (c.lesson_id ? [[c.lesson_id, c.id] as const] : [])))
  const byDay = new Map<string, string[]>()
  for (const c of free.values()) { const day = dayIn(c.startsAt, tz); byDay.set(day, [...(byDay.get(day) ?? []), c.id]) }
  const takeClass = (id: string | undefined): ClassRow | null => {
    const c = id ? free.get(id) ?? null : null
    if (c) free.delete(c.id)
    return c
  }

  const rows: SessionRow[] = lessons.data.map((l) => {
    const recording = l.type === 'live' || l.type === 'video'
    const media = l.media_asset_id ? status.get(l.media_asset_id) : undefined
    const video: VideoState = media === 'ready' ? 'ready' : media === 'uploading' ? 'copying' : media === 'processing' ? 'preparing' : media === 'failed' ? 'failed' : l.external_url ? 'link' : null
    const day = l.published_at ? dayIn(l.published_at, tz) : null
    const held = takeClass(byLesson.get(l.id)) ?? (recording && day ? takeClass(byDay.get(day)?.find((id) => free.has(id))) : null)
    const c = copies.get(l.id) ?? { copying: 0, failed: 0 }
    return {
      key: l.id, lessonId: l.id, number: sessionNumber(l.title), title: l.title, type: l.type, at: held?.startsAt ?? l.published_at, shown: l.is_published,
      video, mediaId: l.media_asset_id, files: l.lesson_resources.filter((r) => !r.deleted_at).length, ...c, class: held,
      group: video === 'failed' || c.failed ? 'attention' : held && Date.parse(held.endsAt) > now ? 'coming' : l.is_published ? 'shown' : 'hidden',
    }
  })

  // Classes with nothing added: coming ones, and recent ones whose recording is still missing.
  for (const c of free.values()) {
    const ahead = Date.parse(c.endsAt) > now
    if (!ahead && now - Date.parse(c.endsAt) > WAITING_DAYS * 86_400_000) continue
    rows.push({
      key: `c:${c.id}`, lessonId: null, number: sessionNumber(c.title), title: c.title, type: 'live', at: c.startsAt, shown: false,
      video: null, mediaId: null, files: 0, copying: 0, failed: 0, class: c, group: ahead ? 'coming' : 'attention',
    })
  }
  return rows.sort((x, y) => (x.at ?? '').localeCompare(y.at ?? ''))
}
