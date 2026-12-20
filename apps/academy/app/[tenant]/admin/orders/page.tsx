import { requireAccess } from '@/lib/dal'
import { money } from '@/lib/money'
import { dateLong } from '@/lib/format'
import { PageHeader } from '../_components/ui'
import { PaymentTabs } from '../_components/payment-tabs'
import { OrderList, type OrderRow } from './list'

export const metadata = { title: 'Orders' }

export default async function Orders() {
  const a = await requireAccess({ permission: 'order.view', feature: 'commerce.checkout' }, '/admin/orders')
  const { data, error } = await a.db.from('orders')
    .select('id, order_no, status, total_minor, currency, placed_at, tenant_members(display_name, email, phone), order_items(title_snapshot)')
    .order('placed_at', { ascending: false }).limit(500)
  if (error) throw new Error('Orders could not be read')
  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

  const rows: OrderRow[] = data.map((o) => {
    const m = one(o.tenant_members)
    return {
      id: o.id, no: o.order_no, status: o.status, name: m?.display_name || m?.email?.toString() || 'Student', email: m?.email?.toString() ?? '',
      phone: m?.phone ?? '', course: o.order_items.map((i) => i.title_snapshot).join(', '), total: money(o.total_minor, o.currency),
      amount: o.total_minor / 100, placed: dateLong(o.placed_at),
    }
  })

  return (
    <>
      <PageHeader title="All payments" lead="Every checkout, newest first. Open one to see the payment or give a refund." />
      <PaymentTabs current="/admin/orders" />
      {rows.length
        ? <OrderList rows={rows} />
        : <div className="pn"><p className="empty-row">No orders yet. They appear here as soon as a student starts to check out.</p></div>}
    </>
  )
}
