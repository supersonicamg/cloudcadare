import 'server-only'
import { getPlane } from '@educore/auth'
import { createPrivilegedDb } from '@educore/auth/privileged'
import { emailSenderFromEnv } from '@educore/integrations/email'
import { safeDisplayName } from '../../notifications/render'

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
  const sender = emailSenderFromEnv()
  try {
    if (!sender) throw new Error('email_not_configured')
    await sender.send({
      from: `${name} <${address}>`,
      to: email,
      subject: `${r.code} is your ${name} password code`,
      text: `Hi ${(r.name ?? '').split(' ')[0] || 'there'},\n\nYour code to set a new password is ${r.code}.\n\nIt works for 10 minutes. If you did not ask for this, ignore this email: your password has not changed.`,
    })
  } catch (e) {
    if (process.env.NODE_ENV === 'production') throw e
    // Development only: no mail server is reachable, so print the code where the developer can read it.
    console.info(`[dev] password code for ${email}: ${r.code}`)
  }
}

export type ResetResult = 'done' | 'refused' | 'weak_password' | 'failed'

/** Checks the code and, only if it is right, sets the new password. */
export async function resetPassword({ email, code, password, tenantId, planeId }: Where & { code: string; password: string }): Promise<ResetResult> {
  const d = createPrivilegedDb(getPlane(planeId ?? null))
  const { data, error } = await d.rpc('use_password_reset', { p_tenant_id: tenantId, p_email: email, p_code: code })
  if (error) throw new Error(`use_password_reset failed: ${error.message}`)
  const r = data as { status: string; user_id?: string }
  if (r.status !== 'ok' || !r.user_id) return 'refused'
  const { error: update } = await d.auth.admin.updateUserById(r.user_id, { password })
  if (!update) return 'done'
  console.error('password update failed:', update.message)
  return update.code === 'weak_password' ? 'weak_password' : 'failed'
}
