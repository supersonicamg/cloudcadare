// Invites for one batch (plan/21 steps 7 to 10). Talks to the database with the service key; it sends nothing itself:
// "test" and "queue-waiting" only QUEUE invite emails. Send them with send-outbox.sh.
//
//   $N22 scripts/batch-onboarding/invites.mjs <env file> "Batch 11" status                 who is on the list, joined or waiting, and which mails were sent
//   $N22 scripts/batch-onboarding/invites.mjs <env file> "Batch 11" test someone@temp.com  add ONE temp address to the batch and queue its invite
//   $N22 scripts/batch-onboarding/invites.mjs <env file> "Batch 11" check someone@temp.com did the test address join, in which batch, how many topics
//   $N22 scripts/batch-onboarding/invites.mjs <env file> "Batch 11" queue-waiting          queue an invite for EVERY waiting address of the batch (only after the user confirmed the test)
// Every command refuses to queue while other mail is already waiting in the outbox, so nothing unexpected goes out.
import fs from 'node:fs'
import { createRequire } from 'node:module'

const [envPath, batchName, cmd = 'status', arg] = process.argv.slice(2)
if (!envPath || !batchName) { console.error('usage: invites.mjs <env file> "<batch name>" status|test|check|queue-waiting [email]'); process.exit(1) }
const env = Object.fromEntries(fs.readFileSync(envPath, 'utf8').split('\n').filter((l) => /^[A-Z_0-9]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, '')] }))
const { createClient } = createRequire(new URL('../../packages/auth/package.json', import.meta.url))('@supabase/supabase-js')
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const must = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data }

const b = must(await db.from('batches').select('id, tenant_id, name, batch_courses(course_id)').eq('name', batchName), 'batch')
if (b.length !== 1) throw new Error(`Expected one batch called "${batchName}", found ${b.length}`)
const BATCH = b[0].id, TENANT = b[0].tenant_id, COURSE = b[0].batch_courses[0].course_id
const pending = async () => must(await db.from('outbox_events').select('id').is('published_at', null), 'outbox').length
const queue = async (emails) => {
  if (await pending()) throw new Error('The outbox is not empty. Send or look at what is waiting first, then try again.')
  must(await db.from('outbox_events').insert(emails.map((email) => ({ tenant_id: TENANT, event_type: 'whitelist.invited', aggregate_type: 'course', aggregate_id: COURSE, payload: { email } }))), 'queue')
  console.log(`queued ${emails.length} invite email(s). Now run send-outbox.sh (it sends 5 per run; run it until it says claimed 0).`)
}

if (cmd === 'status') {
  const w = must(await db.from('access_whitelist').select('email_norm, full_name, status, expires_at').eq('batch_id', BATCH).order('created_at'), 'list')
  const d = must(await db.from('message_deliveries').select('recipient, status, created_at').eq('event_key', 'whitelist.invited'), 'mails')
  console.log(`${batchName}: ${w.length} on the invite list`)
  for (const r of w) {
    const m = d.filter((x) => x.recipient === r.email_norm)
    console.log(r.email_norm.padEnd(40), r.status.padEnd(8), 'ends', (r.expires_at ?? 'no end date').slice(0, 10).padEnd(12), 'invite mail:', m.map((x) => `${x.status} ${x.created_at.slice(0, 16)}`).join(', ') || 'NOT SENT')
  }
  console.log('outbox waiting:', await pending())
} else if (cmd === 'test') {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(arg ?? '')) throw new Error('give the temp email address')
  const email = arg.toLowerCase()
  if (must(await db.from('access_whitelist').select('id').eq('tenant_id', TENANT).eq('course_id', COURSE).eq('email_norm', email), 'exists').length) throw new Error('that address is already on a list')
  const staff = must(await db.from('media_assets').select('uploaded_by').eq('tenant_id', TENANT).eq('provider', 'mux').not('uploaded_by', 'is', null).limit(1), 'staff')[0]?.uploaded_by
  const end = new Date(); end.setMonth(end.getMonth() + 6)
  must(await db.from('access_whitelist').insert({ tenant_id: TENANT, email_norm: email, full_name: `${batchName} test`, course_id: COURSE, batch_id: BATCH, expires_at: end.toISOString(), added_by: staff }), 'add')
  console.log(`added ${email} to ${batchName} (access ends ${end.toISOString().slice(0, 10)})`)
  await queue([email])
} else if (cmd === 'check') {
  const email = (arg ?? '').toLowerCase()
  const w = must(await db.from('access_whitelist').select('status, claimed_at, batch_id').eq('tenant_id', TENANT).eq('email_norm', email), 'row')
  const m = must(await db.from('tenant_members').select('id, display_name, status').eq('tenant_id', TENANT).eq('email', email), 'member')
  const e = m[0] ? must(await db.from('enrollments').select('status, batch_id, expires_at, lessons_total, progress_pct').eq('member_id', m[0].id), 'enrolment') : []
  const l = must(await db.from('lessons').select('is_published').eq('batch_id', BATCH).is('deleted_at', null), 'lessons')
  console.log({ invite: w[0]?.status ?? 'none', member: m[0] ?? 'no account yet', enrolments: e, inThisBatch: e.some((x) => x.batch_id === BATCH), topics: l.length, shown: l.filter((x) => x.is_published).length })
} else if (cmd === 'queue-waiting') {
  const w = must(await db.from('access_whitelist').select('email_norm').eq('tenant_id', TENANT).eq('course_id', COURSE).eq('batch_id', BATCH).eq('status', 'waiting'), 'waiting')
  if (!w.length) throw new Error('nobody is waiting')
  const sent = new Set(must(await db.from('message_deliveries').select('recipient').eq('event_key', 'whitelist.invited').eq('status', 'sent'), 'mails').map((x) => x.recipient))
  const again = w.filter((r) => sent.has(r.email_norm))
  if (again.length) console.log(`note: ${again.length} of them already got an invite mail before (${again.map((r) => r.email_norm).join(', ')}); they get another with a fresh link`)
  await queue(w.map((r) => r.email_norm))
} else throw new Error('unknown command ' + cmd)
