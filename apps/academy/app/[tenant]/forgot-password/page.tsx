import { getShell } from '@/lib/shell'
import { waHref } from '../_components/v11-bars'
import { AuthFrame } from '../login/auth-frame'
import { ForgotForm } from './forgot-form'

export const metadata = { title: 'Reset your password' }

/*
 * Forgot password.
 * 1. One job: get back into the account.
 * 2. One filled button per step: "Email me a code", then "Save new password".
 * 3. Reading order: headline -> one line -> the fields -> the button -> resend and help as quiet text links.
 * It never says whether an address has an account.
 */
export default async function ForgotPasswordPage() {
  const { brand, home } = await getShell()
  return (
    <AuthFrame brand={brand} months={home?.program?.months} helpHref={waHref(brand, 'Hi, I cannot reset my password.')}>
      <ForgotForm />
    </AuthFrame>
  )
}
