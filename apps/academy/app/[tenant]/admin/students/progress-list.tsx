'use client'

import { useState } from 'react'
import Link from 'next/link'
import { percent, toCsv, type StudyStatus } from '@educore/core/reports'
import { Chip, Who, type ChipTone } from '../_components/ui'
import { Ico } from '../_components/icons'
import { hoursText } from './hours'

export interface Row {
  id: string; name: string; email: string; whatsapp: string | null; done: number; total: number; seconds: number
  status: StudyStatus; daysAway: number | null; joinedDays: number; came: number; held: number
}

const STATUS: Record<StudyStatus, [ChipTone, string]> = { active: ['ok', 'Active'], slipping: ['warn', 'Slipping'], inactive: ['hot', 'Inactive'], none: ['quiet', 'Not started'] }
const ORDER: Record<StudyStatus, number> = { inactive: 0, slipping: 1, none: 2, active: 3 }
const PAGE = 25

const ago = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`)

export function ProgressList({ rows, showClasses }: { rows: Row[]; showClasses: boolean }) {
  const [filter, setFilter] = useState<'all' | StudyStatus>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'att' | 'name' | 'prog'>('att')
  const [shown, setShown] = useState(PAGE)

  const term = q.trim().toLowerCase()
  const list = rows
    .filter((r) => (filter === 'all' || r.status === filter) && (!term || r.name.toLowerCase().includes(term) || r.email.toLowerCase().includes(term)))
    .sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'prog' ? percent(a.done, a.total) - percent(b.done, b.total) || a.name.localeCompare(b.name)
      : ORDER[a.status] - ORDER[b.status] || (b.daysAway ?? b.joinedDays) - (a.daysAway ?? a.joinedDays))
  const count = (s: StudyStatus) => rows.filter((r) => r.status === s).length

  function download() {
    const csv = toCsv([
      ['Name', 'Email', 'Topics done', 'Topics', 'Days since studying', 'Hours of video', 'Classes joined', 'Classes held', 'Status'],
      ...list.map((r) => [r.name, r.email, r.done, r.total, r.daysAway, Math.round(r.seconds / 360) / 10, showClasses ? r.came : null, showClasses ? r.held : null, STATUS[r.status][1]]),
    ])
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'students.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="pn">
      <div className="filters">
        <div className="tray" role="group" aria-label="Filter students">
          {([['all', 'All', rows.length], ['active', 'Active', count('active')], ['slipping', 'Slipping', count('slipping')], ['inactive', 'Inactive', count('inactive')], ['none', 'Not started', count('none')]] as const).map(([k, label, n]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => { setFilter(k); setShown(PAGE) }}>{label} <span className="n">{n}</span></button>
          ))}
        </div>
        <span className="sp-fill" />
        <label className="find" style={{ flex: '0 1 280px' }}>
          <Ico n="search" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE) }} placeholder="Search by name or email" aria-label="Search by name or email" />
        </label>
        <select className="sel" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort students">
          <option value="att">Needs a message first</option><option value="name">Name</option><option value="prog">Least progress first</option>
        </select>
      </div>
      <p className="small" style={{ margin: '10px 0 6px' }}>Active: studied in the last 6 days. Slipping: 7 to 13 days away. Inactive: 14 days or more. Not started: has not opened a topic.</p>

      <div className="rows stu">
        <div className="r h"><span>Student</span><span>Topics done</span><span>Last active</span><span className="md-hide">Watched</span><span className="md-hide">Classes</span><span>Status</span><span /></div>
        {list.slice(0, shown).map((r) => (
          <div className="r" key={r.id}>
            <Link className="cover" href={`/admin/students/${r.id}`}><Who name={r.name} sub={r.email} /></Link>
            <div className="pg">
              <div className={`bar${percent(r.done, r.total) < 40 && r.done > 0 ? ' low' : ''}`}><i style={{ width: `${percent(r.done, r.total)}%` }} /></div>
              <b>{r.done} <span style={{ fontWeight: 400, color: 'var(--muted)' }}>of {r.total}</span></b>
            </div>
            <div className="meta">
              <span className="t"><em>{r.status === 'none' ? 'Joined ' : 'Last active '}</em>{r.status === 'none' ? ago(r.joinedDays) : r.daysAway === null ? 'Not recorded' : ago(r.daysAway)}</span>
              <span className="t md-hide"><em>Watched </em>{hoursText(r.seconds)}</span>
              <span className="t md-hide"><em>Classes </em>{showClasses && r.held ? `${r.came} of ${r.held}` : '–'}</span>
            </div>
            <span className="st"><Chip tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Chip></span>
            <span className="end">{r.whatsapp && <a className="ibtn" href={r.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Message ${r.name} on WhatsApp`}><Ico n="wa" /></a>}</span>
          </div>
        ))}
      </div>
      {!list.length && <div className="empty-row">Nobody matches. Try another word or filter.</div>}

      <div className="acts-row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
        <span className="small">Showing {Math.min(shown, list.length)} of {list.length} students</span>
        <span className="acts-row">
          {list.length > shown && <button type="button" className="link" onClick={() => setShown(shown + PAGE)}>Show more</button>}
          <button type="button" className="btn btn-line sm" onClick={download} disabled={!list.length}><Ico n="dl" />Download CSV</button>
        </span>
      </div>
    </div>
  )
}
