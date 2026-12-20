// How the staff screens count students (plan/mockups/admin-v19.html). Pure functions: the pages do the reading.

/** Active: studied in the last 6 days. Slipping: 7 to 13 days away. Inactive: 14 or more. */
export const SLIPPING_DAYS = 7
export const INACTIVE_DAYS = 14

export type StudyStatus = 'active' | 'slipping' | 'inactive' | 'none'

const DAY_MS = 86_400_000

/** The calendar day ("2026-12-06") a moment falls on in the academy's time zone. */
export function dayIn(t: string | number | Date, timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t))
}

const utc = (day: string) => Date.parse(`${day}T00:00:00Z`)
export const addDays = (day: string, n: number): string => new Date(utc(day) + n * DAY_MS).toISOString().slice(0, 10)
/** Whole calendar days from `from` to `to`. */
export const daysBetween = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / DAY_MS)

export function studyStatus(lastActivityAt: string | null, hasStudied: boolean, now: number, timeZone?: string): { status: StudyStatus; daysAway: number | null } {
  if (!lastActivityAt) return { status: hasStudied ? 'inactive' : 'none', daysAway: null }
  const daysAway = Math.max(0, daysBetween(dayIn(lastActivityAt, timeZone), dayIn(now, timeZone)))
  return { status: daysAway >= INACTIVE_DAYS ? 'inactive' : daysAway >= SLIPPING_DAYS ? 'slipping' : 'active', daysAway }
}

/** Monday of the week a day is in. */
export function weekStart(day: string): string {
  const dow = new Date(utc(day)).getUTCDay()
  return addDays(day, -((dow + 6) % 7))
}

/** The Mondays of the last weeks up to this one, oldest first, never going back before `since`. */
export function recentWeeks(today: string, max: number, since: string | null): string[] {
  const last = weekStart(today)
  const first = since ? weekStart(since) : null
  const out: string[] = []
  for (let i = max - 1; i >= 0; i--) {
    const w = addDays(last, -7 * i)
    if (!first || w >= first) out.push(w)
  }
  return out.length ? out : [last]
}

export interface ActivityDay { memberId: string; day: string; seconds: number; lessons: number; tests: number }
/** A day counts as studied when something was watched, finished or submitted (points alone do not count). */
export const studied = (d: ActivityDay) => d.seconds > 0 || d.lessons > 0 || d.tests > 0

export interface StopBucket { label: string; count: number }
/**
 * Where people who did not finish stopped, in equal slices of the video. Returns null when the length is unknown or
 * nobody has stopped part way.
 */
export function stopBuckets(positions: number[], durationSeconds: number | null): StopBucket[] | null {
  if (!durationSeconds || durationSeconds < 60 || !positions.length) return null
  const minutes = Math.ceil(durationSeconds / 60)
  const step = Math.max(1, Math.ceil(minutes / 6 / 5) * 5)
  const size = minutes < 30 ? Math.max(1, Math.ceil(minutes / 6)) : step
  const n = Math.min(6, Math.ceil(minutes / size))
  const out = Array.from({ length: n }, (_, i) => ({ label: i === n - 1 ? `${i * size}+` : `${i * size}–${(i + 1) * size}`, count: 0 }))
  for (const p of positions) out[Math.min(n - 1, Math.max(0, Math.floor(p / 60 / size)))]!.count++
  return out
}

/** A wa.me link with a prefilled line, or null without a usable number. A bare 10-digit number is an Indian mobile. */
export function whatsappLink(phone: string | null | undefined, text?: string): string | null {
  let digits = (phone ?? '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  if (digits.length === 10) digits = `91${digits}`
  if (digits.length < 11 || digits.length > 15) return null
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

/** CSV for a spreadsheet. A cell that would be read as a formula is kept as text (names are typed by students). */
export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    let s = v === null ? '' : String(v)
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

export const percent = (part: number, whole: number): number => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0)
export const average = (list: number[]): number | null => (list.length ? Math.round(list.reduce((s, n) => s + n, 0) / list.length) : null)
