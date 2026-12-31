// Fills one app batch with videos and study files from its SharePoint folder, following a hand-made plan (plan/21).
//
//   N22=~/.local/share/fnm/node-versions/v22.23.5/installation/bin/node        # needs Node 22 (the shell default is 20)
//   $N22 scripts/batch-onboarding/import-batch.mjs apps/academy/.env.local scripts/batch-onboarding/plans/batch-11.mjs dry
//   ... dry     reads only: checks the plan against the real folder, shows what is reused and what is new
//   ... apply   creates topics, copies study files (Office -> PDF), sends NEW videos to Mux. Refuses if the batch already has topics.
//   ... settle  asks Mux whether the new videos are ready; marks them ready and shows them. Run until "still preparing 0".
//
// Videos whose exact byte size is already in Mux (from an earlier import) are REUSED, not uploaded again.
// The plan file exports: BATCH_NAME, SOURCE_FOLDER, SITE, MONTHS {key: month title}, TOPICS, BATCH_FILES, SKIP.
import fs from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const [envPath, planPath, mode = 'dry'] = process.argv.slice(2)
if (!envPath || !planPath) { console.error('usage: import-batch.mjs <env file> <plan file> dry|apply|settle'); process.exit(1) }
const { BATCH_NAME, SOURCE_FOLDER, SITE, MONTHS: MONTH_TITLES, TOPICS, BATCH_FILES, SKIP } = await import(pathToFileURL(path.resolve(planPath)).href)

const env = Object.fromEntries(fs.readFileSync(envPath, 'utf8').split('\n').filter((l) => /^[A-Z_0-9]+=/.test(l)).map((l) => {
  const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, '')]
}))

// The home network sometimes drops for a moment (ENETUNREACH): try again a few times before giving up.
const realFetch = globalThis.fetch
globalThis.fetch = async (...a) => {
  for (let i = 0; ; i++) {
    try { return await realFetch(...a) } catch (e) { if (i >= 5) throw e; await new Promise((r) => setTimeout(r, 3000 * (i + 1))) }
  }
}
const req = createRequire(new URL('../../packages/auth/package.json', import.meta.url))
const { createClient } = req('@supabase/supabase-js')
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const must = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data }

// ---- the batch, its course, its months (all found by name)
const batches = must(await db.from('batches').select('id, tenant_id, name').eq('name', BATCH_NAME), 'batch')
if (batches.length !== 1) throw new Error(`Expected exactly one batch called "${BATCH_NAME}", found ${batches.length}`)
const BATCH = batches[0].id, TENANT = batches[0].tenant_id
const links = must(await db.from('batch_courses').select('course_id').eq('batch_id', BATCH), 'batch course')
if (links.length !== 1) throw new Error('The batch must belong to exactly one course')
const COURSE = links[0].course_id
const sections = must(await db.from('course_sections').select('id, title').eq('tenant_id', TENANT).eq('course_id', COURSE).is('deleted_at', null), 'months')
const MONTHS = {}
for (const [k, title] of Object.entries(MONTH_TITLES)) {
  const hit = sections.filter((s) => s.title === title)
  if (hit.length !== 1) throw new Error(`Month "${title}" not found once in this course. Months: ${sections.map((s) => s.title).join(' | ')}`)
  MONTHS[k] = hit[0].id
}
const G = 'https://graph.microsoft.com/v1.0'

// ---- SharePoint (read only; the client's own app registration, RECORDINGS_AZURE_* in the env file)
const tok = (await (await fetch(`https://login.microsoftonline.com/${env.RECORDINGS_AZURE_TENANT_ID}/oauth2/v2.0/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.RECORDINGS_AZURE_CLIENT_ID, client_secret: env.RECORDINGS_AZURE_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default' }) })).json()).access_token
if (!tok) throw new Error('Microsoft sign-in failed (client secret expired?)')
const get = async (u) => { const r = await fetch(u.startsWith('http') ? u : G + u, { headers: { authorization: 'Bearer ' + tok } }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.json() }
const all = async (u) => { const o = []; while (u) { const p = await get(u); o.push(...p.value); u = p['@odata.nextLink'] } return o }
const siteUrl = new URL(SITE)
const site = await get(`/sites/${siteUrl.hostname}:${siteUrl.pathname}`)
const drive = await get(`/sites/${site.id}/drive`)
const files = new Map() // file name -> { driveId, itemId, size, createdAt, sub }
for (const sub of ['Videos', 'Study Materials']) {
  const enc = `${SOURCE_FOLDER}/${sub}`.split('/').map(encodeURIComponent).join('/')
  for (const i of await all(`/drives/${drive.id}/root:/${enc}:/children?$top=200&$select=id,name,size,file,createdDateTime`)) {
    if (!i.file) continue
    if (files.has(i.name)) throw new Error('same file name twice: ' + i.name)
    files.set(i.name, { driveId: drive.id, itemId: i.id, name: i.name, size: i.size, createdAt: i.createdDateTime, sub })
  }
}

const mux = async (p, init = {}) => {
  const r = await fetch('https://api.mux.com/video/v1' + p, { ...init, headers: { authorization: 'Basic ' + Buffer.from(`${env.MUX_TOKEN_ID}:${env.MUX_TOKEN_SECRET}`).toString('base64'), 'content-type': 'application/json' } })
  const b = await r.json().catch(() => ({}))
  if (!r.ok || !b.data) throw new Error(`Mux ${r.status} ${(b.error?.messages ?? []).join(' ')}`)
  return b.data
}

// ================= settle: the new videos are ready once Mux says so
if (mode === 'settle') {
  const lessons = must(await db.from('lessons').select('id, media_asset_id').eq('batch_id', BATCH).eq('type', 'live').is('deleted_at', null), 'lessons')
  const pending = must(await db.from('media_assets').select('id, external_id, status').in('id', lessons.map((l) => l.media_asset_id)).in('status', ['processing', 'uploading']), 'pending')
  let ready = 0, failed = 0, still = 0
  for (const a of pending) {
    const m = a.external_id ? await mux('/assets/' + a.external_id).catch(() => null) : null
    if (m?.status === 'ready') {
      const sec = m.duration ? Math.round(m.duration) : null
      must(await db.from('media_assets').update({ status: 'ready', duration_seconds: sec }).eq('id', a.id), 'ready')
      must(await db.from('lessons').update({ is_published: true, ...(sec ? { duration_seconds: sec } : {}) }).eq('batch_id', BATCH).eq('media_asset_id', a.id), 'show')
      ready++
    } else if (!m || m.status === 'errored') { must(await db.from('media_assets').update({ status: 'failed' }).eq('id', a.id), 'failed'); failed++ } else still++
  }
  console.log(`ready ${ready}, failed ${failed}, still preparing ${still}`)
  process.exit(0)
}

// ---- the plan must cover every file exactly once
const planned = new Set(), problems = []
const use = (n, sub) => { const f = files.get(n); if (!f) problems.push(`not in folder: ${n}`); else if (f.sub !== sub) problems.push(`wrong folder: ${n}`); if (planned.has(n)) problems.push(`planned twice: ${n}`); planned.add(n) }
for (const [, , v, docs] of TOPICS) { if (v) use(v, 'Videos'); for (const [n] of docs) use(n, 'Study Materials') }
for (const [n] of BATCH_FILES.files) use(n, 'Study Materials')
for (const n of SKIP) use(n, files.get(n)?.sub) // SKIP may hold a study file or a duplicate video
for (const n of files.keys()) if (!planned.has(n)) console.log('  (left out on purpose) ' + n)
if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exit(1) }

// ---- what Mux already holds, by exact size
const sizes = [...files.values()].filter((f) => f.sub === 'Videos').map((f) => f.size)
const existing = must(await db.from('media_assets').select('id, title, size_bytes, status, duration_seconds')
  .eq('tenant_id', TENANT).eq('kind', 'video').eq('provider', 'mux').is('deleted_at', null).in('size_bytes', sizes), 'existing assets')
const bySize = new Map()
for (const a of existing) if (a.status === 'ready' && !bySize.has(a.size_bytes)) bySize.set(a.size_bytes, a)
const lessonDates = new Map()
if (existing.length) for (const l of must(await db.from('lessons').select('media_asset_id, published_at').eq('tenant_id', TENANT).in('media_asset_id', existing.map((a) => a.id)).is('deleted_at', null), 'dates')) if (l.published_at && !lessonDates.has(l.media_asset_id)) lessonDates.set(l.media_asset_id, l.published_at)
const classDate = (f) => {
  const m = /(20\d{2})(\d{2})(\d{2})[_-](\d{2})(\d{2})(\d{2})/.exec(f.name)
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+05:30`).toISOString() : f.createdAt
}

console.log(`\n${BATCH_NAME}: ${TOPICS.length} topics${BATCH_FILES.files.length ? ' + 1 batch-files topic' : ''}\n`)
let reused = 0, fresh = 0, docsN = 0, newBytes = 0
for (const [title, month, v, docs] of TOPICS) {
  const f = files.get(v), a = bySize.get(f.size)
  if (a) reused++; else { fresh++; newBytes += f.size }
  docsN += docs.length
  console.log(`[${month}] ${title}\n      video: ${v} (${(f.size / 1e6).toFixed(0)} MB) -> ${a ? `REUSE Mux "${a.title}"` : 'new upload to Mux'}${docs.length ? `\n      files: ${docs.map((d) => d[1]).join(' | ')}` : ''}`)
}
docsN += BATCH_FILES.files.length
console.log(`\nvideos: ${reused} reused from Mux, ${fresh} new (${(newBytes / 1e9).toFixed(1)} GB to upload; Mux storage is about $0.003 per minute per month). study files: ${docsN}`)
if (mode !== 'apply') process.exit(0)

// ================= apply
const staff = must(await db.from('media_assets').select('uploaded_by').eq('tenant_id', TENANT).eq('provider', 'mux').not('uploaded_by', 'is', null).limit(1), 'staff')[0]?.uploaded_by
if (!staff) throw new Error('no staff member found to record as uploader')
if (must(await db.from('lessons').select('id').eq('batch_id', BATCH).is('deleted_at', null).limit(1), 'already?').length) throw new Error(`${BATCH_NAME} already has topics; stopping so nothing is added twice. Remove the partial ones first.`)

const downloadUrl = async (f) => (await get(`/drives/${f.driveId}/items/${f.itemId}`))['@microsoft.graph.downloadUrl']
const key = (f) => `${f.driveId}:${f.itemId}`
const lastPos = {}
for (const [m, id] of Object.entries(MONTHS)) lastPos[m] = must(await db.from('lessons').select('position').eq('tenant_id', TENANT).eq('section_id', id).is('deleted_at', null).order('position', { ascending: false }).limit(1), 'pos')[0]?.position ?? 0
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }
const extOf = (n) => (/\.([A-Za-z0-9]{1,8})$/.exec(n)?.[1] ?? '').toLowerCase()
const safe = (n) => n.replace(/[^\w .()&'-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)

async function addDocs(lessonId, docs) {
  let pos = 0
  for (const [name, title] of docs) {
    const f = files.get(name)
    const office = ['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'].includes(extOf(name))
    const ext = office ? 'pdf' : extOf(name)
    const r = await fetch(`${G}/drives/${f.driveId}/items/${f.itemId}/content${office ? '?format=pdf' : ''}`, { headers: { authorization: 'Bearer ' + tok } })
    if (!r.ok) throw new Error(`download ${name}: ${r.status}`)
    const bytes = Buffer.from(await r.arrayBuffer())
    const storagePath = `${TENANT}/lessons/${lessonId}/${crypto.randomUUID()}.${ext}`
    const up = await db.storage.from('course-media').upload(storagePath, bytes, { contentType: MIME[ext] ?? 'application/octet-stream' })
    if (up.error) throw new Error(`upload ${name}: ${up.error.message}`)
    const isImg = ['png', 'jpg', 'jpeg'].includes(ext)
    const media = must(await db.from('media_assets').insert({
      tenant_id: TENANT, kind: isImg ? 'image' : 'document', provider: 'supabase', title: safe(title), status: 'ready', storage_bucket: 'course-media', storage_path: storagePath,
      mime_type: MIME[ext] ?? 'application/octet-stream', size_bytes: bytes.length, uploaded_by: staff, metadata: { source: 'sharepoint', item: key(f), name, lesson: lessonId },
    }).select('id').single(), 'doc asset')
    must(await db.from('lesson_resources').insert({
      tenant_id: TENANT, lesson_id: lessonId, kind: isImg ? 'image' : 'pdf', title: title.slice(0, 160), media_asset_id: media.id, batch_id: BATCH, position: ++pos, allow_download: false,
    }), 'resource')
    process.stdout.write('.')
  }
}

let n = 0, sent = 0
for (const [title, month, v, docs] of TOPICS) {
  const f = files.get(v)
  let asset = bySize.get(f.size), show = true
  const publishedAt = asset ? (lessonDates.get(asset.id) ?? classDate(f)) : classDate(f)
  if (!asset) {
    const m = must(await db.from('media_assets').insert({
      tenant_id: TENANT, kind: 'video', provider: 'mux', title: title.slice(0, 160), status: 'uploading', size_bytes: f.size, uploaded_by: staff,
      metadata: { signed: true, source: 'sharepoint', item: key(f), name: f.name, show: true },
    }).select('id').single(), 'video asset')
    try {
      const a = await mux('/assets', { method: 'POST', body: JSON.stringify({ inputs: [{ url: await downloadUrl(f) }], playback_policies: ['signed'], video_quality: 'basic', passthrough: key(f).slice(0, 255), meta: { title: title.slice(0, 512) } }) })
      must(await db.from('media_assets').update({ status: 'processing', external_id: a.id, playback_id: a.playback_ids?.[0]?.id ?? null }).eq('id', m.id), 'save mux id')
      sent++
    } catch (e) {
      must(await db.from('media_assets').update({ status: 'failed', metadata: { signed: true, source: 'sharepoint', item: key(f), name: f.name, error: String(e.message) } }).eq('id', m.id), 'mark failed')
      console.log('\nMUX FAILED for', f.name, e.message)
    }
    asset = { id: m.id, duration_seconds: null }
    show = false // shown by "settle" once Mux has finished
  }
  const lesson = must(await db.from('lessons').insert({
    tenant_id: TENANT, course_id: COURSE, section_id: MONTHS[month], type: 'live', title: title.slice(0, 160), position: ++lastPos[month], media_asset_id: asset.id,
    batch_id: BATCH, is_published: show, published_at: publishedAt, duration_seconds: asset.duration_seconds ?? null, completion_rule: { type: 'watch_pct', pct: 90 },
  }).select('id').single(), 'lesson')
  process.stdout.write(`\n${++n}. ${title} `)
  await addDocs(lesson.id, docs)
}
if (BATCH_FILES.files.length) {
  const lesson = must(await db.from('lessons').insert({
    tenant_id: TENANT, course_id: COURSE, section_id: MONTHS[BATCH_FILES.month], type: 'article', title: 'Batch files', position: ++lastPos[BATCH_FILES.month], batch_id: BATCH,
    is_published: true, published_at: new Date().toISOString(), is_mandatory: false, body: { format: 'markdown', text: 'Study files for your batch.' },
  }).select('id').single(), 'batch files lesson')
  process.stdout.write('\nBatch files ')
  await addDocs(lesson.id, BATCH_FILES.files)
}
console.log(`\n\nDone. ${sent} new videos are with Mux. Run "settle" until it says "still preparing 0".`)
