'use client'

import { useState } from 'react'
import Link from 'next/link'
import { percent, toCsv, type StudyStatus } from '@educore/core/reports'
import { Chip, Who, type ChipTone } from '../_components/ui'
import { Ico } from '../_components/icons'

export type State = StudyStatus | 'enrolled' | 'nocourse' | 'invited' | 'suspended'
export type Filter = 'all' | 'attention' | 'active' | 'none' | 'nocourse' | 'invited' | 'suspended'

export interface Row {
  id: string; href: string; name: string; email: string; phone: string; courses: string[]; state: State
  done: number; total: number; daysAway: number | null; joinedDays: number; whatsapp: string | null
}

const STATE: Record<State, [ChipTone, string]> = {
  active: ['ok', 'Active'], slipping: ['warn', 'Slipping'], inactive: ['hot', 'Inactive'], none: ['quiet', 'Not started'],
  enrolled: ['ok', 'Has a course'], nocourse: ['on', 'No course yet'], invited: ['quiet', 'Invited'], suspended: ['hot', 'Suspended'],
}
const IN: Record<Filter, (s: State) => boolean> = {
  all: () => true,
  attention: (s) => s === 'slipping' || s === 'inactive',
  active: (s) => s === 'active',
  none: (s) => s === 'none',
  nocourse: (s) => s === 'nocourse',
  invited: (s) => s === 'invited',
  suspended: (s) => s === 'suspended',
}
const LABEL: Record<Filter, string> = { all: 'All', attention: 'Gone quiet', active: 'Active', none: 'Not started', nocourse: 'No course', invited: 'Invited', suspended: 'Suspended' }
const ORDER: Record<State, number> = { inactive: 0, slipping: 1, none: 2, nocourse: 3, active: 4, enrolled: 4, invited: 5, suspended: 6 }
const PAGE = 25

const ago = (days: number) => (days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`)
const when = (r: Row) =>
  r.state === 'invited' ? `Invited ${ago(r.joinedDays)}`
  : r.daysAway !== null ? `Studied ${ago(r.daysAway)}`
  : `Joined ${ago(r.joinedDays)}`

export function PeopleList({ rows, initial, progress }: { rows: Row[]; initial: Filter; progress: boolean }) {
  const [filter, setFilter] = useState<Filter>(initial)
  const [q, setQ] = useState('')
  const [course, setCourse] = useState('')
  const [sort, setSort] = useState<'new' | 'name' | 'att'>(initial === 'attention' ? 'att' : 'new')
  const [shown, setShown] = useState(PAGE)
  const courses = [...new Set(rows.flatMap((r) => r.courses))].filter(Boolean).sort()

  const term = q.trim().toLowerCase()
  const list = rows
    .filter((r) => IN[filter](r.state) && (!course || r.courses.includes(course))
      && (!term || r.name.toLowerCase().includes(term) || r.email.toLowerCase().includes(term) || r.phone.includes(term)))
    .sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'att' ? ORDER[a.state] - ORDER[b.state] || (b.daysAway ?? b.joinedDays) - (a.daysAway ?? a.joinedDays)
      : a.joinedDays - b.joinedDays || a.name.localeCompare(b.name))
  // A filter with nobody in it is left out, so the row of buttons stays short.
  const filters = (Object.keys(LABEL) as Filter[]).map((f) => [f, rows.filter((r) => IN[f](r.state)).length] as const).filter(([f, n]) => n > 0 || f === 'all' || f === filter)
  const reset = () => setShown(PAGE)

  function download() {
    const csv = toCsv([
      ['Name', 'Email', 'Phone', 'Courses', 'Topics done', 'Topics', 'Days since studying', 'Status'],
      ...list.map((r) => [r.name, r.email, r.phone, r.courses.join('; '), r.total ? r.done : null, r.total || null, r.daysAway, STATE[r.state][1]]),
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
        <label className="find">
          <Ico n="search" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); reset() }} placeholder="Search name, email or phone" aria-label="Search by name, email or phone" />
        </label>
        {courses.length > 1 && (
          <select className="sel" value={course} onChange={(e) => { setCourse(e.target.value); reset() }} aria-label="Course">
            <option value="">All courses</option>{courses.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <select className="sel" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort students">
          <option value="new">Newest first</option><option value="name">Name</option>{progress && <option value="att">Gone quiet first</option>}
        </select>
      </div>
      <div className="filters">
        <div className="tray many" role="group" aria-label="Show">
          {filters.map(([f, n]) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); reset() }}>{LABEL[f]} <span className="n">{n}</span></button>
          ))}
        </div>
      </div>
      {filter === 'attention' && <p className="small" style={{ margin: '8px 0 4px' }}>Slipping: 7 to 13 days without studying. Inactive: 14 days or more.</p>}

      <div className="rows stu" style={{ marginTop: 8 }}>
        <div className="r h"><span>Student</span><span>{progress ? 'Topics done' : 'Course'}</span><span>Last seen</span><span>Status</span><span><span className="sr-only">Message</span></span></div>
        {list.slice(0, shown).map((r) => (
          <div className="r" key={`${r.state}-${r.id}`}>
            <Link className="cover" href={r.href}><Who name={r.name} sub={r.email && r.email !== r.name ? r.email : undefined} /></Link>
            {progress && r.total > 0 ? (
              <div className="pg">
                <div className={`bar${percent(r.done, r.total) < 40 && r.done > 0 ? ' low' : ''}`}><i style={{ width: `${percent(r.done, r.total)}%` }} /></div>
                <b>{r.done} <span style={{ fontWeight: 400, color: 'var(--muted)' }}>of {r.total}</span></b>
              </div>
            ) : <span className="t">{r.courses.join(', ') || 'No course'}</span>}
            <div className="meta"><span className="t">{when(r)}</span></div>
            <span className="st"><Chip tone={STATE[r.state][0]}>{STATE[r.state][1]}</Chip></span>
            <span className="end">{r.whatsapp && <a className="ibtn" href={r.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Message ${r.name} on WhatsApp`}><Ico n="wa" /></a>}</span>
          </div>
        ))}
      </div>
      {!list.length && <div className="empty-row">Nobody matches. Try another word or filter.</div>}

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
