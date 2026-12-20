import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { REJECT_REASON_TEXT } from '@educore/core/commerce/upi'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess, type Access } from '@/lib/dal'
import { loadBatchRefs } from '@/lib/admin-people'
import { dateShort, nowMs, timeShort } from '@/lib/format'
import { money } from '@/lib/money'
import { tenantOrigin } from '@/lib/outbox'
import { Chip, PageHeader, initials } from '../../_components/ui'
import { PaymentTabs } from '../../_components/payment-tabs'
import { Ico } from '../../_components/icons'
import { ReviewForm } from './review-form'

export const metadata = { title: 'Payments to check' }

/*
 * UPI payments to check: turn a payment screenshot into access, safely. Nothing unlocks until staff approve. The queue is
 * on the left, oldest first; the chosen payment is on the right. The automatic checks inform, they never decide. The
 * ticks do: a screenshot can be faked, the money in the account cannot.
 */

const TABS = [['waiting', 'Waiting'], ['action', 'Needs action'], ['verified', 'Verified'], ['all', 'All']] as const
const OVERDUE_MS = 24 * 3600 * 1000
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null
const SELECT = 'id, state, source, file_path, utr, amount_minor, reject_reason, reject_note, whatsapp_seen, money_seen, reviewed_by, reviewed_at, submitted_at, order_id, orders(order_no, total_minor, currency, placed_at, status, order_items(title_snapshot)), tenant_members(display_name, email, phone)'

function waited(ms: number) {
  const min = Math.max(1, Math.floor(ms / 60_000))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return h < 24 ? `${h} h ${min % 60 ? `${min % 60} min` : ''}`.trim() : `${h} h`
}
const when = (iso: string) => `${dateShort(iso)}, ${timeShort(iso)}`

/** The batches of the ordered course, and the one a new payment joins (the database's rule). Null without batches. */
async function batchChoice(a: Access, orderId: string): Promise<{ list: { id: string; name: string }[]; joins: string } | null> {
  if (!isEnabled(a.bundle.features, 'cohort.batches')) return null
  const items = await a.db.from('order_items').select('product_id').eq('order_id', orderId)
  if (!items.data?.length) return null
  const courses = await a.db.from('product_items').select('course_id').in('product_id', items.data.map((i) => i.product_id)).not('course_id', 'is', null).limit(1)
  const course = courses.data?.[0]?.course_id
  if (!course) return null
  const [intake, batches] = await Promise.all([a.db.rpc('intake_batch', { p_course: course }), loadBatchRefs(a)])
  const list = batches.filter((b) => b.courseIds.includes(course) && b.status !== 'completed' && b.status !== 'cancelled')
  // Before migration 41 there is no rule in the database: the batch marked as taking students, else the latest.
  const joins = list.find((b) => b.id === intake.data)?.id ?? list.find((b) => b.takesNew)?.id ?? list[0]?.id
  return joins ? { list: list.map((b) => ({ id: b.id, name: b.name })), joins } : null
}

export default async function UpiQueue(props: PageProps<'/[tenant]/admin/payments/upi'>) {
  const sp = await props.searchParams
  const tab = TABS.find(([k]) => k === sp.status)?.[0] ?? 'waiting'
  const q = (typeof sp.q === 'string' ? sp.q : '').trim().slice(0, 80).toLowerCase()
  const want = typeof sp.p === 'string' ? sp.p : ''

  // Holders of payment.verify may decide (this needs the two-step check, so the page asks for it); people who may only view orders can read.
  const probe = await requireAccess({ permission: 'member.view' }, '/admin/payments/upi')
  if (!isEnabled(probe.bundle.features, 'commerce.checkout')) notFound()
  let a: Access = probe
  if (holds(probe, 'payment.verify')) a = await requireAccess({ permission: 'payment.verify', feature: 'commerce.checkout' }, '/admin/payments/upi')
  else if (!can(probe, 'order.view')) notFound()
  const canVerify = can(a, 'payment.verify')

  const [waiting, recent] = await Promise.all([
    a.db.from('payment_proofs').select(SELECT).eq('state', 'pending_review').order('submitted_at', { ascending: true }).limit(200),
    a.db.from('payment_proofs').select(SELECT).neq('state', 'pending_review').neq('state', 'superseded').order('submitted_at', { ascending: false }).limit(200),
  ])
  type Row = NonNullable<typeof waiting.data>[number]
  const now = nowMs()
  const pendingOrders = new Set((waiting.data ?? []).map((r) => r.order_id))
  const seenOrders = new Set<string>()
  const needsAction = (recent.data ?? []).filter((r) => {
    // The latest decision on each order, and only while the order is still unpaid and nothing new is waiting.
    const latest = !seenOrders.has(r.order_id)
    seenOrders.add(r.order_id)
    const o = one(r.orders)
    return latest && r.state === 'rejected' && !pendingOrders.has(r.order_id) && (o?.status === 'awaiting_payment' || o?.status === 'partially_paid')
  })
  const verified = (recent.data ?? []).filter((r) => r.state === 'approved')
  const all = [...(waiting.data ?? []), ...(recent.data ?? [])].sort((x, y) => y.submitted_at.localeCompare(x.submitted_at))
  const lists = { waiting: waiting.data ?? [], action: needsAction, verified, all }
  const counts = { waiting: lists.waiting.length, action: needsAction.length, verified: verified.length, all: all.length }

  const match = (r: Row) => {
    if (!q) return true
    const m = one(r.tenant_members)
    const o = one(r.orders)
    return [o?.order_no, m?.display_name, m?.email, m?.phone].some((v) => v?.toLowerCase().includes(q))
  }
  const rows = lists[tab].filter(match)
  const selected = rows.find((r) => r.id === want) ?? all.find((r) => r.id === want) ?? rows[0] ?? null

  const href = (over: Record<string, string | null>) => {
    const p = new URLSearchParams()
    const base: Record<string, string | null> = { status: tab === 'waiting' ? null : tab, q: q || null, p: null, ...over }
    for (const [k, v] of Object.entries(base)) if (v) p.set(k, v)
    const s = p.toString()
    return `/admin/payments/upi${s ? `?${s}` : ''}`
  }

  // Everything the panel needs about the chosen payment.
  let panel: ReactNode = null
  if (selected) {
    const m = one(selected.tenant_members)
    const o = one(selected.orders)
    const course = o?.order_items.map((i) => i.title_snapshot).join(', ') || 'the course'
    const [{ data: pays }, reviewer] = await Promise.all([
      a.db.from('payments').select('amount_minor, status').eq('order_id', selected.order_id),
      selected.reviewed_by ? a.db.from('tenant_members').select('display_name').eq('id', selected.reviewed_by).maybeSingle() : Promise.resolve({ data: null }),
    ])
    const paidBefore = (pays ?? []).filter((p) => p.status === 'captured').reduce((s, p) => s + p.amount_minor, 0)
    // While waiting the proof's own payment is not captured yet, so the balance is total minus what was captured before.
    const due = selected.state === 'approved' ? selected.amount_minor : Math.max(0, (o?.total_minor ?? 0) - paidBefore)
    const cur = o?.currency ?? 'INR'
    const first = (m?.display_name ?? '').split(/\s+/)[0] || 'there'
    const base = tenantOrigin(a.bundle.tenant.slug)
    const message =
      selected.state === 'approved' ? `Hi ${first}, payment received. ${course} is unlocked: ${base}/learn`
      : selected.state === 'rejected' ? `Hi ${first}, we could not match your payment for order ${o?.order_no}. ${REJECT_REASON_TEXT[selected.reject_reason ?? ''] ?? ''}${selected.reject_note ? ` ${selected.reject_note}` : ''} What to do next: ${base}/checkout/${selected.order_id}/pending`
      : `Hi ${first}, we are checking your payment for order ${o?.order_no}. ${selected.source === 'whatsapp' ? 'If you have not sent the screenshot yet, please send it here.' : 'We have your screenshot.'}`
    const digits = (m?.phone ?? '').replace(/\D/g, '')
    const chatHref = digits.length >= 8 ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null
    const checks: Array<{ ok: boolean; label: string; value: string }> = [
      { ok: selected.amount_minor === due || selected.state !== 'pending_review', label: 'Amount', value: selected.amount_minor === due ? `${money(selected.amount_minor, cur)} equals the balance due` : `${money(selected.amount_minor, cur)} claimed, ${money(due, cur)} due` },
      { ok: true, label: 'Note', value: `Should read ${o?.order_no}` },
      { ok: Boolean(selected.utr), label: 'UPI reference', value: selected.utr ? `${selected.utr.replace(/(\d{4})(?=\d)/g, '$1 ')}, not used on another order` : 'Not given by the learner' },
      { ok: !o || new Date(selected.submitted_at) >= new Date(o.placed_at), label: 'Date', value: `Sent ${when(selected.submitted_at)}; order placed ${dateShort(o?.placed_at ?? selected.submitted_at)}` },
    ]
    const isPdf = selected.file_path?.toLowerCase().endsWith('.pdf')
    const proofUrl = `/api/payment-proof/${selected.id}`
    const stateChip =
      selected.state === 'approved' ? <Chip tone="ok" dot>Verified</Chip>
      : selected.state === 'rejected' ? <Chip tone="warn" dot>Sent back</Chip>
      : <Chip tone="warn" dot>Waiting</Chip>
    const next = selected.state !== 'pending_review' ? (waiting.data ?? []).find((r) => r.id !== selected.id) : undefined
    const choice = selected.state === 'pending_review' ? await batchChoice(a, selected.order_id) : null
    const joins = choice?.list.find((b) => b.id === choice.joins)?.name
    // Choosing another batch changes a student's access, which needs that permission too.
    const mayChoose = can(a, 'enrollment.manage')

    panel = (
      <aside id="review" aria-label="Review payment" className="pn review">
        <div className="pn-h" style={{ marginBottom: 0 }}><h2 className="h2">Review payment</h2>{stateChip}</div>
        <p className="small">
          <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{m?.display_name}</b> · {o?.order_no} · {course} · {money(selected.amount_minor, cur)} · sent {when(selected.submitted_at)}
          {m?.phone ? <> · {m.phone}</> : null}
        </p>

        {selected.source === 'upload' && selected.file_path ? (
          <div className="stack" style={{ gap: 8 }}>
            {isPdf ? (
              <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="btn btn-line sm">Open the PDF they sent</a>
            ) : (
              <>
                <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="proof">
                  {/* A proof of payment sent by the learner: private, short-lived link behind a permission check. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={proofUrl} alt={`Payment screenshot from ${m?.display_name}`} />
                </a>
                <p className="small"><a href={proofUrl} target="_blank" rel="noopener noreferrer" className="link">Open full size</a></p>
              </>
            )}
          </div>
        ) : (
          <div className="note-line"><Ico n="info" /><span>They send the screenshot on WhatsApp{m?.phone ? <>, from <b>{m.phone}</b></> : ''}. Find it there, then tick below.</span></div>
        )}

        <ul className="checks" aria-label="Automatic checks">
          {checks.map((c) => (
            <li key={c.label}>
              <span className={`tick${c.ok ? '' : ' w'}`}><Ico n={c.ok ? 'check' : 'alert'} /></span>
              <span><b style={{ color: 'var(--ink)', fontWeight: 600 }}>{c.label}</b> · {c.value}</span>
            </li>
          ))}
        </ul>

        {selected.state !== 'pending_review' && (
          <p className="small">
            {selected.state === 'approved' ? 'Verified' : 'Sent back'} by {reviewer.data?.display_name ?? 'staff'}{selected.reviewed_at ? `, ${when(selected.reviewed_at)}` : ''}
            {selected.state === 'rejected' && selected.reject_reason ? `. ${REJECT_REASON_TEXT[selected.reject_reason] ?? ''}` : ''}
            {selected.reject_note ? ` Note: ${selected.reject_note}` : ''}
          </p>
        )}
        {selected.state === 'pending_review' && !canVerify && (
          <div className="note-line"><Ico n="lock" /><span>Approving needs your security code. <Link href={`/admin/mfa?next=${encodeURIComponent('/admin/payments/upi')}`} className="link">Enter your code</Link>, or ask someone who can verify payments.</span></div>
        )}
        <ReviewForm
          key={selected.id}
          proofId={selected.id}
          source={selected.source as 'whatsapp' | 'upload'}
          amount={money(selected.amount_minor, cur)}
          pending={selected.state === 'pending_review'}
          canVerify={canVerify}
          message={message}
          chatHref={chatHref}
          batches={mayChoose ? choice?.list ?? [] : []}
          joins={choice?.joins ?? ''}
        />
        {selected.state === 'pending_review' && canVerify && (
          <p className="small">
            Approving gives {m?.display_name} access to {course}{joins && !mayChoose ? <> in <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{joins}</b></> : null}, marks the order paid and sends the receipt by email.
          </p>
        )}
        {next && <Link href={`${href({ status: null, p: next.id })}#review`} className="btn btn-line">Next payment</Link>}
      </aside>
    )
  }

  return (
    <>
      <PageHeader title="Payments to check" lead="Look for each payment in your bank or UPI app, then approve it. The course opens only after you approve." />
      <PaymentTabs current="/admin/payments/upi" />

      <div className={panel ? 'split' : 'stack'}>
        <section aria-labelledby="q-h" className="pn" style={{ minWidth: 0 }}>
          <h2 id="q-h" className="sr-only">Payments</h2>
          <div className="filters">
            <nav aria-label="Filter payments" className="tray">
              {TABS.map(([k, label]) => (
                <Link key={k} href={href({ status: k === 'waiting' ? null : k })} aria-current={tab === k ? 'true' : undefined}>
                  {label} <span className="n">{counts[k]}</span>
                </Link>
              ))}
            </nav>
          </div>
          <form action="/admin/payments/upi" role="search" className="filters">
            {tab !== 'waiting' && <input type="hidden" name="status" value={tab} />}
            <label className="find">
              <Ico n="search" />
              <span className="sr-only">Order, name, phone or email</span>
              <input name="q" type="search" defaultValue={q} placeholder="Order, name, phone or email" />
            </label>
            <button className="btn btn-line sm">Search</button>
          </form>

          {rows.length ? (
            <div className="rows" style={{ '--cols': 'minmax(0,1.6fr) 96px 104px 150px' } as React.CSSProperties}>
              <div className="r h" aria-hidden="true"><span>Student and order</span><span>Amount</span><span>Proof</span><span>{tab === 'waiting' ? 'Waiting' : 'Status'}</span></div>
              {rows.map((r) => {
                const m = one(r.tenant_members)
                const o = one(r.orders)
                const wait = now - new Date(r.submitted_at).getTime()
                const name = m?.display_name || m?.email?.toString() || 'Student'
                return (
                  <Link key={r.id} href={`${href({ p: r.id })}#review`} aria-current={selected?.id === r.id ? 'true' : undefined} className="r sel-r">
                    <span className="who">
                      <span className="av" aria-hidden="true">{initials(name)}</span>
                      <div><b>{name}</b><span>{o?.order_no}{m?.phone ? ` · ${m.phone}` : ''}</span></div>
                    </span>
                    <span className="t">{money(r.amount_minor, o?.currency ?? 'INR')}</span>
                    <span className="t">{r.source === 'upload' ? <Chip tone="ok">Uploaded</Chip> : <Chip tone="quiet">WhatsApp</Chip>}</span>
                    <span className="t">
                      {r.state === 'pending_review' ? (
                        wait > OVERDUE_MS ? <Chip tone="hot">{waited(wait)} · Overdue</Chip> : waited(wait)
                      ) : r.state === 'approved' ? <Chip tone="ok">Verified</Chip> : <Chip tone="warn">Sent back</Chip>}
                    </span>
                  </Link>
                )
              })}
            </div>
          ) : (
            <p className="empty-row">
              {q ? 'No payment matches that search.' : tab === 'waiting' ? 'Nothing is waiting. New payments appear here when a student presses “I have paid”.' : 'Nothing here yet.'}
            </p>
          )}
        </section>

        {panel}
      </div>
    </>
  )
}
