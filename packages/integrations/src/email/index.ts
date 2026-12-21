import { microsoft365 } from './microsoft365'
import type { EmailSender } from './port'
import { resend } from './resend'
import { smtpDev } from './smtp-dev'

export * from './microsoft365'
export * from './port'
export * from './resend'
export * from './smtp-dev'

/**
 * All three AZURE_* set: Microsoft 365. Otherwise RESEND_API_KEY set: Resend. Otherwise, outside production: the local mail sink (SMTP_DEV_HOST / SMTP_DEV_PORT,
 * default 127.0.0.1:54325). Otherwise null: the caller records "email is not configured" instead of failing silently.
 */
export function emailSenderFromEnv(env: Record<string, string | undefined> = process.env): EmailSender | null {
  const { AZURE_TENANT_ID: tenantId, AZURE_CLIENT_ID: clientId, AZURE_CLIENT_SECRET: clientSecret } = env
  if (tenantId && clientId && clientSecret) {
    return microsoft365({ tenantId, clientId, clientSecret, host: env.SMTP_HOST || undefined, port: Number(env.SMTP_PORT) || undefined })
  }
  if (env.RESEND_API_KEY) return resend(env.RESEND_API_KEY)
  if (env.NODE_ENV !== 'production') return smtpDev(env.SMTP_DEV_HOST || '127.0.0.1', Number(env.SMTP_DEV_PORT) || 54325)
  return null
}

/**
 * Every configured sender, best first: Microsoft 365, then Resend, then (outside production) the local sink. A mail that the first
 * refuses can then still go out through the next, so one provider having a bad minute does not lose a sign-in code.
 */
export function emailSendersFromEnv(env: Record<string, string | undefined> = process.env): EmailSender[] {
  const list: EmailSender[] = []
  const { AZURE_TENANT_ID: tenantId, AZURE_CLIENT_ID: clientId, AZURE_CLIENT_SECRET: clientSecret } = env
  if (tenantId && clientId && clientSecret) {
    list.push(microsoft365({ tenantId, clientId, clientSecret, host: env.SMTP_HOST || undefined, port: Number(env.SMTP_PORT) || undefined }))
  }
  if (env.RESEND_API_KEY) list.push(resend(env.RESEND_API_KEY))
  if (!list.length && env.NODE_ENV !== 'production') list.push(smtpDev(env.SMTP_DEV_HOST || '127.0.0.1', Number(env.SMTP_DEV_PORT) || 54325))
  return list
}
