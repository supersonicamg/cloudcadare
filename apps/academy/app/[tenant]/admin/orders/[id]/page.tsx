import { Card, Chip, PageHeader, type ChipTone } from '../../_components/ui'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { can, holds, requireAccess } from '@/lib/dal'
import { money } from '@/lib/money'
import { RefundForm } from '../refund-form'

export const metadata = { title: 'Order' }

const STATUS: Record<string, string> = { pending: 'Pending', awaiting_payment: 'Awaiting payment', paid: 'Paid', partially_paid: 'Partly paid', failed: 'Failed', cancelled: 'Cancelled', refunded: 'Refunded', partially_refunded: 'Partly refunded' }
const TONE: Record<string, ChipTone> = { paid: 'ok', awaiting_payment: 'warn', pending: 'warn', partially_paid: 'warn', failed: 'warn', cancelled: 'quiet', refunded: 'on', partially_refunded: 'on' }
const when = (d: string | null) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')

export default async function OrderDetail({ params }: PageProps<'/[tenant]/admin/orders/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const a = await requireAccess({ permission: 'order.view', feature: 'commerce.checkout' }, `/admin/orders/${id}`)

  const { data: o } = await a.db.from('orders')
    .select('id, order_no, status, total_minor, subtotal_minor, discount_minor, tax_minor, currency, placed_at, paid_at, coupon_id, tenant_members(display_name, email), order_items(title_snapshot, total_minor)')
    .eq('id', id).maybeSingle()
  if (!o) notFound()
  const [pays, refunds, docs] = await Promise.all([
    a.db.from('payments').select('id, gateway, gateway_payment_id, amount_minor, status, method, paid_at, failure_reason').eq('order_id', id).order('created_at'),
    a.db.from('refunds').select('id, payment_id, amount_minor, status, reason, processed_at, created_at').in('payment_id', (await a.db.from('payments').select('id').eq('order_id', id)).data?.map((p) => p.id) ?? []).order('created_at'),
    a.db.from('invoices').select('id, kind, invoice_no, issued_at').eq('order_id', id).order('issued_at'),
  ])
  const m = Array.isArray(o.tenant_members) ? o.tenant_members[0] : o.tenant_members
  const captured = pays.data?.find((p) => p.status === 'captured' || p.status === 'partially_refunded')
  const taken = (refunds.data ?? []).filter((r) => r.status === 'pending' || r.status === 'processed').reduce((n, r) => n + r.amount_minor, 0)
  const left = captured ? captured.amount_minor - taken : 0
  const refundable = (o.status === 'paid' || o.status === 'partially_refunded') && left > 0

  return (
    <>
      <PageHeader title={`Order ${o.order_no}`} crumbs={[{ label: 'Orders', href: '/admin/orders' }, { label: o.order_no }]}
        lead={<span className="page-sub"><Chip tone={TONE[o.status] ?? 'quiet'} dot>{STATUS[o.status] ?? o.status}</Chip><span>{m?.display_name} · {m?.email} · placed {when(o.placed_at)}</span></span>} />

      <div className="cols c2">
        <div className="stack">
          <Card title="What they bought">
            <dl className="tot">
              {o.order_items.map((i, n) => <div key={n}><dt>{i.title_snapshot}</dt><dd>{money(i.total_minor, o.currency)}</dd></div>)}
              {o.discount_minor > 0 && <div><dt>Discount code</dt><dd>&minus;{money(o.discount_minor, o.currency)}</dd></div>}
              {o.tax_minor > 0 && <div><dt>Includes tax</dt><dd>{money(o.tax_minor, o.currency)}</dd></div>}
              <div><dt>Total</dt><dd data-testid="order-total">{money(o.total_minor, o.currency)}</dd></div>
            </dl>
          </Card>

          {!!refunds.data?.length && (
            <Card title="Refunds">
              <ul className="att">
                {refunds.data.map((r) => (
                  <li key={r.id}>
                    <span><b>{r.reason ?? 'No reason given'}</b><small>{when(r.processed_at ?? r.created_at)}</small></span>
                    <span data-testid="refund-row">{money(r.amount_minor, o.currency)} · {r.status}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {refundable && (
            <Card title="Give a refund">
              {can(a, 'refund.manage') ? (
                <RefundForm orderId={o.id} left={money(left, o.currency)} />
              ) : holds(a, 'refund.manage') ? (
                <p><Link href={`/admin/mfa?next=${encodeURIComponent(`/admin/orders/${o.id}`)}`} className="link">Enter your security code to give a refund</Link></p>
              ) : <p className="small">You do not have permission to give refunds.</p>}
            </Card>
          )}
        </div>

        <div className="stack">
          <Card title="Payment">
            <dl className="kv">
              <div><dt>Status</dt><dd data-testid="order-status">{STATUS[o.status] ?? o.status}</dd></div>
              {o.paid_at && <div><dt>Paid on</dt><dd>{when(o.paid_at)}</dd></div>}
            </dl>
            {!!pays.data?.length && (
              <ul className="att">
                {pays.data.map((p) => (
                  <li key={p.id}>
                    <span><b className="break-all">{p.gateway_payment_id ?? 'Waiting for payment'}</b><small>{p.method ?? ''}{p.failure_reason ? ` · ${p.failure_reason}` : ''}</small></span>
                    <span>{money(p.amount_minor, o.currency)} · {p.status.replace('_', ' ')}</span>
                  </li>
                ))}
              </ul>
            )}
            {!!docs.data?.length && <p className="small" style={{ marginTop: 12 }}>{docs.data.map((d) => `${d.kind.replace('_', ' ')} ${d.invoice_no}`).join(' · ')}</p>}
          </Card>
        </div>
      </div>
    </>
  )
}
