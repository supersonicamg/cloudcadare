import { isEnabled } from '@educore/features'
import { requireAccess } from '@/lib/dal'
import { paymentsOff } from '@/lib/online-payments'
import { PageHeader } from '../_components/ui'
import { SettingsForm } from './form'

export const metadata = { title: 'Sign-up and checkout' }

export default async function Settings() {
  const a = await requireAccess({ permission: 'tenant.settings.manage' }, '/admin/settings')
  const { data, error } = await a.db.from('tenant_settings').select('auth, learning, commerce').eq('tenant_id', a.bundle.tenant.id).maybeSingle()
  if (error) throw new Error('Settings could not be read')
  const auth = (data?.auth ?? {}) as { open_signup?: boolean }
  const learning = (data?.learning ?? {}) as { email_code?: string; replay_months?: number | string }
  return (
    <>
      <PageHeader title="Sign-up and checkout" lead="Who can join, how they prove their email, and how they pay." />
      <SettingsForm openSignup={auth.open_signup !== false} emailCode={learning.email_code !== 'off'} onlinePayments={!paymentsOff(data?.commerce)}
        replayMonths={Number(learning.replay_months) || 6} sells={isEnabled(a.bundle.features, 'commerce.checkout')} />
    </>
  )
}
