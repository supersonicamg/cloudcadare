import 'server-only'
import { getPlane } from '@educore/auth'
import { createPrivilegedDb } from '@educore/auth/privileged'
import { arrivals, parseFolderLink, pickMonth, planImport, type FolderLink, type LibraryFile } from '../library'
import { muxClient } from '../mux-api'
import { isRecording, recordingKey, recordingsAzure } from '../recordings'
import { sharePointClient } from '../sharepoint'
import { folderError, importFromFolder, loadExisting, sharePointFor, type BatchTarget } from './library'

// THE BATCH FOLDER PIPELINE. The scheduler calls this: for every batch whose switch is on (settings.auto), a video that
// arrived in its SharePoint folder becomes a session, with the study files that came with it. It never adds what was
// already in the folder when the switch was set (settings.seen), never touches an existing session, and leaves every
// other new file for staff to review.

export interface AutoReport {
  batch: string
  sessions: number
  files: number
  error?: string
}

const PER_RUN = 5
const MAX_TRIES = 3
const running = new Map<string, Promise<AutoReport[]>>()

type Allow = { documents: boolean; downloads: boolean }
type Settings = Record<string, unknown> & { folder?: string; seen?: string[]; auto?: 'show' | 'hidden' }

const admin = () => createPrivilegedDb(getPlane(null))
type Db = ReturnType<typeof admin>

/** One run at a time per academy. */
export function autoImportFolders(tenant: { id: string; slug: string }, allow: Allow): Promise<AutoReport[]> {
  let run = running.get(tenant.id)
  if (!run) {
    run = runAll(tenant, allow).finally(() => running.delete(tenant.id))
    running.set(tenant.id, run)
  }
  return run
}

async function runAll(tenant: { id: string; slug: string }, allow: Allow): Promise<AutoReport[]> {
  if (!sharePointFor(tenant.slug).ready) return []
  const db = admin()
  const batches = await db.from('batches').select('id, name, settings, batch_courses(course_id)').eq('tenant_id', tenant.id)
  if (batches.error) throw new Error(batches.error.message)

  const out: AutoReport[] = []
  for (const b of batches.data) {
    const settings = (b.settings ?? {}) as Settings
    const link = typeof settings.folder === 'string' ? parseFolderLink(settings.folder) : null
    const courseId = b.batch_courses[0]?.course_id
    // Without the record of what was there at the start, "new" has no meaning: add nothing.
    if ((settings.auto !== 'show' && settings.auto !== 'hidden') || !link || !courseId || !Array.isArray(settings.seen)) continue
    try {
      const report = await runBatch(db, { tenant, courseId, batchId: b.id }, link, settings, allow)
      if (report.sessions || report.error) out.push({ batch: b.name, ...report })
    } catch (e) {
      out.push({ batch: b.name, sessions: 0, files: 0, error: folderError(e) })
    }
  }
  return out
}

async function runBatch(db: Db, t: BatchTarget, link: FolderLink, settings: Settings, allow: Allow): Promise<Omit<AutoReport, 'batch'>> {
  const tenantId = t.tenant.id
  const sharepoint = await sharePointClient(recordingsAzure())
  const { files } = await sharepoint.listFolder(link)
  await retryHandOvers(db, tenantId, sharepoint, files)

  let fresh = arrivals(files, new Set(settings.seen), Date.now())
  if (!fresh.some(isRecording)) return { sessions: 0, files: 0 }

  // The same recording still being prepared for another batch: wait for it rather than upload it twice.
  const busy = await db.from('media_assets').select('size_bytes').eq('tenant_id', tenantId).eq('kind', 'video').eq('provider', 'mux')
    .in('status', ['uploading', 'processing']).is('deleted_at', null)
  if (busy.error) throw new Error(busy.error.message)
  const preparing = new Set(busy.data.map((a) => a.size_bytes))
  fresh = fresh.filter((f) => !isRecording(f) || !preparing.has(f.size))

  const picked = planImport(fresh, await loadExisting(db, t)).sessions.filter((s) => s.lessonId === null).slice(0, PER_RUN)
  if (!picked.length) return { sessions: 0, files: 0 }

  const [months, latest] = await Promise.all([
    db.from('course_sections').select('id, title').eq('tenant_id', tenantId).eq('course_id', t.courseId).is('parent_id', null).is('deleted_at', null).order('position'),
    // The month of the batch's most recent class.
    db.from('lessons').select('section_id').eq('tenant_id', tenantId).eq('course_id', t.courseId).eq('batch_id', t.batchId).eq('type', 'live').is('deleted_at', null)
      .order('published_at', { ascending: false, nullsFirst: false }).limit(1).maybeSingle(),
  ])
  if (months.error) throw new Error(months.error.message)
  const fallback = months.data.find((m) => m.id === latest.data?.section_id)?.id ?? months.data[0]?.id
  if (!fallback) return { sessions: 0, files: 0, error: 'The course has no month to put new sessions in.' }

  const taken = picked.flatMap((s) => [s.video!, ...s.files]).map(recordingKey)
  const started = await importFromFolder(t, link, {
    sessions: picked.map((s) => s.key), loose: {}, sectionId: fallback, show: settings.auto === 'show',
    monthFor: (name) => pickMonth(name, months.data, fallback), only: new Set(taken),
  }, null, allow)
  if ('error' in started) return { sessions: 0, files: 0, error: started.error }
  await started.finish()

  // Only now: had the server stopped during the copy, these would still count as new.
  const now = await db.from('batches').select('settings').eq('tenant_id', tenantId).eq('id', t.batchId).single()
  if (now.error) throw new Error(now.error.message)
  const current = now.data.settings as Settings
  const saved = await db.from('batches').update({ settings: { ...current, seen: [...new Set([...(current.seen ?? []), ...taken])] } as never })
    .eq('tenant_id', tenantId).eq('id', t.batchId)
  if (saved.error) throw new Error(saved.error.message)
  return { sessions: started.sessions, files: started.files }
}

/** A video that could not be handed to the video service is offered to it again, a few times. */
async function retryHandOvers(db: Db, tenantId: string, sharepoint: Awaited<ReturnType<typeof sharePointClient>>, files: LibraryFile[]) {
  const rows = await db.from('media_assets').select('id, title, metadata').eq('tenant_id', tenantId).eq('provider', 'mux').eq('status', 'failed')
    .eq('metadata->>source', 'sharepoint').is('external_id', null).is('deleted_at', null)
  if (rows.error) throw new Error(rows.error.message)
  if (!rows.data.length) return
  const mux = muxClient({ id: process.env.MUX_TOKEN_ID!, secret: process.env.MUX_TOKEN_SECRET! })
  for (const row of rows.data) {
    const meta = row.metadata as { item?: string; tries?: number }
    const file = files.find((f) => recordingKey(f) === meta.item)
    if (!file || (meta.tries ?? 1) >= MAX_TRIES) continue
    try {
      const asset = await mux.createFromUrl({ url: await sharepoint.downloadUrl(file), title: row.title ?? 'Class recording', passthrough: recordingKey(file) })
      await db.from('media_assets').update({ status: 'processing', external_id: asset.id, playback_id: asset.playback_ids?.[0]?.id ?? null })
        .eq('tenant_id', tenantId).eq('id', row.id)
    } catch (e) {
      await db.from('media_assets').update({ metadata: { ...meta, tries: (meta.tries ?? 1) + 1, error: folderError(e) } }).eq('tenant_id', tenantId).eq('id', row.id)
    }
  }
}
