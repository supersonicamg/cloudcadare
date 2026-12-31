'use server'

import { z } from 'zod'
import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { folderError, finishVideos, folderFileUrl, importFromFolder, discardFailedCopy, readBatchFolder, sharePointFor } from '@educore/core/media'
import { parseFolderLink } from '@educore/core/media/library'
import { queueListInvites } from '@educore/core/notifications'
import { isEnabled } from '@educore/features'
import { requireActionAccess, type Access } from '@/lib/dal'
import { actionMessage, dbMessage } from '@/lib/admin-errors'
import { kickOutbox } from '@/lib/outbox'
import type { ActResult } from '../_components/act'
import type { KeepState } from '@/lib/use-keep-form'

const STUDENTS = { permission: 'enrollment.manage', feature: 'cohort.batches' } as const
const CONTENT = { permission: 'course.manage', feature: 'cohort.batches' } as const

/** What students see changed: the public course page is cached too. */
function changed(a: Access) {
  updateTag(`tenant:${a.bundle.tenant.id}:catalog`)
  revalidatePath('/admin/batches', 'layout')
}

/** The ticked rows, as "kind:id". */
function picked(form: FormData, kind: string): string[] {
  return form.getAll('pick').map(String).filter((v) => v.startsWith(`${kind}:`))
    .map((v) => v.slice(kind.length + 1)).filter((id) => z.uuid().safeParse(id).success)
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const endOfBatchAccess = (day: string | null) => (day ? { access_until: day } : {})

/** The batch new payments join: one per course. */
async function takeNewStudents(a: Access, courseId: string, batchId: string): Promise<boolean> {
  const { data, error } = await a.db.from('batches').select('id, settings, batch_courses!inner(course_id)').eq('batch_courses.course_id', courseId)
  if (error) return false
  for (const b of data) {
    const settings = { ...(b.settings as Record<string, unknown>) }
    const want = b.id === batchId
    if ((settings.takes_new === 'true') === want) continue
    if (want) settings.takes_new = 'true'; else delete settings.takes_new
    const saved = await a.db.from('batches').update({ settings: settings as never }).eq('id', b.id)
    if (saved.error) return false
  }
  return true
}

/** The sessions and files of an earlier batch, again in this one and hidden. Videos are reused, not uploaded twice. */
async function copyContent(a: Access, courseId: string, from: string, to: string): Promise<number> {
  const lessons = await a.db.from('lessons')
    .select('id, section_id, type, title, summary, body, media_asset_id, external_url, embed, duration_seconds, position, is_mandatory, completion_rule, published_at')
    .eq('course_id', courseId).eq('batch_id', from).is('deleted_at', null).order('position').limit(500)
  if (lessons.error) throw new Error(lessons.error.message)
  let copied = 0
  for (const l of lessons.data) {
    const { id, ...fields } = l
    const made = await a.db.from('lessons').insert({ ...fields, tenant_id: a.bundle.tenant.id, course_id: courseId, batch_id: to, is_published: false }).select('id').single()
    if (made.error) throw new Error(made.error.message)
    copied++
    const items = await a.db.from('lesson_resources').select('kind, title, media_asset_id, external_url, body, allow_download, position').eq('lesson_id', id).is('deleted_at', null)
    if (items.error) throw new Error(items.error.message)
    if (items.data.length) {
      const saved = await a.db.from('lesson_resources').insert(items.data.map((r) => ({ ...r, tenant_id: a.bundle.tenant.id, lesson_id: made.data.id, batch_id: to })))
      if (saved.error) throw new Error(saved.error.message)
    }
  }
  return copied
}

export async function createBatch(_s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({
    course: z.uuid(), name: z.string().trim().min(1).max(80), start: z.iso.date().nullable(), end: z.iso.date().nullable(),
    access: z.iso.date().nullable(), copy: z.uuid().nullable(),
  }).safeParse({
    course: form.get('course_id'), name: form.get('name'), start: form.get('start') || null, end: form.get('end') || null,
    access: form.get('access') || null, copy: form.get('copy') || null,
  })
  if (!parsed.success) return { error: 'Give the batch a name. If you set dates, use real dates.' }
  const v = parsed.data
  if (v.start && v.end && v.end < v.start) return { error: 'The last day is before the first day.' }
  let id: string
  try {
    const a = await requireActionAccess(STUDENTS)
    const { data: links, error: linkError } = await a.db.from('batch_courses').select('batch_id').eq('course_id', v.course).limit(1)
    if (linkError) return { error: 'Could not save. Try again.' }
    // Only the course's first batch may take what is there already.
    const take = !links.length && form.get('take') === 'on'
    const opened = await a.db.rpc('open_batch', { p_course: v.course, p_batch: null as unknown as string, p_name: v.name, p_start: v.start as string, p_take_existing: take })
    if (opened.error) return { error: dbMessage(opened.error.message) }
    id = opened.data
    // From here the batch exists: a later step that fails is reported on its page, not by making a second batch.
    const saved = await a.db.from('batches').update({ end_date: v.end, settings: endOfBatchAccess(v.access) }).eq('id', id)
    if (saved.error) console.error('new batch dates:', saved.error.message)
    if (form.get('takes_new') === 'on') await takeNewStudents(a, v.course, id)
    if (v.copy) await copyContent(a, v.course, v.copy, id).catch((e) => console.error('copy batch:', e instanceof Error ? e.message : e))
    changed(a)
  } catch (e) {
    return { error: actionMessage(e) }
  }
  redirect(`/admin/batches/${id}`)
}

/** `batchId` null takes the ticked students out of their batch. */
export async function setStudents(courseId: string, batchId: string | null, _s: KeepState, form: FormData): Promise<KeepState> {
  const enrolled = picked(form, 'e'), listed = picked(form, 'w')
  if (!enrolled.length && !listed.length) return { error: 'Tick at least one student.' }
  try {
    const a = await requireActionAccess(STUDENTS)
    const { data, error } = await a.db.rpc('set_student_batch', { p_course: courseId, p_batch: batchId, p_enrollments: enrolled, p_list: listed })
    if (error) return { error: dbMessage(error.message) }
    changed(a)
    return { saved: true, message: `${count(data, 'student', 'students')} ${batchId ? 'added' : 'taken out'}.` }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

const chunks = <T,>(list: T[], size = 100) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

/**
 * A recording given to a batch is shown to it at once: staff should not have to switch it on somewhere else.
 * One with no video yet, or a video still being prepared, stays hidden and is counted in `waiting`.
 */
async function showRecordings(a: Access, courseId: string, ids: string[]): Promise<{ waiting: number } | { error: string }> {
  const { data, error } = await a.db.from('lessons').select('id, media_asset_id, external_url, published_at')
    .eq('course_id', courseId).eq('type', 'live').eq('is_published', false).is('deleted_at', null).in('id', ids)
  if (error) return { error: 'Could not save. Try again.' }
  const media = data.flatMap((l) => (l.media_asset_id ? [l.media_asset_id] : []))
  const busy = media.length ? await a.db.from('media_assets').select('id').in('id', media).neq('status', 'ready') : { data: [], error: null }
  if (busy.error) return { error: 'Could not save. Try again.' }
  const preparing = new Set(busy.data.map((m) => m.id))
  const ready = data.filter((l) => (l.media_asset_id ? !preparing.has(l.media_asset_id) : Boolean(l.external_url)))
  for (const l of ready) {
    const saved = await a.db.from('lessons').update({ is_published: true, ...(l.published_at ? {} : { published_at: new Date().toISOString() }) }).eq('id', l.id)
    if (saved.error) return { error: 'Could not save. Try again.' }
  }
  return { waiting: data.length - ready.length }
}

/** The batch of one class recording, chosen on the recording itself. Null: no batch. */
export async function setRecordingBatch(courseId: string, lessonId: string, batchId: string | null): Promise<{ error?: string }> {
  if (![courseId, lessonId, ...(batchId === null ? [] : [batchId])].every((v) => z.uuid().safeParse(v).success)) return { error: 'Choose a batch.' }
  try {
    const a = await requireActionAccess(CONTENT)
    if (batchId) {
      const { data: link } = await a.db.from('batch_courses').select('batch_id').eq('course_id', courseId).eq('batch_id', batchId).maybeSingle()
      if (!link) return { error: 'That batch is not part of this course.' }
    }
    const { data, error } = await a.db.from('lessons').update({ batch_id: batchId }).eq('id', lessonId).eq('course_id', courseId).eq('type', 'live').select('id')
    if (error || !data.length) return { error: 'Could not save. Try again.' }
    if (batchId) {
      const shown = await showRecordings(a, courseId, [lessonId])
      if ('error' in shown) return shown
    }
    changed(a)
    return {}
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** Adds recordings, lessons or files to a batch, or (`add` false) takes them out of it. */
export async function setContent(courseId: string, batchId: string, add: boolean, _s: KeepState, form: FormData): Promise<KeepState> {
  const lessons = picked(form, 'l'), items = picked(form, 'r')
  if (!lessons.length && !items.length) return { error: 'Tick at least one.' }
  try {
    const a = await requireActionAccess(CONTENT)
    const { data: link } = await a.db.from('batch_courses').select('batch_id').eq('course_id', courseId).eq('batch_id', batchId).maybeSingle()
    if (!link) return { error: 'That batch is not part of this course.' }
    const batch_id = add ? batchId : null
    let done = 0, waiting = 0
    for (const ids of chunks(lessons)) {
      const { data, error } = await a.db.from('lessons').update({ batch_id }).eq('course_id', courseId).in('id', ids).select('id')
      if (error) return { error: 'Could not save. Try again.' }
      done += data.length
      if (add) {
        const shown = await showRecordings(a, courseId, ids)
        if ('error' in shown) return shown
        waiting += shown.waiting
      }
    }
    for (const ids of chunks(items)) {
      // Only study material of this course.
      const own = await a.db.from('lesson_resources').select('id, lessons!inner(course_id)').eq('lessons.course_id', courseId).in('id', ids)
      if (own.error) return { error: 'Could not save. Try again.' }
      const { data, error } = await a.db.from('lesson_resources').update({ batch_id }).in('id', own.data.map((r) => r.id)).select('id')
      if (error) return { error: 'Could not save. Try again.' }
      done += data.length
    }
    changed(a)
    const later = waiting ? ` ${count(waiting, 'recording has', 'recordings have')} no video ready yet: press Show on ${waiting === 1 ? 'it' : 'them'} later.` : ''
    return { saved: true, message: `${count(done, 'item', 'items')} ${add ? 'added' : 'taken out'}.${later}` }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

const MANAGE = { permission: 'batch.manage', feature: 'cohort.batches' } as const

export async function updateBatch(batchId: string, courseId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({
    id: z.uuid(), course: z.uuid(), name: z.string().trim().min(1).max(80), status: z.enum(['upcoming', 'enrolling', 'ongoing', 'completed']),
    start: z.iso.date().nullable(), end: z.iso.date().nullable(), access: z.iso.date().nullable(),
  }).safeParse({ id: batchId, course: courseId, name: form.get('name'), status: form.get('status'), start: form.get('start') || null, end: form.get('end') || null, access: form.get('access') || null })
  if (!parsed.success) return { error: 'Give the batch a name. If you set dates, use real dates.' }
  const v = parsed.data
  if (v.start && v.end && v.end < v.start) return { error: 'The last day is before the first day.' }
  try {
    const a = await requireActionAccess(MANAGE)
    const had = await a.db.from('batches').select('settings').eq('id', v.id).maybeSingle()
    if (!had.data) return { error: 'That batch was not found.' }
    const settings = { ...(had.data.settings as Record<string, unknown>) }
    delete settings.access_until
    Object.assign(settings, endOfBatchAccess(v.access))
    const takes = form.get('takes_new') === 'on'
    if (!takes) delete settings.takes_new
    const { data, error } = await a.db.from('batches').update({ name: v.name, status: v.status, start_date: v.start, end_date: v.end, settings: settings as never }).eq('id', v.id).select('id')
    if (error || !data.length) return { error: 'Could not save. Try again.' }
    if (takes && !(await takeNewStudents(a, v.course, v.id))) return { error: 'Saved, but new payments were not pointed at this batch. Try again.' }
    changed(a)
    return { saved: true, message: 'Saved.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** Only an empty batch: deleting one removes its classes and links with it. */
export async function deleteBatch(batchId: string, _form: FormData): Promise<void> {
  const id = z.uuid().parse(batchId)
  const a = await requireActionAccess(MANAGE)
  const uses = await Promise.all(
    (['enrollments', 'access_whitelist', 'lessons', 'lesson_resources', 'live_sessions'] as const).map((t) => a.db.from(t).select('id', { count: 'exact', head: true }).eq('batch_id', id)),
  )
  if (uses.some((u) => u.error || u.count)) throw new Error('This batch still has students, recordings or classes')
  const { error } = await a.db.from('batches').delete().eq('id', id)
  if (error) throw new Error('Could not delete the batch')
  changed(a)
  redirect('/admin/batches')
}

// ----------------------------------------------------------- the SharePoint folder (plan/20 §5)

const UPLOAD = { permission: 'content.upload', feature: 'core.media' } as const

/** Remembers the folder of a batch. Pasted once; "Change" clears it. */
export async function linkFolder(batchId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const raw = String(form.get('folder') ?? '').trim()
  if (raw && !parseFolderLink(raw)) return { error: 'Paste the address of a SharePoint folder, starting with https:// and ending before any file name.' }
  try {
    const a = await requireActionAccess(MANAGE)
    const had = await a.db.from('batches').select('settings').eq('id', z.uuid().parse(batchId)).maybeSingle()
    if (!had.data) return { error: 'That batch was not found.' }
    const settings = { ...(had.data.settings as Record<string, unknown>) }
    delete settings.seen
    delete settings.auto
    if (raw) settings.folder = raw; else delete settings.folder
    const { error } = await a.db.from('batches').update({ settings: settings as never }).eq('id', batchId)
    if (error) return { error: 'Could not save. Try again.' }
    changed(a)
    return { saved: true }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** The batch, its course and its folder, checked for the signed-in person. */
async function folderTarget(batchId: string, courseId: string) {
  await requireActionAccess(CONTENT)
  const a = await requireActionAccess(UPLOAD)
  const ids = z.object({ batch: z.uuid(), course: z.uuid() }).parse({ batch: batchId, course: courseId })
  const [row, link] = await Promise.all([
    a.db.from('batches').select('settings').eq('id', ids.batch).maybeSingle(),
    a.db.from('batch_courses').select('batch_id').eq('batch_id', ids.batch).eq('course_id', ids.course).maybeSingle(),
  ])
  const settings = (row.data?.settings ?? {}) as Record<string, unknown>
  const folder = typeof settings.folder === 'string' ? parseFolderLink(settings.folder) : null
  if (!link.data || !folder || !sharePointFor(a.bundle.tenant.slug).ready) return null
  return { a, folder, settings, target: { tenant: { id: a.bundle.tenant.id, slug: a.bundle.tenant.slug }, courseId: ids.course, batchId: ids.batch } }
}

/** Whether the scheduler adds new videos of this batch's folder by itself, and whether students see them. */
export async function setAutoAdd(batchId: string, courseId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const mode = z.enum(['off', 'show', 'hidden']).safeParse(form.get('auto'))
  if (!mode.success) return { error: 'Choose one.' }
  try {
    const t = await folderTarget(batchId, courseId)
    if (!t) return { error: 'That folder is not linked any more.' }
    const settings = { ...t.settings }
    if (mode.data === 'off') delete settings.auto
    else {
      // Switching on: what is in the folder now stays a person's choice. Only later arrivals are added by themselves.
      if (!settings.auto) {
        const { keys } = await readBatchFolder(t.target, t.folder)
        settings.seen = [...new Set([...(Array.isArray(settings.seen) ? settings.seen : []), ...keys])]
      }
      settings.auto = mode.data
    }
    const { data, error } = await t.a.db.from('batches').update({ settings: settings as never }).eq('id', t.target.batchId).select('id')
    if (error || !data.length) return { error: 'Could not save. Try again.' }
    changed(t.a)
    return { saved: true, message: 'Saved.' }
  } catch (e) {
    return { error: folderError(e) }
  }
}

/** A short-lived address to watch one video before adding it: some old recordings showed private screens. */
export async function peekVideo(batchId: string, courseId: string, itemId: string): Promise<{ url?: string; error?: string }> {
  try {
    const t = await folderTarget(batchId, courseId)
    if (!t) return { error: 'That folder is not linked any more.' }
    const url = await folderFileUrl(t.folder, String(itemId))
    return url ? { url } : { error: 'That file is not in the folder any more.' }
  } catch (e) {
    return { error: folderError(e) }
  }
}

export interface Imported { error?: string; done?: { sessions: number; files: number } }

export async function importFolder(batchId: string, courseId: string, _s: Imported, form: FormData): Promise<Imported> {
  const loose: Record<string, string> = {}
  for (const [key, value] of form.entries()) if (key.startsWith('loose:') && value) loose[key.slice(6)] = String(value)
  try {
    const t = await folderTarget(batchId, courseId)
    if (!t) return { error: 'That folder is not linked any more.' }
    const { a } = t
    const started = await importFromFolder(t.target, t.folder, {
      sessions: form.getAll('session').map(String), loose, sectionId: z.uuid().parse(form.get('section')), show: form.get('show') === '1',
    }, a.memberId, { documents: isEnabled(a.bundle.features, 'content.documents'), downloads: isEnabled(a.bundle.features, 'content.downloads') })
    if ('error' in started) return started
    // What was in the folder at this moment: only later arrivals are announced as new.
    const saved = await a.db.from('batches').update({ settings: { ...t.settings, seen: started.keys } as never }).eq('id', t.target.batchId)
    if (saved.error) console.error('folder seen:', saved.error.message)
    after(async () => {
      try { await started.finish(); await finishVideos(t.target.tenant.id) } catch (e) { console.error('folder import:', e instanceof Error ? e.message : e) }
    })
    changed(a)
    return { done: { sessions: started.sessions, files: started.files } }
  } catch (e) {
    return { error: folderError(e) }
  }
}

export async function removeFailedCopy(mediaId: string): Promise<ActResult> {
  try {
    await requireActionAccess(CONTENT)
    const a = await requireActionAccess(UPLOAD)
    await discardFailedCopy(a.bundle.tenant.id, z.uuid().parse(mediaId))
    changed(a)
    return { message: 'Removed. Add it again from the folder.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

// ----------------------------------------------------------- one session

export async function renameSession(lessonId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const p = z.object({ id: z.uuid(), title: z.string().trim().min(2).max(160) }).safeParse({ id: lessonId, title: form.get('title') })
  if (!p.success) return { error: 'The name needs at least 2 characters.' }
  try {
    const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
    const { data, error } = await a.db.from('lessons').update({ title: p.data.title }).eq('id', p.data.id).select('id')
    if (error || !data.length) return { error: 'Could not save. Try again.' }
    changed(a)
    return { saved: true, message: 'Saved.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function removeFile(resourceId: string, restore: boolean): Promise<ActResult> {
  try {
    const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
    const { data, error } = await a.db.from('lesson_resources').update({ deleted_at: restore ? null : new Date().toISOString() }).eq('id', z.uuid().parse(resourceId)).select('id')
    if (error || !data.length) return { error: 'Could not save. Try again.' }
    changed(a)
    return {}
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

// ----------------------------------------------------------- class times and reminders

/** Weekly classes on the chosen days: "Mondays and Thursdays at 7 pm, 24 classes". */
export async function addClassTimes(batchId: string, courseId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const p = z.object({
    batch: z.uuid(), course: z.uuid(), title: z.string().trim().min(2).max(160), first: z.iso.date(), time: z.string().regex(/^\d{2}:\d{2}$/),
    minutes: z.coerce.number().int().min(15).max(600), link: z.url({ protocol: /^https$/ }).max(2000), count: z.coerce.number().int().min(1).max(60),
    days: z.array(z.coerce.number().int().min(0).max(6)).min(1),
  }).safeParse({
    batch: batchId, course: courseId, title: form.get('title'), first: form.get('first'), time: form.get('time'), minutes: form.get('minutes'),
    link: String(form.get('link') ?? '').trim(), count: form.get('count'), days: form.getAll('day'),
  })
  if (!p.success) {
    const field = p.error.issues[0]?.path[0]
    return { error: field === 'days' ? 'Tick at least one day.' : field === 'link' ? 'Paste the full meeting link. It starts with https://' : field === 'count' ? 'Choose between 1 and 60 classes.' : 'Fill in the name, start date and time.' }
  }
  const v = p.data
  const starts: Date[] = []
  const from = new Date(`${v.first}T00:00:00Z`)
  for (let i = 0; starts.length < v.count && i < 7 * 61; i++) {
    const day = new Date(from.getTime() + i * 86_400_000)
    if (v.days.includes(day.getUTCDay())) starts.push(new Date(`${day.toISOString().slice(0, 10)}T${v.time}:00+05:30`))
  }
  try {
    const a = await requireActionAccess({ permission: 'live.manage', feature: 'live.classes' })
    const link = await a.db.from('batch_courses').select('batch_id').eq('batch_id', v.batch).eq('course_id', v.course).maybeSingle()
    if (!link.data) return { error: 'That batch was not found.' }
    const host = new URL(v.link).hostname
    const provider = /(^|\.)teams\.(microsoft|live)\.com$/.test(host) ? 'ms_teams' : /(^|\.)zoom\.(us|com)$/.test(host) ? 'zoom' : host === 'meet.google.com' ? 'google_meet' : 'custom'
    const series = crypto.randomUUID()
    const { error } = await a.db.from('live_sessions').insert(starts.map((start) => ({
      tenant_id: a.bundle.tenant.id, host_member_id: a.memberId, series_id: series, course_id: v.course, batch_id: v.batch, title: v.title,
      starts_at: start.toISOString(), ends_at: new Date(start.getTime() + v.minutes * 60_000).toISOString(), provider, join_url: v.link,
    })))
    if (error) return { error: 'Could not add the classes. Try again.' }
    changed(a)
    return { saved: true, message: `${starts.length} ${starts.length === 1 ? 'class' : 'classes'} added. Students see them now.` }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** "Send again" for everyone in the batch who has not joined. */
export async function remindBatch(batchId: string, courseId: string): Promise<ActResult> {
  try {
    const a = await requireActionAccess({ permission: 'enrollment.manage', feature: 'catalog.courses' })
    const { data, error } = await a.db.from('access_whitelist').select('email_norm').eq('batch_id', z.uuid().parse(batchId)).eq('course_id', z.uuid().parse(courseId)).eq('status', 'waiting').limit(500)
    if (error) return { error: 'Could not read the invites. Try again.' }
    if (!data.length) return { message: 'Everyone has joined.' }
    await queueListInvites({ tenantId: a.bundle.tenant.id, courseId, emails: data.map((r) => String(r.email_norm)) })
    kickOutbox()
    return { message: `Sent to ${data.length}.` }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}
