import { headers } from 'next/headers'
import { fakeGatewayEnabled } from '@educore/core/commerce'
import { readUpiSettings } from '@educore/core/commerce/upi'
import { requireAccess } from '@/lib/dal'
import { Card, PageHeader, Tabs } from '../_components/ui'
import { paymentPages, waitingPayments } from '../_components/sections'
import { GatewayForm } from './form'
import { UpiForm } from './upi-form'

export const metadata = { title: 'How students pay' }

/* How students pay: the UPI panel first (it works today), then the Razorpay keys, saved separately. */
export default async function Payments() {
  const a = await requireAccess({ permission: 'price.manage', feature: 'commerce.checkout' }, '/admin/payments')
  const [{ data: acc }, { data: settings }] = await Promise.all([
    a.db.from('payment_gateway_accounts').select('mode, public_key, secret_vault_id, webhook_secret_vault_id').eq('is_active', true).eq('is_default', true).maybeSingle(),
    a.db.from('tenant_settings').select('commerce').eq('tenant_id', a.bundle.tenant.id).maybeSingle(),
  ])
  const upi = readUpiSettings((settings?.commerce as { upi?: unknown } | null)?.upi)
  const host = (await headers()).get('host') ?? ''
  const proto = host.startsWith('localhost') || host.includes('.localhost') ? 'http' : 'https'
  const hook = `${proto}://${host}/api/webhooks/razorpay/${a.bundle.tenant.id}`

  return (
    <>
      <PageHeader title="Payments" lead="Choose how students pay you. UPI works now; cards and net banking need a Razorpay account." />
      <Tabs label="Payments" current="/admin/payments" items={paymentPages(a, await waitingPayments(a))} />

      <div className="cols c2e">
        <Card title="UPI QR" lead="Students scan a code, pay, and you approve it."><UpiForm s={upi} /></Card>

        <Card title="Cards and net banking (Razorpay)" lead="Money goes into your own Razorpay account. Start in test mode and switch to live once a test payment works.">
          <div className="stack">
            {fakeGatewayEnabled() && <p className="msg info">A built-in test gateway is on for this development server, so checkout works without real keys. It is never available in production.</p>}
            <GatewayForm mode={(acc?.mode as 'test' | 'live') ?? 'test'} keyId={acc?.public_key ?? ''} hasSecret={Boolean(acc?.secret_vault_id)} hasWebhookSecret={Boolean(acc?.webhook_secret_vault_id)} />
            <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--rule)', paddingTop: 16 }}>
              <h3 className="h3">Webhook</h3>
              <p className="small">In the Razorpay dashboard add a webhook with this address, choose the <b>payment.captured</b> and <b>order.paid</b> events, and use the same secret as above. Webhooks confirm payments even when a student closes the page too early.</p>
              <p className="note-line break-all" data-testid="webhook-url" style={{ display: 'block' }}>{hook}</p>
            </div>
          </div>
        </Card>
      </div>
    </>
  )
}
