'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { normaliseWhatsapp, parseLearnerList } from '@educore/core/accounts'
import { setAccessEnd, setSuspended, updateStudent, type Actor } from '@educore/core/accounts/privileged'
import { queueListInvites } from '@educore/core/notifications'
import { isEnabled } from '@educore/features'
import { ActionDenied, MfaRequired, requireActionAccess, type Access } from '@/lib/dal'
import { kickOutbox } from '@/lib/outbox'
import type { KeepState } from '@/lib/use-keep-form'

const ACCESS = { permission: 'enrollment.manage', feature: 'catalog.courses' } as const
const PEOPLE = { permission: 'member.manage' } as const

function message(e: unknown): string {
  if (e instanceof MfaRequired) return 'This needs the two-step check first. Open My account, enter your code, then try again.'
  if (e instanceof ActionDenied) return 'You do not have permission to do that.'
  return 'Something went wrong. Try again.'
}

const dbError = (m: string) =>
  m.includes('mfa_required') ? message(new MfaRequired())
  : m.includes('not_allowed') ? message(new ActionDenied())
  : m.includes('expiry_in_past') ? 'The access end date is in the past. Choose a later date.'
  : m.includes('course_not_found') ? 'That course was not found.'
  : m.includes('too_many_entries') ? 'Add at most 500 emails at a time.'
  : 'Could not save. Try again.'

const actor = (a: Access): Actor => ({ tenantId: a.bundle.tenant.id, planeId: a.bundle.tenant.planeId, memberId: a.memberId, userId: a.userId })
/** The end of the chosen day, India time, so "until 31 Jul" includes the 31st. */
const endOfDay = (day: string) => `${day}T23:59:59+05:30`

function refresh() {
  revalidatePath('/admin/students', 'layout')
}

export interface AddResult {
  error?: string
  /** What happened to each address. Never silent: staff see every group. */
  done?: {
    given: string[]; invited: string[]; mailed: boolean; alreadyHad: string[]; alreadyInvited: string[]
    suspended: string[]; failed: string[]; invalid: string[]; repeats: string[]
  }
}

const chunks = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

/**
 * One form for both cases. Someone who has signed up gets the course at once; anyone else is put on the invite list and
 * emailed a link, and the course opens when they sign up with that address.
 */
export async function addStudents(_prev: AddResult, form: FormData): Promise<AddResult> {
  const ids = z.object({ course: z.uuid(), batch: z.uuid().nullable(), until: z.iso.date().nullable() }).safeParse({
    course: form.get('course_id'), batch: form.get('batch_id') || null, until: form.get('until') || null,
  })
  if (!ids.success) return { error: 'Choose a course. If you set an end date, use a real date.' }
  const { course, batch, until } = ids.data
  const parsed = parseLearnerList(String(form.get('emails') ?? ''))
  if (parsed.tooMany) return { error: 'Add at most 500 emails at a time.' }
  if (!parsed.valid.length) return { error: parsed.invalid.length ? 'None of these look like email addresses.' : 'Type or paste at least one email.' }
  const expires = until ? endOfDay(until) : null
  if (expires && new Date(expires).getTime() <= Date.now()) return { error: 'The access end date is in the past. Choose a later date.' }

  try {
    const a = await requireActionAccess(ACCESS)
    const emails = parsed.valid.map((e) => e.email)

    const members = new Map<string, { id: string; status: string }>()
    for (const part of chunks(emails, 100)) {
      const { data, error } = await a.db.from('tenant_members').select('id, email, status').in('email', part).neq('status', 'erased')
      if (error) return { error: 'Could not read your students. Try again.' }
      for (const m of data) members.set(String(m.email).toLowerCase(), m)
    }
    const had = new Set<string>()
    for (const part of chunks([...members.values()].map((m) => m.id), 100)) {
      const { data, error } = await a.db.from('enrollments').select('member_id').eq('course_id', course).in('member_id', part).in('status', ['active', 'paused', 'completed'])
      if (error) return { error: 'Could not read who has access. Try again.' }
      for (const e of data) had.add(e.member_id)
    }

    const done: NonNullable<AddResult['done']> = { given: [], invited: [], mailed: true, alreadyHad: [], alreadyInvited: [], suspended: [], failed: [], invalid: [...parsed.invalid], repeats: parsed.repeats }
    const toGive: { email: string; id: string }[] = []
    const toInvite: typeof parsed.valid = []
    for (const e of parsed.valid) {
      const m = members.get(e.email)
      if (!m) toInvite.push(e)
      else if (m.status === 'suspended') done.suspended.push(e.email)
      else if (m.status !== 'active') toInvite.push(e)
      else if (had.has(m.id)) done.alreadyHad.push(e.email)
      else toGive.push({ email: e.email, id: m.id })
    }

    const enrolled: string[] = []
    let refused = ''
    for (const part of chunks(toGive, 8)) {
      await Promise.all(part.map(async (p) => {
        const { data, error } = await a.db.rpc('grant_enrollment', { p_member_id: p.id, p_course_id: course, ...(expires ? { p_expires_at: expires } : {}) })
        if (error) { done.failed.push(p.email); refused = error.message } else { done.given.push(p.email); enrolled.push(data) }
      }))
    }
    if (refused && !done.given.length && !toInvite.length) return { error: dbError(refused) }
    if (batch && enrolled.length && isEnabled(a.bundle.features, 'cohort.batches')) {
      const { error } = await a.db.rpc('set_student_batch', { p_course: course, p_batch: batch, p_enrollments: enrolled, p_list: [] })
      if (error) console.error('set batch after giving access:', error.message)
    }

    if (toInvite.length) {
      const { data, error } = await a.db.rpc('add_to_learner_list', {
        p_tenant_id: a.bundle.tenant.id, p_course_id: course, p_batch_id: batch, p_expires: expires,
        p_entries: toInvite.map((e) => ({ email: e.email, name: e.name ?? '' })),
      })
      if (error) {
        if (!done.given.length) return { error: dbError(error.message) }
        done.failed.push(...toInvite.map((e) => e.email))
      } else {
        const r = data as { added: string[]; existing: string[]; has_access: string[]; invalid: string[] }
        done.invited = r.added
        done.alreadyInvited = r.existing
        done.alreadyHad.push(...r.has_access)
        done.invalid.push(...r.invalid)
        // They are on the list either way, so a failed email is reported, not thrown.
        try {
          await queueListInvites({ tenantId: a.bundle.tenant.id, courseId: course, emails: r.added })
        } catch (e) {
          done.mailed = false
          console.error('learner list invites:', e instanceof Error ? e.message : e)
        }
      }
    }
    kickOutbox()
    refresh()
    return { done }
  } catch (e) {
    return { error: message(e) }
  }
}

/** From a student's own page: open one more course for them. */
export async function giveCourse(memberId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({ member: z.uuid(), course: z.uuid() }).safeParse({ member: memberId, course: form.get('course_id') })
  if (!parsed.success) return { error: 'Choose a course.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const { error } = await a.db.rpc('grant_enrollment', { p_member_id: parsed.data.member, p_course_id: parsed.data.course })
    if (error) return { error: error.message.includes('member_not_found') ? 'Their account is suspended. Reactivate it first.' : dbError(error.message) }
    kickOutbox()
    refresh()
    return { saved: true, message: 'Done. The course is open for them now.' }
  } catch (e) {
    return { error: message(e) }
  }
}

export async function removeCourse(enrollmentId: string, _form: FormData): Promise<void> {
  const a = await requireActionAccess(ACCESS)
  const { error } = await a.db.rpc('revoke_enrollment', { p_enrollment_id: z.uuid().parse(enrollmentId) })
  if (error) throw new Error('Could not remove access')
  refresh()
}

export async function changeEnd(enrollmentId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({ id: z.uuid(), until: z.iso.date().nullable() }).safeParse({ id: enrollmentId, until: form.get('until') || null })
  if (!parsed.success) return { error: 'Use a real date, or leave it empty.' }
  const expires = parsed.data.until ? endOfDay(parsed.data.until) : null
  if (expires && new Date(expires).getTime() <= Date.now()) return { error: 'That date is in the past. To close the course now, use Remove access.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const r = await setAccessEnd(actor(a), parsed.data.id, expires)
    if (r !== 'ok') return { error: r === 'not_found' ? 'They no longer have this course.' : 'Could not save. Try again.' }
    refresh()
    return { saved: true, message: expires ? 'Saved. The course closes after that day.' : 'Saved. The course stays open with no end date.' }
  } catch (e) {
    return { error: message(e) }
  }
}

export async function changeBatch(courseId: string, enrollmentId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({ course: z.uuid(), enrollment: z.uuid(), batch: z.uuid().nullable() }).safeParse({ course: courseId, enrollment: enrollmentId, batch: form.get('batch_id') || null })
  if (!parsed.success) return { error: 'Choose a batch.' }
  try {
    const a = await requireActionAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' })
    const { error } = await a.db.rpc('set_student_batch', { p_course: parsed.data.course, p_batch: parsed.data.batch, p_enrollments: [parsed.data.enrollment], p_list: [] })
    if (error) return { error: dbError(error.message) }
    refresh()
    return { saved: true, message: 'Saved.' }
  } catch (e) {
    return { error: message(e) }
  }
}

const MEMBER_PROBLEM = { not_found: 'That student was not found.', staff: 'This person is on your team. Change them under Team.', self: 'You cannot do this to your own account.', failed: 'Could not save. Try again.' } as const

export async function saveStudent(memberId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  if (!z.uuid().safeParse(memberId).success) return { error: MEMBER_PROBLEM.not_found }
  const name = z.string().trim().min(2).max(80).safeParse(form.get('name'))
  if (!name.success) return { error: 'Give a name of 2 to 80 characters.' }
  const typed = String(form.get('phone') ?? '').trim()
  const phone = typed ? normaliseWhatsapp(typed) : null
  if (typed && !phone) return { error: 'Enter a 10-digit mobile number, or start with + and the country code.' }
  try {
    const a = await requireActionAccess(PEOPLE)
    const r = await updateStudent(actor(a), memberId, { name: name.data, phone })
    if (r !== 'ok') return { error: MEMBER_PROBLEM[r] }
    refresh()
    return { saved: true, message: 'Saved.' }
  } catch (e) {
    return { error: message(e) }
  }
}

export async function setStudentSuspended(memberId: string, suspended: boolean, _form: FormData): Promise<void> {
  const a = await requireActionAccess(PEOPLE)
  const r = await setSuspended(actor(a), z.uuid().parse(memberId), suspended)
  if (r !== 'ok') throw new Error(MEMBER_PROBLEM[r])
  refresh()
}
