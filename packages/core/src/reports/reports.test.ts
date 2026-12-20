import { describe, expect, it } from 'vitest'
import { dayIn, recentWeeks, stopBuckets, studied, studyStatus, toCsv, weekStart, whatsappLink } from './index'

const now = Date.parse('2026-12-20T06:00:00Z') // Sunday 20 Dec, 11:30 am in India

describe('study status', () => {
  const at = (day: string) => studyStatus(`${day}T12:00:00+05:30`, true, now)
  it('turns slipping at 7 days and inactive at 14', () => {
    expect(at('2026-12-14')).toEqual({ status: 'active', daysAway: 6 })
    expect(at('2026-12-13')).toEqual({ status: 'slipping', daysAway: 7 })
    expect(at('2026-12-07')).toEqual({ status: 'slipping', daysAway: 13 })
    expect(at('2026-12-06')).toEqual({ status: 'inactive', daysAway: 14 })
  })
  it('counts calendar days in India, not 24-hour blocks', () => {
    expect(dayIn('2026-12-19T19:00:00Z')).toBe('2026-12-20')
    expect(studyStatus('2026-12-19T19:00:00Z', true, now).daysAway).toBe(0)
  })
  it('keeps someone who never opened anything as not started', () => {
    expect(studyStatus(null, false, now)).toEqual({ status: 'none', daysAway: null })
    expect(studyStatus(null, true, now).status).toBe('inactive')
  })
})

describe('weeks', () => {
  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-20')).toBe('2026-12-14')
    expect(weekStart('2026-12-14')).toBe('2026-12-14')
  })
  it('does not go back before the first student joined', () => {
    expect(recentWeeks('2026-12-20', 9, '2026-12-02')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14'])
    expect(recentWeeks('2026-12-20', 2, null)).toEqual(['2026-12-07', '2026-12-14'])
  })
})

it('counts a day as studied only when something was done', () => {
  const day = { memberId: 'm', day: '2026-12-20', seconds: 0, lessons: 0, tests: 0 }
  expect(studied(day)).toBe(false)
  expect(studied({ ...day, seconds: 15 })).toBe(true)
})

describe('where viewers stopped', () => {
  it('slices a 52 minute video into ten-minute buckets', () => {
    const b = stopBuckets([30, 700, 1900, 2000, 3100], 52 * 60)!
    expect(b.map((x) => x.label)).toEqual(['0–10', '10–20', '20–30', '30–40', '40–50', '50+'])
    expect(b.map((x) => x.count)).toEqual([1, 1, 0, 2, 0, 1])
  })
  it('says nothing without a length or without anyone stopping', () => {
    expect(stopBuckets([10], null)).toBeNull()
    expect(stopBuckets([], 600)).toBeNull()
  })
})

it('builds a WhatsApp link only from a usable number', () => {
  expect(whatsappLink('98765 43210', 'Hi')).toBe('https://wa.me/919876543210?text=Hi')
  expect(whatsappLink('+91 98765-43210')).toBe('https://wa.me/919876543210')
  expect(whatsappLink('12345')).toBeNull()
  expect(whatsappLink(null)).toBeNull()
})

it('keeps a name from running as a spreadsheet formula', () => {
  expect(toCsv([['Name', 'Done'], ['=HYPERLINK("x")', 3], ['Rao, Anita', null]])).toBe('Name,Done\r\n"\'=HYPERLINK(""x"")",3\r\n"Rao, Anita",')
})
