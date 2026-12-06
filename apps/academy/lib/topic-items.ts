import 'server-only'
import type { Access } from '@/lib/dal'

// Study material under a topic (plan/18). Read with the USER-SCOPED client: row-level security shows a learner the
// material of topics they can open, and only their own "opened" marks.

export type ItemKind = 'pdf' | 'image' | 'article' | 'link' | 'lab' | 'recording' | 'download'

export interface TopicItem {
  id: string
  kind: ItemKind
  title: string
  position: number
  mediaAssetId: string | null
  externalUrl: string | null
  body: { format?: string; text?: string } | null
  allowDownload: boolean
  liveSessionId: string | null
  opened: boolean
}

export const ITEM_KIND: Record<ItemKind, string> = { pdf: 'PDF', image: 'Picture', article: 'Reading', link: 'Link', lab: 'Lab', recording: 'Class recording', download: 'File' }
export const ITEM_ICON = { pdf: 'doc', image: 'image', article: 'read', link: 'ext', lab: 'lab', recording: 'live', download: 'down' } as const

/** The study material of one topic, in the order staff set, with whether this learner has opened each. */
export async function getTopicItems(a: Access, lessonId: string): Promise<TopicItem[]> {
  const { data, error } = await a.db.from('lesson_resources')
    .select('id, kind, title, position, media_asset_id, external_url, body, allow_download, live_session_id')
    .eq('lesson_id', lessonId).is('deleted_at', null).order('position')
  if (error) throw new Error(`topic material read failed: ${error.message}`)
  const rows = data ?? []
  if (rows.length === 0) return []
  const { data: seen } = await a.db.from('topic_item_views').select('resource_id').eq('member_id', a.memberId).in('resource_id', rows.map((r) => r.id))
  const opened = new Set((seen ?? []).map((v) => v.resource_id))
  return rows.map((r) => ({
    id: r.id, kind: r.kind as ItemKind, title: r.title, position: r.position, mediaAssetId: r.media_asset_id, externalUrl: r.external_url,
    body: (r.body ?? null) as TopicItem['body'], allowDownload: r.allow_download, liveSessionId: r.live_session_id, opened: opened.has(r.id),
  }))
}

/** lessonId -> how many study material items of each kind (for the "contents" line of the topic list) and their titles (for search). */
export interface ItemSummary { counts: Partial<Record<ItemKind, number>>; titles: string }
export async function getItemSummaries(a: Access, lessonIds: string[]): Promise<Map<string, ItemSummary>> {
  const out = new Map<string, ItemSummary>()
  if (lessonIds.length === 0) return out
  const { data, error } = await a.db.from('lesson_resources').select('lesson_id, kind, title').in('lesson_id', lessonIds).is('deleted_at', null)
  if (error) throw new Error(`topic material read failed: ${error.message}`)
  for (const r of data ?? []) {
    const m = out.get(r.lesson_id) ?? { counts: {}, titles: '' }
    m.counts[r.kind as ItemKind] = (m.counts[r.kind as ItemKind] ?? 0) + 1
    m.titles += ` ${r.title.toLowerCase()}`
    out.set(r.lesson_id, m)
  }
  return out
}

/** "2 PDFs · 1 reading" */
export function contentsLine(c: Partial<Record<ItemKind, number>> | undefined): string {
  if (!c) return ''
  const w: Record<ItemKind, [string, string]> = { pdf: ['PDF', 'PDFs'], image: ['picture', 'pictures'], article: ['reading', 'readings'], link: ['link', 'links'], lab: ['lab', 'labs'], recording: ['recording', 'recordings'], download: ['file', 'files'] }
  return (Object.keys(w) as ItemKind[]).flatMap((k) => (c[k] ? [`${c[k]} ${w[k][c[k]! === 1 ? 0 : 1]}`] : [])).join(' · ')
}

export async function resolveOldLesson(a: Access, lessonId: string): Promise<string | null> {
  const { data } = await a.db.rpc('resolve_old_lesson', { p_lesson: lessonId })
  return typeof data === 'string' ? data : null
}
