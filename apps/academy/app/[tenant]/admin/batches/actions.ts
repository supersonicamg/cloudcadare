'use server'

import { z } from 'zod'
import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { ActionDenied, MfaRequired, requireActionAccess, type Access } from '@/lib/dal'
import type { KeepState } from '@/lib/use-keep-form'

const STUDENTS = { permission: 'enrollment.manage', feature: 'cohort.batches' } as const
const CONTENT = { permission: 'course.manage', feature: 'cohort.batches' } as const

function message(e: unknown): string {
  if (e instanceof MfaRequired) return 'This needs the two-step check first. Open My account, enter your code, then try again.'
  if (e instanceof ActionDenied) return 'You do not have permission to do that.'
  return 'Something went wrong. Try again.'
}

const dbError = (m: string) =>
  m.includes('mfa_required') ? message(new MfaRequired())
  : m.includes('not_allowed') ? message(new ActionDenied())
  : m.includes('name_taken') ? 'A batch with that name exists already. Use another name.'
  : m.includes('name_required') ? 'Give the batch a name.'
  : m.includes('batch_not_found') ? 'That batch is not part of this course.'
  : 'Could not save. Try again.'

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

export async function createBatch(_s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({
    course: z.uuid(), existing: z.uuid().nullable(), name: z.string().trim().max(80).nullable(), start: z.iso.date().nullable(),
  }).safeParse({
    course: form.get('course_id'), existing: form.get('existing') || null, name: form.get('name') || null, start: form.get('start') || null,
  })
  if (!parsed.success) return { error: 'Choose a course. If you set a start date, use a real date.' }
  if (!parsed.data.existing && !parsed.data.name) return { error: 'Give the batch a name.' }
  try {
    const a = await requireActionAccess(STUDENTS)
    const { data: links, error: linkError } = await a.db.from('batch_courses').select('batch_id').eq('course_id', parsed.data.course).limit(1)
    if (linkError) return { error: 'Could not save. Try again.' }
    // Only the course's first batch may take what is there already.
    const take = !links.length && form.get('take') === 'on'
    const { error } = await a.db.rpc('open_batch', {
      p_course: parsed.data.course, p_batch: parsed.data.existing, p_name: parsed.data.name, p_start: parsed.data.start, p_take_existing: take,
    })
    if (error) return { error: dbError(error.message) }
    changed(a)
    return { saved: true, message: take ? 'Batch ready. The course’s current students and recordings are in it.' : 'Batch ready. Open it to add students and recordings.' }
  } catch (e) {
    return { error: message(e) }
  }
}

/** `batchId` null takes the ticked students out of their batch. */
export async function setStudents(courseId: string, batchId: string | null, _s: KeepState, form: FormData): Promise<KeepState> {
  const enrolled = picked(form, 'e'), listed = picked(form, 'w')
  if (!enrolled.length && !listed.length) return { error: 'Tick at least one student.' }
  try {
    const a = await requireActionAccess(STUDENTS)
    const { data, error } = await a.db.rpc('set_student_batch', { p_course: courseId, p_batch: batchId, p_enrollments: enrolled, p_list: listed })
    if (error) return { error: dbError(error.message) }
    changed(a)
    return { saved: true, message: `${count(data, 'student', 'students')} ${batchId ? 'added' : 'taken out'}.` }
  } catch (e) {
    return { error: message(e) }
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
    return { error: message(e) }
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
    return { error: message(e) }
  }
}

const MANAGE = { permission: 'batch.manage', feature: 'cohort.batches' } as const

export async function updateBatch(batchId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({
    id: z.uuid(), name: z.string().trim().min(1).max(80), status: z.enum(['upcoming', 'enrolling', 'ongoing', 'completed']),
    start: z.iso.date().nullable(), end: z.iso.date().nullable(),
  }).safeParse({ id: batchId, name: form.get('name'), status: form.get('status'), start: form.get('start') || null, end: form.get('end') || null })
  if (!parsed.success) return { error: 'Give the batch a name. If you set dates, use real dates.' }
  const v = parsed.data
  if (v.start && v.end && v.end < v.start) return { error: 'The last day is before the first day.' }
  try {
    const a = await requireActionAccess(MANAGE)
    const { data, error } = await a.db.from('batches').update({ name: v.name, status: v.status, start_date: v.start, end_date: v.end }).eq('id', v.id).select('id')
    if (error || !data.length) return { error: 'Could not save. Try again.' }
    changed(a)
    return { saved: true, message: 'Saved.' }
  } catch (e) {
    return { error: message(e) }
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
