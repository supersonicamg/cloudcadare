import { requireAccess } from '@/lib/dal'
import { rights, waitingPayments } from './sections'
import { Tabs } from './ui'

/** The pages of Payments: what to check, everything paid, and discount codes. */
export async function PaymentTabs({ current }: { current: '/admin/payments/upi' | '/admin/orders' | '/admin/coupons' }) {
  const a = await requireAccess({ permission: 'member.view' }, current)
  const r = rights(a)
  const waiting = await waitingPayments(a)
  return (
    <Tabs label="Payments" current={current} items={[
      ...(r.checkPayments ? [{ href: '/admin/payments/upi', label: 'To check', badge: waiting || undefined }] : []),
      ...(r.orders ? [{ href: '/admin/orders', label: 'All payments' }] : []),
      ...(r.coupons ? [{ href: '/admin/coupons', label: 'Discount codes' }] : []),
    ]} />
  )
}
