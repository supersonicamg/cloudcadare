'use server'

import { z } from 'zod'
import { revalidatePath, updateTag } from 'next/cache'
import { ActionDenied, MfaRequired, requireActionAccess, type Access } from '@/lib/dal'
import type { KeepState } from '@/lib/use-keep-form'

const STUDENTS = { permission: 'enrollment.manage', feature: 'cohort.batches' } as const
const CONTENT = { permission: 'course.manage', feature: 'cohort.batches' } as const

function message(e: unknown): string {
  if (e instanceof MfaRequired) return 'This needs the two-step check first. Open My security, enter your code, then try again.'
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

/** Adds recordings, lessons or files to a batch, or (`add` false) takes them out of it. */
export async function setContent(courseId: string, batchId: string, add: boolean, _s: KeepState, form: FormData): Promise<KeepState> {
  const lessons = picked(form, 'l'), items = picked(form, 'r')
  if (!lessons.length && !items.length) return { error: 'Tick at least one.' }
  try {
    const a = await requireActionAccess(CONTENT)
    const { data: link } = await a.db.from('batch_courses').select('batch_id').eq('course_id', courseId).eq('batch_id', batchId).maybeSingle()
    if (!link) return { error: 'That batch is not part of this course.' }
    const batch_id = add ? batchId : null
    let done = 0
    for (const ids of chunks(lessons)) {
      const { data, error } = await a.db.from('lessons').update({ batch_id }).eq('course_id', courseId).in('id', ids).select('id')
      if (error) return { error: 'Could not save. Try again.' }
      done += data.length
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
    return { saved: true, message: `${count(done, 'item', 'items')} ${add ? 'added' : 'taken out'}.` }
  } catch (e) {
    return { error: message(e) }
  }
}
