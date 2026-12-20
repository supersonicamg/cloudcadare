import { describe, expect, it } from 'vitest'
import { INVITE_DAYS, makeInviteToken, readInviteToken } from './invite-token'

const id = '01a2926e-c0c8-7b1f-b39f-7751b1d29ae3'
const now = Date.parse('2027-01-01T00:00:00Z')

describe('invite token', () => {
  it('reads back the row it names', () => {
    expect(readInviteToken(makeInviteToken(id, 's', now), 's', now + 1000)).toEqual({ listId: id })
  })
  it('has no dot, so the router treats it as a page and not a file', () => {
    expect(makeInviteToken(id, 's', now)).not.toContain('.')
  })
  it('stops after its days', () => {
    expect(readInviteToken(makeInviteToken(id, 's', now), 's', now + (INVITE_DAYS + 1) * 86_400_000)).toEqual({ problem: 'expired' })
  })
  it('refuses another secret, an edited row, an edited date and junk', () => {
    const t = makeInviteToken(id, 's', now)
    const [, until, sig] = t.split('~')
    expect(readInviteToken(t, 'other', now)).toEqual({ problem: 'bad' })
    expect(readInviteToken(`${id.replace('01a2', '01a3')}~${until}~${sig}`, 's', now)).toEqual({ problem: 'bad' })
    expect(readInviteToken(`${id}~zzzzzzzzz~${sig}`, 's', now)).toEqual({ problem: 'bad' })
    for (const junk of ['', 'a~b', 'a~b~c', `${id}~~`]) expect(readInviteToken(junk, 's', now)).toEqual({ problem: 'bad' })
  })
})
