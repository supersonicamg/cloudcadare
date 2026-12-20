'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { LIST_MAX, normaliseWhatsapp, parseLearnerList, suggestEmail } from '@educore/core/accounts'
import { setAccessEnd, setInvitePhones, setSuspended, updateStudent, type Actor } from '@educore/core/accounts/privileged'
import { queueListInvites } from '@educore/core/notifications'
import { isEnabled } from '@educore/features'
import { requireActionAccess, type Access } from '@/lib/dal'
import { actionMessage, dbMessage } from '@/lib/admin-errors'
import { kickOutbox } from '@/lib/outbox'
import type { KeepState } from '@/lib/use-keep-form'
import type { ActResult } from '../_components/act'

// Everything staff do to one student or to a pasted list (plan/20 §6). Every action checks the person again; the
// database functions check once more.

const ACCESS = { permission: 'enrollment.manage', feature: 'catalog.courses' } as const
const PEOPLE = { permission: 'member.manage' } as const

const uuid = z.uuid()
const actor = (a: Access): Actor => ({ tenantId: a.bundle.tenant.id, planeId: a.bundle.tenant.planeId, memberId: a.memberId, userId: a.userId })
/** The end of the chosen day, India time, so "until 31 Jul" includes the 31st. */
const endOfDay = (day: string) => `${day}T23:59:59+05:30`
const batched = (a: Access) => isEnabled(a.bundle.features, 'cohort.batches')
const chunks = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

function refresh() {
  revalidatePath('/admin', 'layout')
}

const inSixMonths = () => { const d = new Date(); d.setMonth(d.getMonth() + 6); return d.toISOString() }

async function inviteRow(a: Access, id: string) {
  if (!uuid.safeParse(id).success) return null
  return (await a.db.from('access_whitelist').select('id, email_norm, full_name, course_id, batch_id, status, expires_at').eq('id', id).maybeSingle()).data
}

/** The access end a batch carries, if it has one that is still ahead. */
async function batchEnd(a: Access, batchId: string | null): Promise<string | null> {
  if (!batchId) return null
  const { data } = await a.db.from('batches').select('end_date, settings').eq('id', batchId).maybeSingle()
  const day = (data?.settings as { access_until?: string } | null)?.access_until
  let end: Date | null = day ? new Date(endOfDay(day)) : null
  if (!end && data?.end_date) { end = new Date(endOfDay(data.end_date)); end.setMonth(end.getMonth() + 6) }
  return end && end.getTime() > Date.now() ? end.toISOString() : null
}

async function send(a: Access, courseId: string, emails: string[]): Promise<boolean> {
  try {
    await queueListInvites({ tenantId: a.bundle.tenant.id, courseId, emails })
    kickOutbox()
    return true
  } catch (e) {
    console.error('invites:', e instanceof Error ? e.message : e)
    return false
  }
}

export async function resendInvite(inviteId: string): Promise<ActResult> {
  try {
    const a = await requireActionAccess(ACCESS)
    const row = await inviteRow(a, inviteId)
    if (!row || !['waiting', 'expired'].includes(row.status)) return { error: 'They have already joined, or the invite was removed.' }
    if (row.status === 'expired' || (row.expires_at && Date.parse(row.expires_at) <= Date.now())) {
      const { error } = await a.db.rpc('extend_learner_list_entry', { p_id: row.id, p_expires: (await batchEnd(a, row.batch_id)) ?? inSixMonths() })
      if (error) return { error: dbMessage(error.message) }
    }
    if (!(await send(a, row.course_id, [String(row.email_norm)]))) return { error: 'The email could not be queued. Copy the link and send it yourself.' }
    refresh()
    return { message: 'Sent, with a new link.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** Someone with an account who is still only on the invite list: open the course for them now. */
export async function switchOn(inviteId: string): Promise<ActResult> {
  try {
    const a = await requireActionAccess(ACCESS)
    const row = await inviteRow(a, inviteId)
    if (!row) return { error: 'That invite was not found.' }
    const member = await a.db.from('tenant_members').select('id').eq('email', String(row.email_norm)).neq('status', 'erased').maybeSingle()
    if (!member.data) return { error: 'They have no account yet. Send the invite again.' }
    const expires = row.expires_at && Date.parse(row.expires_at) > Date.now() ? row.expires_at : null
    const granted = await a.db.rpc('grant_enrollment', { p_member_id: member.data.id, p_course_id: row.course_id, ...(expires ? { p_expires_at: expires } : {}) })
    if (granted.error) return { error: dbMessage(granted.error.message) }
    if (row.batch_id && batched(a)) {
      const set = await a.db.rpc('set_student_batch', { p_course: row.course_id, p_batch: row.batch_id, p_enrollments: [granted.data], p_list: [] })
      if (set.error) return { error: `Access is on, but the batch was not set. ${dbMessage(set.error.message)}` }
    }
    await a.db.rpc('remove_from_learner_list', { p_id: row.id })
    kickOutbox()
    refresh()
    return { message: 'Access is on.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function removeInvite(inviteId: string): Promise<ActResult> {
  try {
    const a = await requireActionAccess(ACCESS)
    const { error } = await a.db.rpc('remove_from_learner_list', { p_id: uuid.parse(inviteId) })
    if (error) return { error: dbMessage(error.message) }
    refresh()
    return { message: 'Invite removed.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** The undo of "Remove invite", and the way back for an old one. */
export async function inviteAgain(inviteId: string): Promise<ActResult> {
  try {
    const a = await requireActionAccess(ACCESS)
    const row = await inviteRow(a, inviteId)
    if (!row) return { error: 'That invite was not found.' }
    const { error } = await a.db.rpc('add_to_learner_list', {
      p_tenant_id: a.bundle.tenant.id, p_course_id: row.course_id, p_batch_id: row.batch_id as string,
      p_expires: (await batchEnd(a, row.batch_id)) ?? inSixMonths(), p_entries: [{ email: String(row.email_norm), name: row.full_name ?? '' }],
    })
    if (error) return { error: dbMessage(error.message) }
    await send(a, row.course_id, [String(row.email_norm)])
    refresh()
    return { message: 'Invited again.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function setInviteBatch(courseId: string, inviteId: string, batchId: string): Promise<ActResult> {
  const p = z.object({ course: uuid, invite: uuid, batch: uuid.nullable() }).safeParse({ course: courseId, invite: inviteId, batch: batchId || null })
  if (!p.success) return { error: 'Choose a batch.' }
  try {
    const a = await requireActionAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' })
    const { error } = await a.db.rpc('set_student_batch', { p_course: p.data.course, p_batch: p.data.batch as string, p_enrollments: [], p_list: [p.data.invite] })
    if (error) return { error: dbMessage(error.message) }
    refresh()
    return { message: 'Saved.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function setBatch(courseId: string, enrollmentId: string, batchId: string): Promise<ActResult> {
  const p = z.object({ course: uuid, enrollment: uuid, batch: uuid.nullable() }).safeParse({ course: courseId, enrollment: enrollmentId, batch: batchId || null })
  if (!p.success) return { error: 'Choose a batch.' }
  try {
    const a = await requireActionAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' })
    const { error } = await a.db.rpc('set_student_batch', { p_course: p.data.course, p_batch: p.data.batch as string, p_enrollments: [p.data.enrollment], p_list: [] })
    if (error) return { error: dbMessage(error.message) }
    refresh()
    return { message: 'Saved.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function setUntil(enrollmentId: string, day: string): Promise<ActResult> {
  const p = z.object({ id: uuid, until: z.iso.date().nullable() }).safeParse({ id: enrollmentId, until: day || null })
  if (!p.success) return { error: 'Use a real date, or leave it empty.' }
  const expires = p.data.until ? endOfDay(p.data.until) : null
  if (expires && new Date(expires).getTime() <= Date.now()) return { error: 'That date is in the past. To close the course now, use Remove access.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const r = await setAccessEnd(actor(a), p.data.id, expires)
    if (r !== 'ok') return { error: r === 'not_found' ? 'They no longer have this course.' : 'Could not save. Try again.' }
    refresh()
    return { message: expires ? 'Saved.' : 'Saved. No end date.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function removeAccess(enrollmentId: string): Promise<ActResult> {
  try {
    const a = await requireActionAccess(ACCESS)
    const { error } = await a.db.rpc('revoke_enrollment', { p_enrollment_id: uuid.parse(enrollmentId) })
    if (error) return { error: dbMessage(error.message) }
    refresh()
    return { message: 'Access removed.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** The undo of "Remove access": the same record comes back, with its progress. */
export async function restoreAccess(enrollmentId: string): Promise<ActResult> {
  try {
    const a = await requireActionAccess(ACCESS)
    const id = uuid.parse(enrollmentId)
    const had = await a.db.from('enrollments').select('member_id, course_id, expires_at').eq('id', id).maybeSingle()
    if (!had.data) return { error: 'That access record was not found.' }
    const end = had.data.expires_at && Date.parse(had.data.expires_at) > Date.now() ? had.data.expires_at : null
    let { error } = await a.db.rpc('restore_enrollment', { p_enrollment_id: id, ...(end ? { p_expires_at: end } : {}) })
    // Before migration 41 there is no restore: opening the course again is the nearest thing.
    if (error?.code === 'PGRST202') {
      ;({ error } = await a.db.rpc('grant_enrollment', { p_member_id: had.data.member_id, p_course_id: had.data.course_id, ...(end ? { p_expires_at: end } : {}) }))
    }
    if (error) return { error: dbMessage(error.message) }
    refresh()
    return { message: 'Access is back.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** From a student's panel: open a course for them, in a batch and until a date if chosen. */
export async function giveAccess(memberId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const p = z.object({ member: uuid, course: uuid, batch: uuid.nullable(), until: z.iso.date().nullable() }).safeParse({
    member: memberId, course: form.get('course_id'), batch: form.get('batch_id') || null, until: form.get('until') || null,
  })
  if (!p.success) return { error: 'Choose a course.' }
  const { member, course, batch, until } = p.data
  const expires = until ? endOfDay(until) : null
  if (expires && new Date(expires).getTime() <= Date.now()) return { error: 'That date is in the past.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const end = expires ?? (await batchEnd(a, batch))
    const granted = await a.db.rpc('grant_enrollment', { p_member_id: member, p_course_id: course, ...(end ? { p_expires_at: end } : {}) })
    if (granted.error) return { error: dbMessage(granted.error.message) }
    if (batch && batched(a)) {
      const set = await a.db.rpc('set_student_batch', { p_course: course, p_batch: batch, p_enrollments: [granted.data], p_list: [] })
      if (set.error) return { error: `Access is on, but the batch was not set. ${dbMessage(set.error.message)}` }
    }
    kickOutbox()
    refresh()
    return { saved: true, message: 'Access is on.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

const MEMBER_PROBLEM = { not_found: 'That student was not found.', staff: 'This person is on your team. Change them under Team.', self: 'You cannot do this to your own account.', failed: 'Could not save. Try again.' } as const

export async function saveStudent(memberId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  if (!uuid.safeParse(memberId).success) return { error: MEMBER_PROBLEM.not_found }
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
    return { error: actionMessage(e) }
  }
}

export async function suspend(memberId: string, suspended: boolean): Promise<ActResult> {
  try {
    const a = await requireActionAccess(PEOPLE)
    const r = await setSuspended(actor(a), uuid.parse(memberId), suspended)
    if (r !== 'ok') return { error: MEMBER_PROBLEM[r] }
    refresh()
    return { message: suspended ? 'Suspended.' : 'They can sign in again.' }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** The address on an invite was wrong: invite the right one instead, with the same batch and end date. */
export async function fixInviteEmail(inviteId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const email = z.email().max(254).safeParse(String(form.get('email') ?? '').trim().toLowerCase())
  if (!email.success) return { error: 'Enter a full email address.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const row = await inviteRow(a, inviteId)
    if (!row || !['waiting', 'expired'].includes(row.status)) return { error: 'They have already joined, or the invite was removed.' }
    if (String(row.email_norm) === email.data) return { error: 'That is the same address.' }
    const expires = row.expires_at && Date.parse(row.expires_at) > Date.now() ? row.expires_at : (await batchEnd(a, row.batch_id)) ?? inSixMonths()
    const { data, error } = await a.db.rpc('add_to_learner_list', {
      p_tenant_id: a.bundle.tenant.id, p_course_id: row.course_id, p_batch_id: row.batch_id as string,
      p_expires: expires, p_entries: [{ email: email.data, name: row.full_name ?? '' }],
    })
    if (error) return { error: dbMessage(error.message) }
    // The old invite goes only once the new address is on its way in.
    await a.db.rpc('remove_from_learner_list', { p_id: row.id })
    const has = (data as { has_access?: string[] } | null)?.has_access?.includes(email.data)
    const mailed = has || (await send(a, row.course_id, [email.data]))
    kickOutbox()
    refresh()
    return {
      saved: true,
      message: has ? `${email.data} already has the course. The wrong invite is gone.`
        : mailed ? `Invited ${email.data} instead.` : `${email.data} is invited, but the email could not be queued. Copy their link.`,
    }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

// ----------------------------------------------------------- several at once

/** The ticked students of one batch: those with access, and those only invited. */
export interface Picked { enrollments: string[]; invites: string[] }

const picked = z.object({ enrollments: z.array(uuid).max(500), invites: z.array(uuid).max(500) })
  .refine((v) => v.enrollments.length + v.invites.length > 0, 'Tick someone first.')
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`

/** Does one thing to each, and says how many it could not do. */
async function each(list: string[], one: (id: string) => Promise<boolean>): Promise<number> {
  let failed = 0
  for (const id of list) if (!(await one(id).catch(() => false))) failed++
  return failed
}

export async function moveMany(courseId: string, who: Picked, batchId: string): Promise<ActResult> {
  const p = z.object({ course: uuid, who: picked, batch: uuid }).safeParse({ course: courseId, who, batch: batchId })
  if (!p.success) return { error: 'Tick someone, then choose a batch.' }
  try {
    const a = await requireActionAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' })
    const { data, error } = await a.db.rpc('set_student_batch', { p_course: p.data.course, p_batch: p.data.batch, p_enrollments: p.data.who.enrollments, p_list: p.data.who.invites })
    if (error) return { error: dbMessage(error.message) }
    refresh()
    return { message: `Moved ${people(Number(data ?? 0))}.` }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function extendMany(who: Picked, day: string): Promise<ActResult> {
  const p = z.object({ who: picked, until: z.iso.date() }).safeParse({ who, until: day })
  if (!p.success) return { error: 'Tick someone, then choose a date.' }
  const expires = endOfDay(p.data.until)
  if (new Date(expires).getTime() <= Date.now()) return { error: 'That date is in the past.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const failed = await each(p.data.who.enrollments, async (id) => (await setAccessEnd(actor(a), id, expires)) === 'ok')
      + await each(p.data.who.invites, async (id) => !(await a.db.rpc('extend_learner_list_entry', { p_id: id, p_expires: expires })).error)
    refresh()
    const done = p.data.who.enrollments.length + p.data.who.invites.length - failed
    return failed ? { error: `Saved for ${people(done)}. ${failed} could not be saved.` } : { message: `New end date for ${people(done)}.` }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export async function removeMany(who: Picked): Promise<ActResult> {
  const p = picked.safeParse(who)
  if (!p.success) return { error: 'Tick someone first.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const failed = await each(p.data.enrollments, async (id) => !(await a.db.rpc('revoke_enrollment', { p_enrollment_id: id })).error)
      + await each(p.data.invites, async (id) => !(await a.db.rpc('remove_from_learner_list', { p_id: id })).error)
    refresh()
    const done = p.data.enrollments.length + p.data.invites.length - failed
    return failed ? { error: `Removed ${people(done)}. ${failed} could not be removed.` } : { message: `Removed ${people(done)}.` }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

/** The undo of "Remove" for several. Invited people get a fresh email. */
export async function restoreMany(who: Picked): Promise<ActResult> {
  const p = picked.safeParse(who)
  if (!p.success) return { error: 'Nothing to give back.' }
  let failed = 0
  for (const id of p.data.enrollments) if ((await restoreAccess(id)).error) failed++
  for (const id of p.data.invites) if ((await inviteAgain(id)).error) failed++
  return failed ? { error: `${failed} could not be given back. Open them to see why.` } : { message: 'Given back.' }
}

export async function resendMany(inviteIds: string[]): Promise<ActResult> {
  const p = z.array(uuid).min(1).max(500).safeParse(inviteIds)
  if (!p.success) return { error: 'None of the ticked people are waiting to join.' }
  let failed = 0
  for (const id of p.data) if ((await resendInvite(id)).error) failed++
  return failed ? { error: `${failed} could not be sent. Open them to copy the link.` } : { message: `Sent to ${people(p.data.length)}.` }
}

// ----------------------------------------------------------- adding people

/** Every pasted address in exactly one group, so nothing happens that was not shown first. */
export interface Sorted {
  /** Have an account: access now. */
  now: string[]
  /** No account: get an invite email. */
  invite: string[]
  /** Have the course but no batch: go into the chosen one. */
  place: string[]
  /** In another batch: moved only if asked. */
  move: { email: string; from: string }[]
  already: string[]
  invited: string[]
  suspended: string[]
  typos: { email: string; better: string }[]
  invalid: string[]
  repeats: string[]
}

interface Found extends Sorted {
  names: Map<string, { name?: string; phone?: string }>
  memberOf: Map<string, string>
  enrolmentOf: Map<string, string>
  listOf: Map<string, string>
}

const choice = z.object({ course: uuid, batch: uuid.nullable() })

async function sortList(a: Access, courseId: string, batchId: string | null, raw: string): Promise<Found | { error: string }> {
  const parsed = parseLearnerList(raw.slice(0, 100_000))
  if (parsed.tooMany) return { error: `Add at most ${LIST_MAX} people at a time.` }
  const f: Found = {
    now: [], invite: [], place: [], move: [], already: [], invited: [], suspended: [], typos: [],
    invalid: parsed.invalid, repeats: parsed.repeats, names: new Map(), memberOf: new Map(), enrolmentOf: new Map(), listOf: new Map(),
  }
  const emails = parsed.valid.map((e) => e.email)
  for (const e of parsed.valid) {
    f.names.set(e.email, { name: e.name, phone: e.phone })
    const better = suggestEmail(e.email)
    if (better) f.typos.push({ email: e.email, better })
  }
  if (!emails.length) return f

  const members = new Map<string, { id: string; status: string }>()
  const listed = new Map<string, { id: string; batchId: string | null }>()
  for (const part of chunks(emails, 100)) {
    const [m, w] = await Promise.all([
      a.db.from('tenant_members').select('id, email, status').in('email', part).neq('status', 'erased'),
      a.db.from('access_whitelist').select('id, email_norm, batch_id').eq('course_id', courseId).eq('status', 'waiting').in('email_norm', part),
    ])
    if (m.error || w.error) return { error: 'Could not read your students. Try again.' }
    for (const x of m.data) members.set(String(x.email).toLowerCase(), x)
    for (const x of w.data) listed.set(String(x.email_norm), { id: x.id, batchId: x.batch_id })
  }
  const enrolled = new Map<string, { id: string; batchId: string | null }>()
  for (const part of chunks([...members.values()].map((m) => m.id), 100)) {
    const { data, error } = await a.db.from('enrollments').select('id, member_id, batch_id').eq('course_id', courseId).in('member_id', part).in('status', ['active', 'paused', 'completed'])
    if (error) return { error: 'Could not read who has access. Try again.' }
    for (const e of data) enrolled.set(e.member_id, { id: e.id, batchId: e.batch_id })
  }
  const names = new Map<string, string>()
  if (batchId) {
    const { data } = await a.db.from('batches').select('id, name')
    for (const b of data ?? []) names.set(b.id, b.name)
  }
  const elsewhere = (from: string | null) => Boolean(batchId && from && from !== batchId)

  for (const email of emails) {
    const m = members.get(email)
    if (m?.status === 'suspended') { f.suspended.push(email); continue }
    const e = m ? enrolled.get(m.id) : undefined
    const w = listed.get(email)
    if (m) f.memberOf.set(email, m.id)
    if (e) {
      f.enrolmentOf.set(email, e.id)
      if (elsewhere(e.batchId)) f.move.push({ email, from: names.get(e.batchId!) ?? 'another batch' })
      else if (batchId && !e.batchId) f.place.push(email)
      else f.already.push(email)
    } else if (m && m.status === 'active') {
      f.now.push(email)
    } else if (w) {
      f.listOf.set(email, w.id)
      if (elsewhere(w.batchId)) f.move.push({ email, from: names.get(w.batchId!) ?? 'another batch' })
      else if (batchId && !w.batchId) f.place.push(email)
      else f.invited.push(email)
    } else {
      f.invite.push(email)
    }
  }
  return f
}

/** What would happen, before anything does. */
export async function previewPeople(courseId: string, batchId: string, raw: string): Promise<Sorted | { error: string }> {
  const c = choice.safeParse({ course: courseId, batch: batchId || null })
  if (!c.success) return { error: 'Choose a course.' }
  try {
    const a = await requireActionAccess(ACCESS)
    const f = await sortList(a, c.data.course, c.data.batch, String(raw))
    if ('error' in f) return f
    const { names: _n, memberOf: _m, enrolmentOf: _e, listOf: _l, ...sorted } = f
    return sorted
  } catch (e) {
    return { error: actionMessage(e) }
  }
}

export interface Added { error?: string; done?: { access: number; invited: number; placed: number; moved: number; failed: string[]; mailed: boolean } }

export async function addPeople(_prev: Added, form: FormData): Promise<Added> {
  const c = choice.extend({ until: z.iso.date().nullable() }).safeParse({
    course: form.get('course_id'), batch: form.get('batch_id') || null, until: form.get('until') || null,
  })
  if (!c.success) return { error: 'Choose a course. If you set an end date, use a real date.' }
  const { course, batch, until } = c.data
  const expires = until ? endOfDay(until) : null
  if (expires && new Date(expires).getTime() <= Date.now()) return { error: 'The access end date is in the past. Choose a later date.' }
  const moveToo = form.get('move') === 'on'

  try {
    const a = await requireActionAccess(ACCESS)
    const f = await sortList(a, course, batch, String(form.get('emails') ?? ''))
    if ('error' in f) return f
    if (batch && !batched(a)) return { error: 'Batches are not switched on.' }
    const moving = moveToo ? f.move.map((m) => m.email) : []
    if (!f.now.length && !f.invite.length && !f.place.length && !moving.length) return { error: 'There is nobody new to add in that list.' }

    const done: NonNullable<Added['done']> = { access: 0, invited: 0, placed: 0, moved: 0, failed: [], mailed: true }
    const enrolled: string[] = []
    let refused = ''
    for (const part of chunks(f.now, 8)) {
      await Promise.all(part.map(async (email) => {
        const { data, error } = await a.db.rpc('grant_enrollment', { p_member_id: f.memberOf.get(email)!, p_course_id: course, ...(expires ? { p_expires_at: expires } : {}) })
        if (error) { done.failed.push(email); refused = error.message } else { done.access++; enrolled.push(data) }
      }))
    }
    if (refused && !done.access && !f.invite.length) return { error: dbMessage(refused) }

    if (f.invite.length) {
      const entries = f.invite.map((email) => ({ email, name: f.names.get(email)?.name ?? '' }))
      const { data, error } = await a.db.rpc('add_to_learner_list', {
        p_tenant_id: a.bundle.tenant.id, p_course_id: course, p_batch_id: batch as string, p_expires: expires as string, p_entries: entries,
      })
      if (error) {
        if (!done.access) return { error: dbMessage(error.message) }
        done.failed.push(...f.invite)
      } else {
        const added = (data as { added: string[] }).added
        done.invited = added.length
        const phones = added.flatMap((email) => { const phone = f.names.get(email)?.phone; return phone ? [{ email, phone }] : [] })
        if (phones.length) await setInvitePhones(a.bundle.tenant.id, course, phones)
        done.mailed = await send(a, course, added)
      }
    }

    if (batch) {
      const move = [...f.place, ...moving]
      const enrolments = [...enrolled, ...move.flatMap((e) => f.enrolmentOf.get(e) ?? [])]
      const list = move.flatMap((e) => (f.enrolmentOf.has(e) ? [] : f.listOf.get(e) ?? []))
      if (enrolments.length || list.length) {
        const { error } = await a.db.rpc('set_student_batch', { p_course: course, p_batch: batch, p_enrollments: enrolments, p_list: list })
        if (error) return { error: `Added, but the batch was not set. ${dbMessage(error.message)}` }
        done.placed = f.place.length
        done.moved = moving.length
      }
    }
    kickOutbox()
    refresh()
    return { done }
  } catch (e) {
    return { error: actionMessage(e) }
  }
}
