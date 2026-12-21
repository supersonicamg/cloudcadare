import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { sendCodeMail } = await import('./code-mail')

const message = { from: 'A <a@x.test>', to: 'b@y.test', subject: 's', text: 't' }
const sender = (name: 'microsoft365' | 'resend', fail: number | boolean = false) => {
  let calls = 0
  return { name, send: vi.fn(async () => { calls++; if (fail === true || (typeof fail === 'number' && calls <= fail)) throw new Error(`${name} down`); return { id: `${name}-id` } }) }
}
function fakeDb() {
  const rows: Record<string, unknown>[] = []
  return { rows, d: { from: () => ({ insert: async (r: Record<string, unknown>) => { rows.push(r); return { error: null } } }) } as never }
}
const base = { tenantId: 't1', memberId: 'm1', eventKey: 'email.code' as const, message, retryAfterMs: 0 }

describe('sendCodeMail', () => {
  it('logs one sent row and never the code', async () => {
    const { d, rows } = fakeDb()
    expect(await sendCodeMail({ ...base, d, senders: [sender('microsoft365')] })).toBe(true)
    expect(rows).toEqual([expect.objectContaining({ provider: 'microsoft365', status: 'sent', provider_message_id: 'microsoft365-id', recipient: 'b@y.test', event_key: 'email.code' })])
    expect(JSON.stringify(rows)).not.toContain('"t"')
  })
  it('tries the only provider a second time', async () => {
    const { d, rows } = fakeDb()
    const s = sender('microsoft365', 1)
    expect(await sendCodeMail({ ...base, d, senders: [s] })).toBe(true)
    expect(s.send).toHaveBeenCalledTimes(2)
    expect(rows.map((r) => r.status)).toEqual(['failed', 'sent'])
  })
  it('falls back to the second provider', async () => {
    const { d, rows } = fakeDb()
    const a = sender('microsoft365', true)
    const b = sender('resend')
    expect(await sendCodeMail({ ...base, d, senders: [a, b] })).toBe(true)
    expect(a.send).toHaveBeenCalledTimes(1)
    expect(rows.map((r) => `${r.provider}:${r.status}`)).toEqual(['microsoft365:failed', 'resend:sent'])
  })
  it('returns false and logs every failure when all fail, or when nothing is configured', async () => {
    const f = fakeDb()
    expect(await sendCodeMail({ ...base, d: f.d, senders: [sender('microsoft365', true)] })).toBe(false)
    expect(f.rows.map((r) => r.status)).toEqual(['failed', 'failed'])
    const g = fakeDb()
    expect(await sendCodeMail({ ...base, d: g.d, senders: [] })).toBe(false)
    expect(g.rows).toEqual([expect.objectContaining({ provider: 'none', error: 'email_not_configured' })])
  })
  it('still sends when the log cannot be written', async () => {
    const d = { from: () => ({ insert: async () => { throw new Error('db down') } }) } as never
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await sendCodeMail({ ...base, d, senders: [sender('resend')] })).toBe(true)
  })
})
