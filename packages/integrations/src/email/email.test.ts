import { describe, expect, it, vi } from 'vitest'
import { assertHeaderSafe, emailSenderFromEnv, emailSendersFromEnv, microsoft365, resend, smtpDev } from './index'

describe('email senders', () => {
  it('posts a Resend message with the bearer key and returns its id', async () => {
    const f = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({ authorization: 'Bearer re_key' })
      expect(JSON.parse(String(init?.body))).toMatchObject({ from: 'A <a@x.test>', to: ['b@y.test'], subject: 'Hi', text: 'Body' })
      return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 })
    })
    expect(await resend('re_key', f as unknown as typeof fetch).send({ from: 'A <a@x.test>', to: 'b@y.test', subject: 'Hi', text: 'Body' })).toEqual({ id: 'msg_1' })
  })
  it('throws on a Resend error without echoing the key', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 422 }))
    await expect(resend('re_secret', f as unknown as typeof fetch).send({ from: 'a@x.test', to: 'b@y.test', subject: 's', text: 't' })).rejects.toThrow('Resend failed (422)')
  })
  it('signs in to Microsoft once, then sends over SMTP as the from mailbox', async () => {
    const f = vi.fn(async (u: string | URL | Request, init?: RequestInit) => {
      expect(String(u)).toBe('https://login.microsoftonline.com/tid/oauth2/v2.0/token')
      expect(String(init?.body)).toContain('scope=https%3A%2F%2Foutlook.office365.com%2F.default')
      return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), { status: 200 })
    })
    const sendMail = vi.fn(async () => ({ messageId: '<id@x.test>' }))
    const createTransport = vi.fn(() => ({ sendMail, close: () => {} }))
    const sender = microsoft365({ tenantId: 'tid', clientId: 'cid', clientSecret: 'sec' }, { fetch: f as unknown as typeof fetch, createTransport: createTransport as never })
    const m = { from: 'A <no-reply@x.test>', to: 'b@y.test', subject: 'Hi', text: 'Body' }
    expect(await sender.send(m)).toEqual({ id: '<id@x.test>' })
    await sender.send(m)
    expect(f).toHaveBeenCalledTimes(1)
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      host: 'smtp.office365.com', port: 587, requireTLS: true, auth: { type: 'OAuth2', user: 'no-reply@x.test', accessToken: 'tok' },
    }))
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining(m))
  })
  it('reports a Microsoft sign-in error without echoing the secret', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ error: 'invalid_client' }), { status: 401 }))
    const sender = microsoft365({ tenantId: 'tid', clientId: 'cid', clientSecret: 'sec_value' }, { fetch: f as unknown as typeof fetch })
    await expect(sender.send({ from: 'a@x.test', to: 'b@y.test', subject: 's', text: 't' })).rejects.toThrow(/^Microsoft 365 sign-in failed \(401 invalid_client\)$/)
  })
  it('refuses header injection', () => {
    expect(() => assertHeaderSafe('Subject\r\nBcc: x@y.test')).toThrow()
    expect(() => assertHeaderSafe('Fine subject', undefined)).not.toThrow()
  })
  it('only talks SMTP to loopback', () => {
    expect(() => smtpDev('mail.example.com')).toThrow(/loopback/)
    expect(() => smtpDev('127.0.0.1', 1)).not.toThrow()
  })
  it('picks the sender from the environment', () => {
    expect(emailSenderFromEnv({ AZURE_TENANT_ID: 't', AZURE_CLIENT_ID: 'c', AZURE_CLIENT_SECRET: 's', RESEND_API_KEY: 'k', NODE_ENV: 'production' })?.name).toBe('microsoft365')
    expect(emailSenderFromEnv({ AZURE_TENANT_ID: 't', RESEND_API_KEY: 'k', NODE_ENV: 'production' })?.name).toBe('resend')
    expect(emailSenderFromEnv({ RESEND_API_KEY: 'k', NODE_ENV: 'production' })?.name).toBe('resend')
    expect(emailSenderFromEnv({ NODE_ENV: 'development' })?.name).toBe('smtp-dev')
    expect(emailSenderFromEnv({ NODE_ENV: 'production' })).toBeNull()
  })
})

describe('emailSendersFromEnv', () => {
  it('lists Microsoft 365 first, then Resend', () => {
    const list = emailSendersFromEnv({ AZURE_TENANT_ID: 't', AZURE_CLIENT_ID: 'c', AZURE_CLIENT_SECRET: 's', RESEND_API_KEY: 'k', NODE_ENV: 'production' })
    expect(list.map((s) => s.name)).toEqual(['microsoft365', 'resend'])
  })
  it('is empty in production with nothing configured, and uses the sink in development', () => {
    expect(emailSendersFromEnv({ NODE_ENV: 'production' })).toEqual([])
    expect(emailSendersFromEnv({ NODE_ENV: 'development' }).map((s) => s.name)).toEqual(['smtp-dev'])
  })
})
