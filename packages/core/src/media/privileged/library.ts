import 'server-only'
import { getPlane } from '@educore/auth'
import { createPrivilegedDb } from '@educore/auth/privileged'
import { FILE_BUCKET, extOf, mimeForExt, safeFilename } from '../files'
import { cleanName, fileKind, planImport, sessionNumber, type ExistingSession, type FolderLink, type LibraryFile, type Plan } from '../library'
import { MuxError, muxClient } from '../mux-api'
import { recordingKey, recordingsAzure } from '../recordings'
import { GraphError, sharePointClient } from '../sharepoint'

// ADDING A BATCH'S VIDEOS AND FILES FROM ITS SHAREPOINT FOLDER (plan/20 §5). The caller has already checked that the
// person may manage the course; everything here still names the academy, the course and the batch. The folder is always
// listed again on the server, so a file can only be added if it really is inside the linked folder.

export interface BatchTarget {
  tenant: { id: string; slug: string }
  courseId: string
  batchId: string
}

/** The SharePoint app can read the whole Microsoft 365 of whoever registered it, so only the named academy may use it. */
export function sharePointFor(slug: string, env: Record<string, string | undefined> = process.env): { ready: true } | { ready: false; why: string } {
  if (env.RECORDINGS_ACADEMY?.trim() !== slug) return { ready: false, why: 'SharePoint is not connected for this academy. Set RECORDINGS_ACADEMY on the server.' }
  const missing = [...recordingsAzure(env).missing, ...['MUX_TOKEN_ID', 'MUX_TOKEN_SECRET'].filter((n) => !env[n]?.trim())]
  return missing.length ? { ready: false, why: `Settings still missing on the server: ${missing.join(', ')}.` } : { ready: true }
}

/** A sentence for staff; never the raw error. */
export function folderError(e: unknown): string {
  if (e instanceof GraphError) {
    if (e.status === 401) return 'Microsoft sign-in failed. The app’s client secret may have expired.'
    if (e.status === 403) return 'Microsoft refused access to that folder.'
    if (e.status === 404) return 'That folder was not found in SharePoint. Check the link.'
    return `Microsoft did not answer properly (${e.status}). Try again in a minute.`
  }
  if (e instanceof MuxError) return `The video service refused: ${e.message}`
  console.error('library:', e instanceof Error ? e.message : e)
  return 'Something went wrong. Try again.'
}

const admin = () => createPrivilegedDb(getPlane(null))
type Db = ReturnType<typeof admin>

interface Meta { source?: string; item?: string; name?: string; lesson?: string }
export type SessionInBatch = ExistingSession & { type: string }

/** What the batch already has, including files still being copied. */
export async function loadExisting(db: Db, t: BatchTarget): Promise<SessionInBatch[]> {
  const tenantId = t.tenant.id
  const lessons = await db.from('lessons').select('id, title, type, media_asset_id')
    .eq('tenant_id', tenantId).eq('course_id', t.courseId).eq('batch_id', t.batchId).is('deleted_at', null).limit(1000)
  if (lessons.error) throw new Error(lessons.error.message)
  const ids = lessons.data.map((l) => l.id)
  if (!ids.length) return []
  const [resources, pending] = await Promise.all([
    db.from('lesson_resources').select('lesson_id, media_asset_id').eq('tenant_id', tenantId).in('lesson_id', ids).is('deleted_at', null),
    db.from('media_assets').select('id, metadata').eq('tenant_id', tenantId).eq('kind', 'document').eq('status', 'uploading')
      .in('metadata->>lesson', ids).is('deleted_at', null),
  ])
  if (resources.error) throw new Error(resources.error.message)
  const owner = new Map<string, string>()
  for (const l of lessons.data) if (l.media_asset_id) owner.set(l.media_asset_id, l.id)
  for (const r of resources.data) if (r.media_asset_id) owner.set(r.media_asset_id, r.lesson_id)
  const assetIds = [...owner.keys()]
  const assets = assetIds.length
    ? await db.from('media_assets').select('id, title, metadata, status, kind, size_bytes').eq('tenant_id', tenantId).in('id', assetIds)
    : { data: [], error: null }
  if (assets.error) throw new Error(assets.error.message)

  const out = new Map<string, SessionInBatch>(lessons.data.map((l) => [l.id, {
    lessonId: l.id, title: l.title, type: l.type, number: sessionNumber(l.title), keys: [], names: [], sizes: [],
  }]))
  const note = (lessonId: string, meta: Meta, title: string | null) => {
    const s = out.get(lessonId)
    if (!s) return
    if (meta.item) s.keys.push(meta.item)
    const name = meta.name ?? title
    if (name) s.names.push(name)
    if (s.number === null && meta.name) s.number = sessionNumber(meta.name)
  }
  for (const a of assets.data) {
    note(owner.get(a.id)!, (a.metadata ?? {}) as Meta, a.title)
    if (a.kind === 'video' && a.size_bytes) out.get(owner.get(a.id)!)?.sizes?.push(a.size_bytes)
  }
  for (const a of pending.data ?? []) { const m = (a.metadata ?? {}) as Meta; note(String(m.lesson), m, null) }
  return [...out.values()]
}

export interface FolderView {
  folderName: string
  plan: Plan
  /** The batch's sessions, to choose from for a file no rule could place. */
  sessions: { lessonId: string; title: string }[]
  /** Every file in the folder, so that "new since last time" can be counted later. */
  keys: string[]
}

export async function readBatchFolder(t: BatchTarget, link: FolderLink): Promise<FolderView> {
  const sharepoint = await sharePointClient(recordingsAzure())
  const [{ name, files }, existing] = await Promise.all([sharepoint.listFolder(link), loadExisting(admin(), t)])
  return {
    folderName: name,
    plan: planImport(files, existing),
    sessions: existing.filter((s) => s.type === 'live' || s.type === 'video').map((s) => ({ lessonId: s.lessonId, title: s.title })),
    keys: files.map(recordingKey),
  }
}

/** A short-lived address for watching one video of the folder before adding it. Null if it is not in the folder. */
export async function folderFileUrl(link: FolderLink, itemId: string): Promise<string | null> {
  const sharepoint = await sharePointClient(recordingsAzure())
  const { files } = await sharepoint.listFolder(link)
  const file = files.find((f) => f.itemId === itemId)
  return file ? sharepoint.downloadUrl(file) : null
}

export interface Choices {
  /** Keys of the planned sessions that were ticked. */
  sessions: string[]
  /** Loose file (item id) -> "batch" for the batch's own files, or a session key ("new:…" / "old:…"). */
  loose: Record<string, string>
  /** The month (course section) new sessions go into. */
  sectionId: string
  /** Show each new video to students as soon as it is ready. */
  show: boolean
  /** A month of its own for a session, when the title of another month fits it better. */
  monthFor?: (videoName: string) => string
  /** Look only at these files (by key). The scheduler passes the new arrivals, so nothing older can tag along. */
  only?: ReadonlySet<string>
}

export interface ImportStarted {
  sessions: number
  files: number
  keys: string[]
  /** The slow part: copying. Run it after the answer has gone out. */
  finish: () => Promise<void>
}

const BATCH_FILES = 'Batch files'

export async function importFromFolder(
  t: BatchTarget, link: FolderLink, choices: Choices, memberId: string | null,
  allow: { documents: boolean; downloads: boolean },
): Promise<ImportStarted | { error: string }> {
  const db = admin()
  const tenantId = t.tenant.id
  const [section, batch] = await Promise.all([
    db.from('course_sections').select('id').eq('tenant_id', tenantId).eq('course_id', t.courseId).eq('id', choices.sectionId).is('deleted_at', null).maybeSingle(),
    db.from('batch_courses').select('batch_id').eq('tenant_id', tenantId).eq('course_id', t.courseId).eq('batch_id', t.batchId).maybeSingle(),
  ])
  if (!batch.data) return { error: 'That batch was not found.' }
  if (!section.data) return { error: 'Choose the month the new sessions go into.' }

  const sharepoint = await sharePointClient(recordingsAzure())
  const [{ files }, existing] = await Promise.all([sharepoint.listFolder(link), loadExisting(db, t)])
  const plan = planImport(choices.only ? files.filter((f) => choices.only!.has(recordingKey(f))) : files, existing)

  const wanted = new Set(choices.sessions)
  const chosen = plan.sessions.filter((s) => wanted.has(s.key))
  const loose = plan.loose.filter((f) => choices.loose[f.itemId])
  if (!chosen.length && !loose.length) return { error: 'Tick at least one session or file.' }

  const positions = new Map<string, number>()
  const nextPosition = async (sectionId: string) => {
    let at = positions.get(sectionId)
    if (at === undefined) {
      const last = await db.from('lessons').select('position').eq('tenant_id', tenantId).eq('section_id', sectionId).is('deleted_at', null)
        .order('position', { ascending: false }).limit(1).maybeSingle()
      at = last.data?.position ?? 0
    }
    positions.set(sectionId, at + 1)
    return at + 1
  }

  // A video the academy already holds (same number of bytes: a class shared by two batches) is used again.
  const sizes = chosen.flatMap((s) => (s.video ? [s.video.size] : []))
  const held = sizes.length
    ? await db.from('media_assets').select('id, size_bytes, duration_seconds').eq('tenant_id', tenantId).eq('kind', 'video').eq('provider', 'mux')
      .eq('status', 'ready').is('deleted_at', null).in('size_bytes', sizes)
    : { data: [], error: null }
  if (held.error) throw new Error(held.error.message)
  let sessions = 0

  const videos: { mediaId: string; file: LibraryFile; title: string }[] = []
  const copies: { mediaId: string; file: LibraryFile; lessonId: string; path: string; asPdf: boolean }[] = []
  /** Session key -> lesson id. */
  const lessonOf = new Map<string, string>(existing.map((s) => [`old:${s.lessonId}`, s.lessonId]))

  for (const s of chosen) {
    if (!s.video) continue
    const f = s.video
    const twin = held.data.find((a) => a.size_bytes === f.size)
    let mediaId = twin?.id
    if (!mediaId) {
      const metadata = { signed: true, source: 'sharepoint', item: recordingKey(f), name: f.name, show: choices.show }
      const media = await db.from('media_assets').insert({
        tenant_id: tenantId, kind: 'video', provider: 'mux', title: s.title, status: 'uploading', size_bytes: f.size, uploaded_by: memberId, metadata,
      }).select('id').single()
      if (media.error) throw new Error(media.error.message)
      mediaId = media.data.id
    }
    const sectionId = choices.monthFor?.(f.name) ?? choices.sectionId
    const lesson = await db.from('lessons').insert({
      tenant_id: tenantId, course_id: t.courseId, section_id: sectionId, type: 'live', title: s.title.slice(0, 160), position: await nextPosition(sectionId),
      media_asset_id: mediaId, batch_id: t.batchId, is_published: Boolean(twin) && choices.show, published_at: s.date,
      duration_seconds: twin?.duration_seconds ?? null, completion_rule: { type: 'watch_pct', pct: 90 },
    }).select('id').single()
    if (lesson.error) {
      if (!twin) await db.from('media_assets').delete().eq('tenant_id', tenantId).eq('id', mediaId)
      throw new Error(lesson.error.message)
    }
    lessonOf.set(s.key, lesson.data.id)
    sessions++
    if (!twin) videos.push({ mediaId, file: f, title: s.title })
  }

  /** The one lesson that holds files belonging to the batch as a whole. */
  const batchFiles = async (): Promise<string> => {
    const found = existing.find((s) => s.type === 'article' && s.title === BATCH_FILES)
    if (found) return found.lessonId
    const made = await db.from('lessons').insert({
      tenant_id: tenantId, course_id: t.courseId, section_id: choices.sectionId, type: 'article', title: BATCH_FILES, position: await nextPosition(choices.sectionId),
      batch_id: t.batchId, is_published: choices.show, published_at: new Date().toISOString(), is_mandatory: false,
      body: { format: 'markdown', text: 'Study files for your batch.' },
    }).select('id').single()
    if (made.error) throw new Error(made.error.message)
    return made.data.id
  }

  const placed: { file: LibraryFile; lessonId: string }[] = []
  for (const s of chosen) {
    const lessonId = lessonOf.get(s.key)
    if (lessonId) for (const file of s.files) placed.push({ file, lessonId })
  }
  let shared: string | null = null
  for (const file of loose) {
    const to = choices.loose[file.itemId]!
    if (to === 'batch') placed.push({ file, lessonId: (shared ??= await batchFiles()) })
    else if (lessonOf.has(to)) placed.push({ file, lessonId: lessonOf.get(to)! })
  }

  for (const { file, lessonId } of placed) {
    const kind = fileKind(file)
    const asPdf = kind === 'office'
    const ext = asPdf ? 'pdf' : extOf(file.name)
    if (ext === 'pdf' ? !allow.documents : !allow.downloads) continue
    const path = `${tenantId}/lessons/${lessonId}/${crypto.randomUUID()}.${ext}`
    const media = await db.from('media_assets').insert({
      tenant_id: tenantId, kind: kind === 'image' ? 'image' : 'document', provider: 'supabase', title: safeFilename(file.name), status: 'uploading',
      storage_bucket: FILE_BUCKET, storage_path: path, mime_type: mimeForExt(ext), size_bytes: file.size, uploaded_by: memberId,
      metadata: { source: 'sharepoint', item: recordingKey(file), name: file.name, lesson: lessonId },
    }).select('id').single()
    if (media.error) throw new Error(media.error.message)
    copies.push({ mediaId: media.data.id, file, lessonId, path, asPdf })
  }

  const finish = async () => {
    const mux = muxClient({ id: process.env.MUX_TOKEN_ID!, secret: process.env.MUX_TOKEN_SECRET! })
    const failed = async (mediaId: string, e: unknown) => {
      const row = await db.from('media_assets').select('metadata').eq('tenant_id', tenantId).eq('id', mediaId).maybeSingle()
      await db.from('media_assets').update({ status: 'failed', metadata: { ...(row.data?.metadata as object), error: folderError(e) } })
        .eq('tenant_id', tenantId).eq('id', mediaId)
    }
    // Videos first: the video service fetches them itself, so these are quick to hand over.
    for (const v of videos) {
      try {
        const asset = await mux.createFromUrl({ url: await sharepoint.downloadUrl(v.file), title: v.title, passthrough: recordingKey(v.file) })
        const saved = await db.from('media_assets').update({ status: 'processing', external_id: asset.id, playback_id: asset.playback_ids?.[0]?.id ?? null })
          .eq('tenant_id', tenantId).eq('id', v.mediaId)
        if (saved.error) throw new Error(saved.error.message)
      } catch (e) {
        await failed(v.mediaId, e)
      }
    }
    for (const c of copies) {
      try {
        const bytes = await sharepoint.content(c.file, c.asPdf)
        const up = await db.storage.from(FILE_BUCKET).upload(c.path, bytes, { contentType: mimeForExt(extOf(c.path)) })
        if (up.error) throw new Error(up.error.message)
        const before = await db.from('lesson_resources').select('position').eq('tenant_id', tenantId).eq('lesson_id', c.lessonId).is('deleted_at', null)
          .order('position', { ascending: false }).limit(1).maybeSingle()
        const ext = extOf(c.path)
        const kind = ext === 'pdf' ? 'pdf' : ['png', 'jpg', 'jpeg'].includes(ext) ? 'image' : 'download'
        const title = cleanName(c.file.name)
        const added = await db.from('lesson_resources').insert({
          tenant_id: tenantId, lesson_id: c.lessonId, kind, title: title.length >= 1 ? title : safeFilename(c.file.name),
          media_asset_id: c.mediaId, batch_id: t.batchId, position: (before.data?.position ?? 0) + 1,
          // A PDF or picture opens on screen; an archive or text file is only of use if it can be saved.
          allow_download: kind === 'download',
        })
        if (added.error) throw new Error(added.error.message)
        await db.from('media_assets').update({ status: 'ready', size_bytes: bytes.byteLength }).eq('tenant_id', tenantId).eq('id', c.mediaId)
      } catch (e) {
        await failed(c.mediaId, e)
      }
    }
  }

  return { sessions, files: copies.length, keys: files.map(recordingKey), finish }
}

/** Takes away a copy that failed, so that the folder panel offers the file again. A shown session is never removed. */
export async function discardFailedCopy(tenantId: string, mediaId: string): Promise<void> {
  const db = admin()
  const row = await db.from('media_assets').select('id, status, provider, metadata').eq('tenant_id', tenantId).eq('id', mediaId).maybeSingle()
  if (row.data?.status !== 'failed' || (row.data.metadata as Meta).source !== 'sharepoint') return
  if (row.data.provider === 'mux') await db.from('lessons').delete().eq('tenant_id', tenantId).eq('media_asset_id', mediaId).eq('is_published', false)
  await db.from('media_assets').delete().eq('tenant_id', tenantId).eq('id', mediaId)
}
