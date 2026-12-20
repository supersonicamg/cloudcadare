import { describe, expect, it } from 'vitest'
import { personStatus, type PersonFacts } from './person'

const now = Date.parse('2027-02-10T06:00:00Z')
const at = (day: string) => `${day}T06:00:00Z`
const base: PersonFacts = { suspended: false, hasAccount: true, payment: null, invite: null, access: [], lastActivityAt: null, joinedAt: at('2027-02-09') }
const open = { expiresAt: at('2027-11-08'), hasBatch: true, courseUsesBatches: true }
const s = (o: Partial<PersonFacts>) => personStatus({ ...base, ...o }, now)

describe('personStatus', () => {
  it('puts a waiting payment before anything but suspension', () => {
    expect(s({ payment: { amount: '₹42,000' }, access: [open] })).toMatchObject({ action: 'check_payment', needs: true })
    expect(s({ suspended: true, payment: { amount: '₹1' } })).toMatchObject({ action: 'unsuspend' })
  })
  it('explains an invite that has not been used', () => {
    const invite = { expired: false, sentDaysAgo: 5, failed: false, expiresAt: null }
    expect(s({ hasAccount: false, invite }).text).toBe('Invited 5 days ago, has not joined')
    expect(s({ hasAccount: false, invite: { ...invite, failed: true } }).action).toBe('copy_link')
    expect(s({ hasAccount: true, invite }).action).toBe('switch_on')
    expect(s({ hasAccount: false, invite: { ...invite, expired: true } }).action).toBe('resend')
  })
  it('ignores a leftover invite once they have access', () => {
    expect(s({ access: [open], invite: { expired: false, sentDaysAgo: 9, failed: false, expiresAt: null }, lastActivityAt: at('2027-02-10') }).text).toBe('Studied today')
  })
  it('says why they see no recordings', () => {
    expect(s({ access: [{ ...open, hasBatch: false }] })).toMatchObject({ action: 'choose_batch', tone: 'bad' })
    expect(s({ access: [{ ...open, hasBatch: false, courseUsesBatches: false }], lastActivityAt: at('2027-02-10') }).action).toBeNull()
  })
  it('handles the end of access', () => {
    expect(s({ access: [{ ...open, expiresAt: at('2027-02-01') }] }).text).toBe('Access ended on 1 Feb')
    expect(s({ access: [{ ...open, expiresAt: at('2027-02-14') }] }).text).toBe('Access ends in 4 days')
    expect(s({ access: [{ ...open, expiresAt: null }], lastActivityAt: at('2027-02-10') }).action).toBeNull()
  })
  it('notices people who go quiet or never start', () => {
    expect(s({ access: [open], lastActivityAt: at('2027-01-29') }).text).toBe('Has not studied for 12 days')
    expect(s({ access: [open], joinedAt: at('2027-01-01') }).text).toBe('Has access, has not started')
    expect(s({ access: [open] }).text).toBe('Has access')
    expect(s({}).action).toBe('give_access')
  })
})
