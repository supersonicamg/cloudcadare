'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toCsv } from '@educore/core/reports'
import { Chip, Who, type ChipTone } from '../_components/ui'
import { Ico } from '../_components/icons'

export interface OrderRow { id: string; no: string; status: string; name: string; email: string; phone: string; course: string; total: string; amount: number; placed: string }

const STATUS: Record<string, [ChipTone, string]> = {
  pending: ['warn', 'Pending'], awaiting_payment: ['warn', 'Awaiting payment'], paid: ['ok', 'Paid'], partially_paid: ['warn', 'Partly paid'],
  failed: ['warn', 'Failed'], cancelled: ['quiet', 'Cancelled'], refunded: ['on', 'Refunded'], partially_refunded: ['on', 'Partly refunded'],
}
const GROUPS = {
  all: null,
  paid: ['paid'],
  waiting: ['pending', 'awaiting_payment', 'partially_paid'],
  refunded: ['refunded', 'partially_refunded'],
  stopped: ['failed', 'cancelled'],
} as const
type Group = keyof typeof GROUPS
const LABEL: Record<Group, string> = { all: 'All', paid: 'Paid', waiting: 'Not paid yet', refunded: 'Refunded', stopped: 'Failed or cancelled' }
const PAGE = 25

export function OrderList({ rows }: { rows: OrderRow[] }) {
  const [group, setGroup] = useState<Group>('all')
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const inGroup = (r: OrderRow, g: Group) => !GROUPS[g] || (GROUPS[g] as readonly string[]).includes(r.status)
  const term = q.trim().toLowerCase()
  const list = rows.filter((r) => inGroup(r, group) && (!term || [r.no, r.name, r.email, r.phone, r.course].some((v) => v.toLowerCase().includes(term))))

  function download() {
    const csv = toCsv([
      ['Order', 'Date', 'Student', 'Email', 'Phone', 'Course', 'Total', 'Status'],
      ...list.map((r) => [r.no, r.placed, r.name, r.email, r.phone, r.course, r.amount, STATUS[r.status]?.[1] ?? r.status]),
    ])
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'orders.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="pn">
      <div className="filters">
        <label className="find">
          <Ico n="search" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE) }} placeholder="Order number, name, email or course" aria-label="Search orders" />
        </label>
      </div>
      <div className="filters">
        <div className="tray many" role="group" aria-label="Show">
          {(Object.keys(GROUPS) as Group[]).map((g) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => { setGroup(g); setShown(PAGE) }}>{LABEL[g]} <span className="n">{rows.filter((r) => inGroup(r, g)).length}</span></button>
          ))}
        </div>
      </div>
      <div className="rows" style={{ '--cols': 'minmax(0,1.4fr) minmax(0,1.4fr) 100px 150px 110px' } as React.CSSProperties}>
        <div className="r h" aria-hidden="true"><span>Student</span><span>Course and order</span><span>Total</span><span>Status</span><span>Placed</span></div>
        {list.slice(0, shown).map((r) => (
          <Link key={r.id} href={`/admin/orders/${r.id}`} className="r">
            <Who name={r.name} sub={r.email} />
            <span className="t">{r.course}<span className="small" style={{ display: 'block' }}>{r.no}</span></span>
            <span className="t">{r.total}</span>
            <span className="t"><Chip tone={STATUS[r.status]?.[0] ?? 'quiet'}>{STATUS[r.status]?.[1] ?? r.status}</Chip></span>
            <span className="t">{r.placed}</span>
          </Link>
        ))}
      </div>
      {!list.length && <div className="empty-row">No order matches. Try another word or filter.</div>}
      <div className="acts-row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
        <span className="small" role="status">Showing {Math.min(shown, list.length)} of {list.length}</span>
        <span className="acts-row">
          {list.length > shown && <button type="button" className="link" onClick={() => setShown(shown + PAGE)}>Show more</button>}
          <button type="button" className="btn btn-line sm" onClick={download} disabled={!list.length}><Ico n="dl" />Download CSV</button>
        </span>
      </div>
    </div>
  )
}
