'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { ActionDenied, requireActionAccess } from '@/lib/dal'
import type { KeepState } from '@/lib/use-keep-form'

const SCHEDULE = { permission: 'live.manage', feature: 'live.classes' } as const
const MARK = { permission: 'attendance.mark', feature: 'live.attendance' } as const

/** Where the link goes decides the word the learner sees. */
function providerOf(url: URL) {
  const h = url.hostname
  if (/(^|\.)teams\.(microsoft|live)\.com$/.test(h)) return 'ms_teams'
  if (/(^|\.)zoom\.(us|com)$/.test(h)) return 'zoom'
  if (h === 'meet.google.com') return 'google_meet'
  return 'custom'
}

const fields = z.object({
  title: z.string().trim().min(2).max(160),
  course: z.uuid(),
  batch: z.union([z.uuid(), z.literal('')]),
  date: z.iso.date(),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  minutes: z.coerce.number().int().min(15).max(600),
  link: z.url({ protocol: /^https$/ }).max(2000),
  weeks: z.coerce.number().int().min(1).max(30),
})

/** The class as the form describes it, or what is wrong with it. */
function read(form: FormData) {
  const parsed = fields.safeParse({
    title: form.get('title'), course: form.get('course_id'), batch: form.get('batch_id') ?? '',
    date: form.get('date'), time: form.get('time'), minutes: form.get('minutes'), link: String(form.get('link') ?? '').trim(), weeks: form.get('weeks') || 1,
  })
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0]
    return { error: field === 'link' ? 'Paste the full meeting link. It starts with https://' : field === 'minutes' ? 'Give a length between 15 and 600 minutes.' : field === 'weeks' ? 'Repeat for 1 to 30 weeks.' : 'Fill in the name, date and time.' }
  }
  // Staff type India time.
  const start = new Date(`${parsed.data.date}T${parsed.data.time}:00+05:30`)
  return Number.isNaN(start.getTime()) ? { error: 'Check the date and time.' } : { v: parsed.data, start }
}

const row = (v: z.infer<typeof fields>, start: Date) => ({
  course_id: v.course, batch_id: v.batch || null, title: v.title, starts_at: start.toISOString(),
  ends_at: new Date(start.getTime() + v.minutes * 60_000).toISOString(), provider: providerOf(new URL(v.link)), join_url: v.link,
})

const why = (e: unknown) => (e instanceof ActionDenied ? 'You do not have permission to change classes.' : 'Something went wrong. Try again.')

export async function addClass(_s: KeepState, form: FormData): Promise<KeepState> {
  const r = read(form)
  if (!r.v) return { error: r.error }
  const { v, start } = r
  try {
    const a = await requireActionAccess(SCHEDULE)
    const { data: course } = await a.db.from('courses').select('id').eq('id', v.course).is('deleted_at', null).maybeSingle()
    if (!course) return { error: 'That course was not found.' }
    const series = v.weeks > 1 ? crypto.randomUUID() : null
    const { error } = await a.db.from('live_sessions').insert(Array.from({ length: v.weeks }, (_, i) => ({
      tenant_id: a.bundle.tenant.id, host_member_id: a.memberId, series_id: series, ...row(v, new Date(start.getTime() + i * 7 * 86_400_000)),
    })))
    if (error) return { error: 'Could not add the class. Try again.' }
    revalidatePath('/admin', 'layout')
    return { saved: true, message: `${v.weeks > 1 ? `${v.weeks} weekly classes of “${v.title}” are` : `“${v.title}” is`} on the students’ Live classes page. The Join button opens 10 minutes before the start.` }
  } catch (e) {
    return { error: why(e) }
  }
}

export async function updateClass(sessionId: string, _s: KeepState, form: FormData): Promise<KeepState> {
  const r = read(form)
  if (!r.v) return { error: r.error }
  try {
    const a = await requireActionAccess(SCHEDULE)
    const { data, error } = await a.db.from('live_sessions').update(row(r.v, r.start)).eq('id', z.uuid().parse(sessionId)).neq('status', 'cancelled').select('id')
    if (error || !data.length) return { error: 'Could not save. Try again.' }
    revalidatePath('/admin', 'layout')
    return { saved: true, message: 'Saved. Students see the new details.' }
  } catch (e) {
    return { error: why(e) }
  }
}

export async function cancelClass(sessionId: string, form: FormData): Promise<void> {
  const a = await requireActionAccess(SCHEDULE)
  const id = z.uuid().parse(sessionId)
  let ids = [id]
  // "And the later weeks": every class of the same series from this one on.
  if (form.get('later') === 'on') {
    const { data: one } = await a.db.from('live_sessions').select('series_id, starts_at').eq('id', id).maybeSingle()
    if (one?.series_id) {
      const { data } = await a.db.from('live_sessions').select('id').eq('series_id', one.series_id).gte('starts_at', one.starts_at)
      ids = data?.map((x) => x.id) ?? ids
    }
  }
  const { error } = await a.db.from('live_sessions').update({ status: 'cancelled' }).in('id', ids)
  if (error) throw new Error('Could not cancel the class')
  revalidatePath('/admin', 'layout')
}

/** For someone who came another way (a shared screen, a phone call). */
export async function markPresent(sessionId: string, memberId: string, _form: FormData): Promise<void> {
  const a = await requireActionAccess(MARK)
  const { error } = await a.db.from('attendance_records').upsert({
    tenant_id: a.bundle.tenant.id, live_session_id: z.uuid().parse(sessionId), member_id: z.uuid().parse(memberId),
    status: 'present', source: 'manual', marked_by: a.memberId,
  }, { onConflict: 'live_session_id,member_id' })
  if (error) throw new Error('Could not mark them present')
  revalidatePath('/admin', 'layout')
}
