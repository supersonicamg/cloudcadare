import { requireAccess } from '@/lib/dal'
import { money } from '@/lib/money'
import { dateLong } from '@/lib/format'
import { Card, Chip, Empty, PageHeader, Tabs } from '../_components/ui'
import { paymentPages, waitingPayments } from '../_components/sections'
import { setCouponActive } from './actions'
import { CouponCreateForm } from './form'
import { SubmitButton } from '@educore/ui/submit-button'

export const metadata = { title: 'Discount codes' }

const isPast = (iso: string | null) => (iso ? new Date(iso).getTime() < Date.now() : false)

export default async function Coupons() {
  const a = await requireAccess({ permission: 'coupon.manage', feature: 'commerce.coupons' }, '/admin/coupons')
  const { data } = await a.db.from('coupons')
    .select('id, code, discount_type, discount_value, max_discount_minor, min_order_minor, max_redemptions, redeemed_count, per_member_limit, ends_at, is_active')
    .order('created_at', { ascending: false }).limit(200)

  return (
    <>
      <PageHeader title="Payments" lead="A discount code lowers the price of one order when a student types it at checkout." />
      <Tabs label="Payments" current="/admin/coupons" items={paymentPages(a, await waitingPayments(a))} />

      <div className="cols c2">
        <Card title="Your codes">
          {data?.length ? (
            <ul className="att">
              {data.map((c) => {
                const expired = isPast(c.ends_at)
                const off = c.discount_type === 'percent' ? `${Number(c.discount_value)}% off` : `${money(Math.round(Number(c.discount_value) * 100))} off`
                return (
                  <li key={c.id}>
                    <span style={{ minWidth: 0 }}>
                      <b className="break-all"><span data-testid="coupon-code">{c.code}</span> · {off}</b>
                      <small>
                        Used {c.redeemed_count}{c.max_redemptions ? ` of ${c.max_redemptions}` : ''} · {c.per_member_limit} per student
                        {c.max_discount_minor ? ` · up to ${money(c.max_discount_minor)}` : ''}{c.min_order_minor ? ` · on ${money(c.min_order_minor)} or more` : ''}
                        {c.ends_at ? ` · ${expired ? 'ended' : 'until'} ${dateLong(c.ends_at)}` : ''}
                      </small>
                    </span>
                    <form action={setCouponActive.bind(null, c.id, !c.is_active)} className="acts-row">
                      <Chip tone={c.is_active && !expired ? 'ok' : 'quiet'}>{c.is_active ? (expired ? 'Expired' : 'Working') : 'Off'}</Chip>
                      <SubmitButton className="btn btn-line sm">{c.is_active ? 'Turn off' : 'Turn on'}</SubmitButton>
                    </form>
                  </li>
                )
              })}
            </ul>
          ) : <Empty icon="tag" title="No discount codes yet">Make one with the form. Students type it at checkout.</Empty>}
        </Card>
        <Card title="Make a discount code"><CouponCreateForm /></Card>
      </div>
    </>
  )
}
