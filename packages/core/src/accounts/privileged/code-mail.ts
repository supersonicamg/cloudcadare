import 'server-only'
import type { createPrivilegedDb } from '@educore/auth/privileged'
import { emailSendersFromEnv, type EmailMessage, type EmailSender } from '@educore/integrations/email'

// Sends a mail that carries a code (email confirmation, password reset) as reliably as one server can:
//   - one provider configured: it is tried twice, a moment apart;
//   - Microsoft 365 and Resend both configured: each is tried once, so one provider having a bad minute loses nothing.
// Every attempt is written to `message_deliveries` (status, provider, the provider's reason), never the code itself,
// so staff can see who was mailed and what failed. Logging can never make the send fail.

type Db = ReturnType<typeof createPrivilegedDb>

export interface CodeMailOptions {
  d: Db
  tenantId: string
  memberId: string | null
  /** Stored in `message_deliveries.event_key`. */
  eventKey: 'email.code' | 'password.reset'
  message: EmailMessage
  senders?: EmailSender[]
  /** Pause before trying the only provider again. */
  retryAfterMs?: number
}

/** True when a provider accepted the mail. False: nothing is configured, or every attempt failed (all logged). */
export async function sendCodeMail(o: CodeMailOptions): Promise<boolean> {
  const senders = o.senders ?? emailSendersFromEnv()
  if (!senders.length) {
    await log(o, 'none', { status: 'failed', error: 'email_not_configured' })
    return false
  }
  const plan = senders.length === 1 ? [senders[0]!, senders[0]!] : senders
  for (const [i, sender] of plan.entries()) {
    if (i > 0 && senders.length === 1) await new Promise((r) => setTimeout(r, o.retryAfterMs ?? 800))
    try {
      const sent = await sender.send(o.message)
      await log(o, sender.name, { status: 'sent', provider_message_id: sent.id })
      return true
    } catch (e) {
      await log(o, sender.name, { status: 'failed', error: (e instanceof Error ? e.message : String(e)).slice(0, 300) })
    }
  }
  return false
}

async function log(o: CodeMailOptions, provider: string, result: { status: 'sent' | 'failed'; provider_message_id?: string | null; error?: string }) {
  try {
    await o.d.from('message_deliveries').insert({
      tenant_id: o.tenantId, member_id: o.memberId, channel: 'email', event_key: o.eventKey, recipient: o.message.to, provider, ...result,
    })
  } catch (e) {
    console.error('could not record the mail in message_deliveries:', e instanceof Error ? e.message : e)
  }
}
