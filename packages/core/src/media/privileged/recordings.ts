import 'server-only'
import { getPlane } from '@educore/auth'
import { createPrivilegedDb } from '@educore/auth/privileged'
import { MuxError, muxClient } from '../mux-api'
import { pickNewRecordings, recordingKey, recordingTitle, recordingsAzure, recordingsConfig, recordingsTarget, type KnownRecording, type RecordingFile } from '../recordings'
import { GraphError, sharePointClient } from '../sharepoint'

// THE RECORDINGS IMPORT. It runs without a signed-in user (scheduler, or a staff button that has already checked the
// person), so every query here names the academy. Each imported file is one media_assets row whose metadata remembers
// the SharePoint item; that row is what stops a second import, also after staff replace or delete the topic.

export interface ImportReport {
  ok: boolean
  /** Why nothing (or not everything) could be done, in words for staff. */
  error?: string
  imported: string[]
  ready: number
  failed: number
  /** New files left for the next run. */
  waiting: number
}

const PER_RUN = 5
const STUCK_MS = 30 * 60_000
const empty = (): ImportReport => ({ ok: true, imported: [], ready: 0, failed: 0, waiting: 0 })
const running = new Map<string, Promise<ImportReport>>()

type Db = ReturnType<typeof createPrivilegedDb>
type Mux = ReturnType<typeof muxClient>

const sharepointVideos = (db: Db, tenantId: string) => db.from('media_assets').select('id, external_id, status, metadata, created_at, deleted_at')
  .eq('tenant_id', tenantId).eq('provider', 'mux').eq('metadata->>source', 'sharepoint')

/** Removes a half-made import so that the next run can try the file again. */
async function forget(db: Db, tenantId: string, mediaId: string) {
  await db.from('lessons').delete().eq('tenant_id', tenantId).eq('media_asset_id', mediaId).eq('is_published', false)
  await db.from('media_assets').delete().eq('tenant_id', tenantId).eq('id', mediaId)
}

/** Videos Mux was still preparing: mark them ready or failed. One added with "show when ready" is shown now. */
async function settle(db: Db, mux: Mux, tenantId: string): Promise<{ ready: number; failed: number }> {
  const out = { ready: 0, failed: 0 }
  const pending = await sharepointVideos(db, tenantId).in('status', ['uploading', 'processing']).is('deleted_at', null)
  if (pending.error) throw new Error(pending.error.message)
  for (const row of pending.data) {
    if (!row.external_id) {
      if (Date.now() - Date.parse(row.created_at) > STUCK_MS) await forget(db, tenantId, row.id)
      continue
    }
    const asset = await mux.get(row.external_id).catch((e) => { if (e instanceof MuxError && e.status === 404) return null; throw e })
    if (asset?.status === 'ready') {
      const seconds = asset.duration ? Math.round(asset.duration) : null
      await db.from('media_assets').update({ status: 'ready', duration_seconds: seconds }).eq('tenant_id', tenantId).eq('id', row.id)
      if (seconds) await db.from('lessons').update({ duration_seconds: seconds }).eq('tenant_id', tenantId).eq('media_asset_id', row.id)
      if ((row.metadata as { show?: boolean }).show) await db.from('lessons').update({ is_published: true }).eq('tenant_id', tenantId).eq('media_asset_id', row.id).is('deleted_at', null)
      out.ready++
    } else if (!asset || asset.status === 'errored') {
      await db.from('media_assets').update({ status: 'failed' }).eq('tenant_id', tenantId).eq('id', row.id)
      await db.from('lessons').update({ deleted_at: new Date().toISOString() }).eq('tenant_id', tenantId).eq('media_asset_id', row.id).eq('is_published', false)
      out.failed++
    }
  }
  return out
}

/** The same check without an import, for the scheduler and for a batch page that is open. Quiet when Mux is not set up. */
export async function finishVideos(tenantId: string): Promise<{ ready: number; failed: number }> {
  const id = process.env.MUX_TOKEN_ID, secret = process.env.MUX_TOKEN_SECRET
  if (!id || !secret) return { ready: 0, failed: 0 }
  try {
    return await settle(createPrivilegedDb(getPlane(null)), muxClient({ id, secret }), tenantId)
  } catch (e) {
    words(e)
    return { ready: 0, failed: 0 }
  }
}

/** One run at a time per academy: the scheduler and the button may arrive together. */
export function importRecordings(tenant: { id: string; slug: string }): Promise<ImportReport> {
  let run = running.get(tenant.id)
  if (!run) {
    run = runImport(tenant).finally(() => running.delete(tenant.id))
    running.set(tenant.id, run)
  }
  return run
}

export function words(e: unknown): string {
  if (e instanceof GraphError) {
    if (e.status === 401) return 'Microsoft sign-in failed. Check the RECORDINGS_AZURE (or AZURE) settings; the client secret may have expired.'
    if (e.status === 403) return 'Microsoft refused access to the site. Check the app’s Microsoft Graph permission, its admin consent and its access to this site.'
    if (e.status === 404) return 'The SharePoint site or folder was not found. Check RECORDINGS_SITE_URL and RECORDINGS_FOLDER.'
    return `Microsoft did not answer properly (${e.status}). Try again later.`
  }
  if (e instanceof MuxError) return `Mux refused: ${e.message}`
  console.error('recordings:', e instanceof Error ? e.message : e)
  return 'Something went wrong. Try again.'
}

async function runImport(tenant: { id: string; slug: string }): Promise<ImportReport> {
  const report = empty()
  const config = recordingsConfig()
  if (!config || config.academy !== tenant.slug) return { ...report, ok: false, error: 'Importing recordings is not set up for this academy.' }
  if (config.missing.length) return { ...report, ok: false, error: `Settings still missing: ${config.missing.join(', ')}.` }
  const db = createPrivilegedDb(getPlane(null))
  const mux = muxClient({ id: process.env.MUX_TOKEN_ID!, secret: process.env.MUX_TOKEN_SECRET! })

  try {
    // 1. Finish what earlier runs started. This works even when SharePoint cannot be reached.
    const settled = await settle(db, mux, tenant.id)
    report.ready = settled.ready
    report.failed = settled.failed

    // 2. Where do new ones go? Staff choose a month on the course page.
    const courses = await db.from('courses').select('id, settings').eq('tenant_id', tenant.id).is('deleted_at', null)
    if (courses.error) throw new Error(courses.error.message)
    const course = courses.data.find((c) => recordingsTarget(c.settings))
    if (!course) return { ...report, ok: false, error: 'Choose the month for new recordings first.' }
    const target = recordingsTarget(course.settings)!
    const section = await db.from('course_sections').select('id').eq('tenant_id', tenant.id).eq('course_id', course.id).eq('id', target.sectionId).is('deleted_at', null).maybeSingle()
    if (!section.data) return { ...report, ok: false, error: 'The month chosen for new recordings was deleted. Choose another.' }

    // 3. What is new in SharePoint?
    const sharepoint = await sharePointClient(recordingsAzure())
    const files = await sharepoint.listFiles(config.siteUrl, config.folder)
    const taken = await sharepointVideos(db, tenant.id)
    if (taken.error) throw new Error(taken.error.message)
    const known: KnownRecording[] = taken.data.map((r) => ({ key: String((r.metadata as { item?: string }).item ?? ''), failed: r.status === 'failed' }))
    const { pick, waiting } = pickNewRecordings(files, known, { since: target.since, now: Date.now(), limit: PER_RUN })
    report.waiting = waiting

    // 4. Claim the file, make its hidden topic, then hand the file to Mux. Any failure removes both again.
    const importOne = async (f: RecordingFile) => {
      const title = recordingTitle(f.name, f.createdAt)
      const metadata = { signed: true, source: 'sharepoint', item: recordingKey(f), name: f.name }
      const media = await db.from('media_assets').insert({
        tenant_id: tenant.id, kind: 'video', provider: 'mux', title, status: 'uploading', size_bytes: f.size, metadata,
      }).select('id').single()
      if (media.error) throw new Error(media.error.message)
      try {
        const last = await db.from('lessons').select('position').eq('tenant_id', tenant.id).eq('section_id', target.sectionId).is('deleted_at', null)
          .order('position', { ascending: false }).limit(1).maybeSingle()
        const lesson = await db.from('lessons').insert({
          tenant_id: tenant.id, course_id: course.id, section_id: target.sectionId, type: 'live', title, position: (last.data?.position ?? 0) + 1,
          media_asset_id: media.data.id, batch_id: target.batchId, is_published: false, published_at: f.createdAt, completion_rule: { type: 'watch_pct', pct: 90 },
        })
        if (lesson.error) throw new Error(lesson.error.message)
        const asset = await mux.createFromUrl({ url: await sharepoint.downloadUrl(f), title, passthrough: recordingKey(f) })
        const saved = await db.from('media_assets').update({ status: 'processing', external_id: asset.id, playback_id: asset.playback_ids?.[0]?.id ?? null })
          .eq('tenant_id', tenant.id).eq('id', media.data.id)
        if (saved.error) throw new Error(saved.error.message)
        report.imported.push(title)
      } catch (e) {
        await forget(db, tenant.id, media.data.id)
        throw e
      }
    }
    for (const f of pick) {
      try { await importOne(f) } catch (e) { report.ok = false; report.error = words(e) }
    }
    return report
  } catch (e) {
    return { ...report, ok: false, error: words(e) }
  }
}
