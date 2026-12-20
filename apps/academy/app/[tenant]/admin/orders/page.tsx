import Link from 'next/link'
import { requireAccess } from '@/lib/dal'
import { money } from '@/lib/money'
import { dateLong } from '@/lib/format'
import { Chip, PageHeader, Tabs, Who, type ChipTone } from '../_components/ui'
import { paymentPages, waitingPayments } from '../_components/sections'

export const metadata = { title: 'Orders' }

const STATUS: Record<string, string> = { pending: 'Pending', awaiting_payment: 'Awaiting payment', paid: 'Paid', partially_paid: 'Partly paid', failed: 'Failed', cancelled: 'Cancelled', refunded: 'Refunded', partially_refunded: 'Partly refunded' }
const TONE: Record<string, ChipTone> = { paid: 'ok', awaiting_payment: 'warn', pending: 'warn', partially_paid: 'warn', failed: 'warn', cancelled: 'quiet', refunded: 'on', partially_refunded: 'on' }

export default async function Orders() {
  const a = await requireAccess({ permission: 'order.view', feature: 'commerce.checkout' }, '/admin/orders')
  const { data } = await a.db.from('orders')
    .select('id, order_no, status, total_minor, currency, placed_at, paid_at, tenant_members(display_name, email), order_items(title_snapshot)')
    .order('placed_at', { ascending: false }).limit(100)
  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

  return (
    <>
      <PageHeader title="Payments" lead="Your latest 100 orders. Open one to see the payment or give a refund." />
      <Tabs label="Payments" current="/admin/orders" items={paymentPages(a, await waitingPayments(a))} />
      <div className="pn">
        {data?.length ? (
          <div className="rows" style={{ '--cols': 'minmax(0,1.4fr) minmax(0,1.4fr) 100px 140px 110px' } as React.CSSProperties}>
            <div className="r h" aria-hidden="true"><span>Student</span><span>Course and order</span><span>Total</span><span>Status</span><span>Placed</span></div>
            {data.map((o) => {
              const m = one(o.tenant_members)
              return (
                <Link key={o.id} href={`/admin/orders/${o.id}`} className="r">
                  <Who name={m?.display_name || m?.email?.toString() || 'Student'} sub={m?.email?.toString()} />
                  <span className="t">{o.order_items.map((i) => i.title_snapshot).join(', ')}<span className="small" style={{ display: 'block' }}>{o.order_no}</span></span>
                  <span className="t">{money(o.total_minor, o.currency)}</span>
                  <span className="t"><Chip tone={TONE[o.status] ?? 'quiet'}>{STATUS[o.status] ?? o.status}</Chip></span>
                  <span className="t">{dateLong(o.placed_at)}</span>
                </Link>
              )
            })}
          </div>
        ) : <p className="empty-row">No orders yet. They appear here as soon as a student starts to check out.</p>}
      </div>
    </>
  )
}
