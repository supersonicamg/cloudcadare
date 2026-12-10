import nodemailer from 'nodemailer'
import { assertHeaderSafe, type EmailSender } from './port'

// Microsoft 365 over SMTP with OAuth: an Azure app registration signs in with its client secret, then sends as one
// mailbox with that token (XOAUTH2, no mailbox password). The app needs the Office 365 Exchange Online
// *application* permission SMTP.SendAsApp.

export interface Microsoft365Config {
  tenantId: string
  clientId: string
  clientSecret: string
  /** Default smtp.office365.com:587 (STARTTLS). */
  host?: string
  port?: number
}

const TIMEOUT_MS = 10_000

function address(v: string) {
  const m = /<([^>]+)>/.exec(v)
  return (m ? m[1]! : v).trim()
}

export function microsoft365(
  config: Microsoft365Config,
  deps: { fetch?: typeof fetch; createTransport?: typeof nodemailer.createTransport } = {},
): EmailSender {
  const fetchImpl = deps.fetch ?? fetch
  const createTransport = deps.createTransport ?? nodemailer.createTransport
  let cached: { token: string; expiresAt: number } | null = null

  async function accessToken() {
    if (cached && Date.now() < cached.expiresAt) return cached.token
    const res = await fetchImpl(`https://login.microsoftonline.com/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: config.clientId,
        client_secret: config.clientSecret,
        scope: 'https://outlook.office365.com/.default',
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string }
    if (!res.ok || !body.access_token) throw new Error(`Microsoft 365 sign-in failed (${res.status}${body.error ? ` ${body.error}` : ''})`)
    // Renew a minute early so a token never expires between this check and the send.
    cached = { token: body.access_token, expiresAt: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000 }
    return cached.token
  }

  return {
    name: 'microsoft365',
    async send(m) {
      assertHeaderSafe(m.from, m.to, m.subject, m.replyTo)
      const port = config.port ?? 587
      const transport = createTransport({
        host: config.host ?? 'smtp.office365.com',
        port,
        secure: port === 465,
        requireTLS: true, // never send the token over a plain connection
        auth: { type: 'OAuth2', user: address(m.from), accessToken: await accessToken() },
        connectionTimeout: TIMEOUT_MS,
        greetingTimeout: TIMEOUT_MS,
        socketTimeout: TIMEOUT_MS,
      })
      try {
        const sent = await transport.sendMail({ from: m.from, to: m.to, subject: m.subject, text: m.text, html: m.html, replyTo: m.replyTo })
        return { id: sent.messageId ?? null }
      } catch (e) {
        // The server's reply line says why (SMTP AUTH off, send-as denied, ...). It does not contain the token.
        const { response, code } = e as { response?: string; code?: string }
        throw new Error(`Microsoft 365 send failed (${(response ?? code ?? 'unknown error').slice(0, 200)})`)
      } finally {
        transport.close()
      }
    },
  }
}
