import 'server-only'
import { dayIn, addDays, studyStatus, type ActivityDay, type StudyStatus } from '@educore/core/reports'
import { isEnabled } from '@educore/features'
import { can, type Access } from '@/lib/dal'

// What the staff screens know about students (plan/mockups/admin-v19.html). Read with the USER-SCOPED client, so
// row-level security decides what each role sees. Nothing here is stored: it is counted when the page is opened.

/** Which parts of the student screens this person may see. */
export function studentRights(a: Access) {
  const courses = isEnabled(a.bundle.features, 'catalog.courses')
  return {
    progress: courses && can(a, 'progress.view'),
    attendance: courses && can(a, 'attendance.view'),
    mark: courses && can(a, 'attendance.mark'),
    schedule: courses && can(a, 'live.manage'),
    results: courses && can(a, 'result.view'),
  }
}

interface Read<T> { data: T[] | null; error: { message: string } | null }
/** Every row, a thousand at a time (the API returns no more than that in one go). */
export async function readAll<T>(read: (from: number, to: number) => PromiseLike<Read<T>>): Promise<T[]> {
  const out: T[] = []
  for (let page = 0; page < 30; page++) {
    const { data, error } = await read(page * 1000, page * 1000 + 999)
    if (error) throw new Error(`read failed: ${error.message}`)
    out.push(...(data ?? []))
    if ((data?.length ?? 0) < 1000) break
  }
  return out
}

const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

export interface Enrolment {
  id: string; memberId: string; courseId: string; batchId: string | null; source: string; status: string
  startedAt: string; expiresAt: string | null; done: number; total: number; seconds: number; lastActivityAt: string | null
  orderItemId: string | null; name: string; email: string; phone: string | null; courseTitle: string
}

/** Everyone with a course open (or finished). One row per student per course. */
export async function loadEnrolments(a: Access, memberId?: string): Promise<Enrolment[]> {
  const rows = await readAll((from, to) => {
    let q = a.db.from('enrollments')
      .select('id, member_id, course_id, batch_id, source, status, started_at, expires_at, lessons_completed, lessons_total, total_time_seconds, last_activity_at, order_item_id, tenant_members(display_name, email, phone), courses(title)')
      .in('status', ['active', 'paused', 'completed']).order('started_at', { ascending: true }).order('id').range(from, to)
    if (memberId) q = q.eq('member_id', memberId)
    return q
  })
  return rows.map((e) => {
    const m = one(e.tenant_members)
    return {
      id: e.id, memberId: e.member_id, courseId: e.course_id, batchId: e.batch_id, source: e.source, status: e.status,
      startedAt: e.started_at, expiresAt: e.expires_at, done: e.lessons_completed, total: e.lessons_total,
      seconds: Number(e.total_time_seconds), lastActivityAt: e.last_activity_at, orderItemId: e.order_item_id,
      name: m?.display_name || m?.email?.toString() || 'Student', email: m?.email?.toString() ?? '', phone: m?.phone ?? null,
      courseTitle: one(e.courses)?.title ?? '',
    }
  })
}

export interface Student {
  memberId: string; name: string; email: string; phone: string | null; joinedAt: string
  done: number; total: number; seconds: number; lastActivityAt: string | null; status: StudyStatus; daysAway: number | null
}

/** One line per person, adding up their courses. */
export function byStudent(rows: Enrolment[], now: number, timeZone: string): Student[] {
  const map = new Map<string, Student>()
  for (const e of rows) {
    const s = map.get(e.memberId)
    if (!s) {
      map.set(e.memberId, { memberId: e.memberId, name: e.name, email: e.email, phone: e.phone, joinedAt: e.startedAt, done: e.done, total: e.total, seconds: e.seconds, lastActivityAt: e.lastActivityAt, status: 'none', daysAway: null })
    } else {
      s.done += e.done; s.total += e.total; s.seconds += e.seconds
      if (e.startedAt < s.joinedAt) s.joinedAt = e.startedAt
      if (e.lastActivityAt && (!s.lastActivityAt || e.lastActivityAt > s.lastActivityAt)) s.lastActivityAt = e.lastActivityAt
    }
  }
  return [...map.values()].map((s) => ({ ...s, ...studyStatus(s.lastActivityAt, s.done > 0 || s.seconds > 0, now, timeZone) }))
}

/** Days with something done, from `since` ("2026-11-02") on. */
export async function loadActivity(a: Access, since: string, memberId?: string): Promise<ActivityDay[]> {
  const rows = await readAll((from, to) => {
    let q = a.db.from('daily_activity').select('member_id, day, active_seconds, lessons_completed, tests_submitted')
      .gte('day', since).order('day').order('member_id').range(from, to)
    if (memberId) q = q.eq('member_id', memberId)
    return q
  })
  return rows.map((r) => ({ memberId: r.member_id, day: r.day, seconds: r.active_seconds, lessons: r.lessons_completed, tests: r.tests_submitted }))
}

/** The last seven days, today included: what "this week" means on these screens. */
export const thisWeekFrom = (now: number, timeZone: string) => addDays(dayIn(now, timeZone), -6)

export interface Session {
  id: string; title: string; startsAt: string; endsAt: string; courseId: string | null; batchId: string | null; held: boolean
}

/** Classes that are not cancelled, newest first. A class counts as held once it has ended. */
export async function loadSessions(a: Access, now: number): Promise<Session[]> {
  const { data, error } = await a.db.from('live_sessions').select('id, title, starts_at, ends_at, course_id, batch_id, status')
    .neq('status', 'cancelled').order('starts_at', { ascending: false }).limit(300)
  if (error) throw new Error(`classes read failed: ${error.message}`)
  return (data ?? []).map((s) => ({
    id: s.id, title: s.title, startsAt: s.starts_at, endsAt: s.ends_at, courseId: s.course_id, batchId: s.batch_id,
    held: s.status === 'completed' || new Date(s.ends_at).getTime() <= now,
  }))
}

/** Who a class was for: students of its course (and batch) who had joined by then. */
export function expectedAt(s: Session, rows: Enrolment[]): Enrolment[] {
  const seen = new Set<string>()
  return rows.filter((e) => {
    if (s.courseId && e.courseId !== s.courseId) return false
    if (s.batchId && e.batchId !== s.batchId) return false
    if (e.startedAt > s.endsAt || seen.has(e.memberId)) return false
    seen.add(e.memberId)
    return true
  })
}

export interface Mark { sessionId: string; memberId: string; status: string; joinedAt: string | null }

export async function loadAttendance(a: Access, sessionIds: string[], memberId?: string): Promise<Mark[]> {
  if (!sessionIds.length) return []
  const rows = await readAll((from, to) => {
    let q = a.db.from('attendance_records').select('live_session_id, member_id, status, joined_at')
      .in('live_session_id', sessionIds).order('live_session_id').order('member_id').range(from, to)
    if (memberId) q = q.eq('member_id', memberId)
    return q
  })
  return rows.map((r) => ({ sessionId: r.live_session_id, memberId: r.member_id, status: r.status, joinedAt: r.joined_at }))
}

export const came = (status: string | undefined) => status === 'present' || status === 'late'

/** Attended and held, per student. */
export function classCounts(sessions: Session[], rows: Enrolment[], marks: Mark[]) {
  const at = new Map(marks.map((m) => [`${m.sessionId}:${m.memberId}`, m.status]))
  const out = new Map<string, { came: number; held: number }>()
  for (const s of sessions) {
    if (!s.held) continue
    for (const e of expectedAt(s, rows)) {
      const c = out.get(e.memberId) ?? { came: 0, held: 0 }
      c.held++
      if (came(at.get(`${s.id}:${e.memberId}`))) c.came++
      out.set(e.memberId, c)
    }
  }
  return out
}

export interface Topic { id: string; title: string; courseId: string; sectionId: string; batchId: string | null; seconds: number | null; type: string }
export interface Section { id: string; courseId: string; title: string; label: string | null }

/** Which topics belong to one batch only. Empty unless the academy uses batches (the column arrives with migration 40). */
export async function batchOfLessons(a: Access, courseIds: string[]): Promise<Map<string, string>> {
  if (!courseIds.length || !isEnabled(a.bundle.features, 'cohort.batches')) return new Map()
  const rows = await readAll((from, to) => a.db.from('lessons').select('id, batch_id').in('course_id', courseIds).not('batch_id', 'is', null).order('id').range(from, to))
  return new Map(rows.map((r) => [r.id, r.batch_id!]))
}

/** Published months and topics of the given courses, in reading order. */
export async function loadOutline(a: Access, courseIds: string[]): Promise<{ sections: Section[]; topics: Topic[] }> {
  if (!courseIds.length) return { sections: [], topics: [] }
  const [secs, lessons, batched] = await Promise.all([
    a.db.from('course_sections').select('id, course_id, title, label').in('course_id', courseIds).eq('is_published', true).is('parent_id', null).is('deleted_at', null).order('position'),
    readAll((from, to) => a.db.from('lessons').select('id, title, course_id, section_id, duration_seconds, type')
      .in('course_id', courseIds).eq('is_published', true).eq('is_mandatory', true).is('deleted_at', null).order('position').order('id').range(from, to)),
    batchOfLessons(a, courseIds),
  ])
  if (secs.error) throw new Error(`months read failed: ${secs.error.message}`)
  const sections = (secs.data ?? []).map((s) => ({ id: s.id, courseId: s.course_id, title: s.title, label: s.label }))
  const shown = new Set(sections.map((s) => s.id))
  return {
    sections,
    topics: lessons.filter((l) => shown.has(l.section_id)).map((l) => ({ id: l.id, title: l.title, courseId: l.course_id, sectionId: l.section_id, batchId: batched.get(l.id) ?? null, seconds: l.duration_seconds, type: l.type })),
  }
}

/** A topic without a batch is for everyone; one with a batch only for that batch. */
export const sees = (e: Pick<Enrolment, 'courseId' | 'batchId'>, t: Pick<Topic, 'courseId' | 'batchId'>) => e.courseId === t.courseId && (!t.batchId || t.batchId === e.batchId)

export interface Watch { lessonId: string; memberId: string; done: boolean; pct: number; position: number; viewedAt: string; doneAt: string | null }

export async function loadProgress(a: Access, by: { courseIds?: string[]; lessonId?: string; memberId?: string }): Promise<Watch[]> {
  if (by.courseIds && !by.courseIds.length) return []
  const rows = await readAll((from, to) => {
    let q = a.db.from('lesson_progress').select('lesson_id, member_id, status, progress_pct, last_position_seconds, last_viewed_at, completed_at')
      .order('lesson_id').order('enrollment_id').range(from, to)
    if (by.courseIds) q = q.in('course_id', by.courseIds)
    if (by.lessonId) q = q.eq('lesson_id', by.lessonId)
    if (by.memberId) q = q.eq('member_id', by.memberId)
    return q
  })
  return rows.map((r) => ({ lessonId: r.lesson_id, memberId: r.member_id, done: r.status === 'completed', pct: Number(r.progress_pct), position: r.last_position_seconds, viewedAt: r.last_viewed_at, doneAt: r.completed_at }))
}

/** Per topic: how many of the students who can see it opened it, and how many finished. */
export function topicCounts(topics: Topic[], rows: Enrolment[], watched: Watch[]) {
  const byLesson = new Map<string, Watch[]>()
  for (const w of watched) { const list = byLesson.get(w.lessonId); if (list) list.push(w); else byLesson.set(w.lessonId, [w]) }
  const out = new Map<string, { of: number; opened: number; finished: number; watched: number | null }>()
  for (const t of topics) {
    const audience = new Set(rows.filter((e) => sees(e, t)).map((e) => e.memberId))
    const seen = (byLesson.get(t.id) ?? []).filter((w) => audience.has(w.memberId))
    out.set(t.id, {
      of: audience.size, opened: seen.length, finished: seen.filter((w) => w.done).length,
      watched: seen.length ? Math.round(seen.reduce((n, w) => n + (w.done ? 100 : w.pct), 0) / seen.length) : null,
    })
  }
  return out
}

/** Under this share of those who opened it, a topic is flagged. A handful of viewers says nothing yet. */
export const weakTopic = (c: { opened: number; finished: number }) => c.opened >= 3 && c.finished / c.opened < 0.6

export interface Attempt { testId: string; title: string; courseId: string | null; memberId: string; pct: number; at: string | null }

/** Each student's best finished attempt at each quiz. */
export async function loadQuizResults(a: Access, memberId?: string): Promise<Attempt[]> {
  const rows = await readAll((from, to) => {
    let q = a.db.from('test_attempts').select('test_id, member_id, percentage, submitted_at, tests(title, course_id)')
      .in('status', ['submitted', 'auto_submitted', 'graded']).not('percentage', 'is', null).order('submitted_at').order('id').range(from, to)
    if (memberId) q = q.eq('member_id', memberId)
    return q
  })
  const best = new Map<string, Attempt>()
  for (const r of rows) {
    const t = one(r.tests)
    const key = `${r.test_id}:${r.member_id}`
    const next = { testId: r.test_id, title: t?.title ?? 'Quiz', courseId: t?.course_id ?? null, memberId: r.member_id, pct: Math.round(Number(r.percentage)), at: r.submitted_at }
    const had = best.get(key)
    if (!had || next.pct > had.pct) best.set(key, next)
  }
  return [...best.values()]
}
