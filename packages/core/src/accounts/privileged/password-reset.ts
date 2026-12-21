import 'server-only'
import { getPlane } from '@educore/auth'
import { createPrivilegedDb } from '@educore/auth/privileged'
import { codeEmail, safeDisplayName } from '../../notifications/render'
import { sendCodeMail } from './code-mail'

// "Forgot password" (migration 39). The code is created inside the database by a service-role-only function and
// never reaches the browser: it goes by email, and the person types it back with their new password.

interface Where { email: string; tenantId: string; planeId?: string | null }

/** Mails a code if the address has an account here. Says nothing either way: the caller cannot tell the difference. */
export async function sendPasswordResetCode({ email, tenantId, planeId }: Where): Promise<void> {
  const d = createPrivilegedDb(getPlane(planeId ?? null))
  const { data, error } = await d.rpc('issue_password_reset', { p_tenant_id: tenantId, p_email: email })
  if (error) throw new Error(`issue_password_reset failed: ${error.message}`)
  const r = data as { status: string; code?: string; name?: string }
  if (r.status !== 'issued' || !r.code) return // no such account, or asked too often

  const { data: brand } = await d.from('tenant_branding').select('display_name').eq('tenant_id', tenantId).maybeSingle()
  const name = safeDisplayName(brand?.display_name ?? 'Your academy')
  const address = process.env.EMAIL_FROM_ADDRESS || `noreply@${process.env.BASE_DOMAIN ?? 'localhost'}`
  const mail = codeEmail({ academy: name, name: r.name ?? null, code: r.code, purpose: 'reset' })
  const sent = await sendCodeMail({ d, tenantId, memberId: null, eventKey: 'password.reset', message: { from: `${name} <${address}>`, to: email, ...mail } })
  if (sent) return
  if (process.env.NODE_ENV === 'production') throw new Error('password code could not be sent (see message_deliveries)')
  // Development only: no mail server is reachable, so print the code where the developer can read it.
  console.info(`[dev] password code for ${email}: ${r.code}`)
}

export type ResetResult = 'done' | 'refused' | 'weak_password' | 'same_password' | 'failed'

/**
 * Checks the code and, only if it is right, sets the new password. The code is used up only AFTER the auth service has
 * accepted the password, so a password it refuses (too weak, same as the old one) does not cost a new code.
 */
export async function resetPassword({ email, code, password, tenantId, planeId }: Where & { code: string; password: string }): Promise<ResetResult> {
  const d = createPrivilegedDb(getPlane(planeId ?? null))
  const { data, error } = await d.rpc('check_password_reset', { p_tenant_id: tenantId, p_email: email, p_code: code })
  if (error) throw new Error(`check_password_reset failed: ${error.message}`)
  const r = data as { status: string; user_id?: string; reset_id?: string }
  if (r.status !== 'ok' || !r.user_id || !r.reset_id) return 'refused'
  const { error: update } = await d.auth.admin.updateUserById(r.user_id, { password })
  if (update) {
    console.error('password update failed:', update.code, update.message)
    if (update.code === 'weak_password') return 'weak_password'
    return update.code === 'same_password' ? 'same_password' : 'failed'
  }
  const { error: finish } = await d.rpc('finish_password_reset', { p_reset_id: r.reset_id })
  if (finish) console.error('password changed, but the code could not be closed:', finish.message) // still valid for 10 minutes; not worth failing now
  return 'done'
}
