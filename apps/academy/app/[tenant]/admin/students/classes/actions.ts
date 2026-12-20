'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { ActionDenied, requireActionAccess } from '@/lib/dal'
import type { KeepState } from '@/lib/use-keep-form'

const SCHEDULE = { permission: 'live.manage', feature: 'live.classes' } as const
const MARK = { permission: 'attendance.mark', feature: 'live.attendance' } as const
const PAGE = '/admin/students/classes'

/** Where the link goes decides the word the learner sees. */
function providerOf(url: URL) {
  const h = url.hostname
  if (/(^|\.)teams\.(microsoft|live)\.com$/.test(h)) return 'ms_teams'
  if (/(^|\.)zoom\.(us|com)$/.test(h)) return 'zoom'
  if (h === 'meet.google.com') return 'google_meet'
  return 'custom'
}

export async function addClass(_s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = z.object({
    title: z.string().trim().min(2).max(160),
    course: z.uuid(),
    batch: z.union([z.uuid(), z.literal('')]),
    date: z.iso.date(),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    minutes: z.coerce.number().int().min(15).max(600),
    link: z.url({ protocol: /^https$/ }).max(2000),
  }).safeParse({
    title: form.get('title'), course: form.get('course_id'), batch: form.get('batch_id') ?? '',
    date: form.get('date'), time: form.get('time'), minutes: form.get('minutes'), link: String(form.get('link') ?? '').trim(),
  })
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0]
    return { error: field === 'link' ? 'Paste the full meeting link. It starts with https://' : field === 'minutes' ? 'Give a length between 15 and 600 minutes.' : 'Fill in the name, date and time.' }
  }
  const v = parsed.data
  // Staff type India time.
  const start = new Date(`${v.date}T${v.time}:00+05:30`)
  if (Number.isNaN(start.getTime())) return { error: 'Check the date and time.' }
  try {
    const a = await requireActionAccess(SCHEDULE)
    const { data: course } = await a.db.from('courses').select('id').eq('id', v.course).is('deleted_at', null).maybeSingle()
    if (!course) return { error: 'That course was not found.' }
    const { error } = await a.db.from('live_sessions').insert({
      tenant_id: a.bundle.tenant.id, course_id: v.course, batch_id: v.batch || null, title: v.title,
      starts_at: start.toISOString(), ends_at: new Date(start.getTime() + v.minutes * 60_000).toISOString(),
      provider: providerOf(new URL(v.link)), join_url: v.link, host_member_id: a.memberId,
    })
    if (error) return { error: 'Could not add the class. Try again.' }
    revalidatePath(PAGE)
    return { saved: true, message: `“${v.title}” is on the students’ Live classes page. The Join button opens 10 minutes before it starts.` }
  } catch (e) {
    return { error: e instanceof ActionDenied ? 'You do not have permission to add classes.' : 'Something went wrong. Try again.' }
  }
}

export async function cancelClass(sessionId: string, _form: FormData): Promise<void> {
  const a = await requireActionAccess(SCHEDULE)
  const { error } = await a.db.from('live_sessions').update({ status: 'cancelled' }).eq('id', z.uuid().parse(sessionId))
  if (error) throw new Error('Could not cancel the class')
  revalidatePath(PAGE)
}

/** For someone who came another way (a shared screen, a phone call). */
export async function markPresent(sessionId: string, memberId: string, _form: FormData): Promise<void> {
  const a = await requireActionAccess(MARK)
  const { error } = await a.db.from('attendance_records').upsert({
    tenant_id: a.bundle.tenant.id, live_session_id: z.uuid().parse(sessionId), member_id: z.uuid().parse(memberId),
    status: 'present', source: 'manual', marked_by: a.memberId,
  }, { onConflict: 'live_session_id,member_id' })
  if (error) throw new Error('Could not mark them present')
  revalidatePath(PAGE)
}
