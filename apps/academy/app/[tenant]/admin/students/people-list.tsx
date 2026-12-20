'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { PersonAction, PersonTone } from '@educore/core/reports/person'
import { Act, CopyText } from '../_components/act'
import { Ico } from '../_components/icons'
import { initials } from '../_components/ui'
import { resendInvite, suspend, switchOn } from './actions'

export interface Row {
  key: string; query: string; name: string; email: string; phone: string; batchIds: string[]
  text: string; tone: PersonTone; needs: boolean; action: PersonAction | null; invited: boolean
  memberId: string | null; inviteId: string | null; proofId: string | null; link: string | null; whatsapp: string | null
  /** For acting on several at once: this person's access, or their invite, in the list being shown. */
  enrollmentId?: string | null; listId?: string | null
}

export type Show = 'needs' | 'all' | 'invited'

const PAGE = 50

/** The one thing to do about a person, on their own row. */
export function RowAction({ row, mayGrant, href }: { row: Row; mayGrant: boolean; href: string }) {
  const open = (text: string) => <Link className="btn btn-line sm" href={href} scroll={false} aria-label={`${text}: ${row.name}`}>{text}</Link>
  switch (row.action) {
    case 'check_payment': return <Link className="btn sm" href={`/admin/payments/upi?p=${row.proofId}`}>Check payment</Link>
    case 'whatsapp': return row.whatsapp
      ? <a className="btn btn-line sm" href={row.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${row.name}`}><Ico n="wa" />WhatsApp</a>
      : null
    case 'unsuspend': return row.memberId ? <Act run={() => suspend(row.memberId!, false)} label={`Let ${row.name} back in`}>Let them back in</Act> : null
    default:
  }
  if (!mayGrant) return null
  switch (row.action) {
    case 'resend': return <Act run={() => resendInvite(row.inviteId!)} busy="Sending…" label={`Send ${row.name} the invite again`}>Send again</Act>
    case 'copy_link': return row.link ? <CopyText text={row.link} label={`Copy the invite link for ${row.name}`}>Copy link</CopyText> : null
    case 'switch_on': return <Act run={() => switchOn(row.inviteId!)} label={`Switch on access for ${row.name}`}>Switch it on</Act>
    case 'give_access': return open('Give access')
    case 'extend': return open('Extend')
    case 'choose_batch': return open('Choose a batch')
    default: return null
  }
}

export function PeopleList({ rows, initial, batches, mayGrant }: { rows: Row[]; initial: Show; batches: { id: string; name: string }[]; mayGrant: boolean }) {
  const path = usePathname()
  const needing = rows.filter((r) => r.needs).length
  const [show, setShow] = useState<Show>(initial === 'needs' && !needing ? 'all' : initial)
  const [batch, setBatch] = useState('')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)

  const batchName = new Map(batches.map((b) => [b.id, b.name]))
  const needle = q.trim().toLowerCase()
  const found = rows.filter((r) => (!batch || r.batchIds.includes(batch))
    && (needle
      // Searching looks through everyone: a name typed here should never be "not found" because of a filter.
      ? `${r.name} ${r.email} ${r.phone}`.toLowerCase().includes(needle)
      : show === 'all' || (show === 'needs' ? r.needs : r.invited)))

  const tabs: [Show, string, number][] = [['needs', 'Needs help', needing], ['all', 'Everyone', rows.length], ['invited', 'Not joined', rows.filter((r) => r.invited).length]]

  return (
    <section className="pn" aria-label="Students">
      <div className="filters">
        <label className="find"><Ico n="search" /><span className="sr-only">Find a student</span>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} placeholder="Name, email or phone" autoComplete="off" />
        </label>
        {batches.length > 0 && (
          <select className="sel" aria-label="Batch" value={batch} onChange={(e) => { setBatch(e.target.value); setLimit(PAGE) }}>
            <option value="">All batches</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>
      <div className="tray-row" style={{ marginBottom: 8 }}>
        <div className="tray" role="group" aria-label="Which students">
          {tabs.map(([key, label, n]) => (
            <button key={key} type="button" aria-current={!needle && show === key ? 'true' : undefined} onClick={() => { setShow(key); setQ(''); setLimit(PAGE) }}>
              {label}<span className="n">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {found.length === 0 ? (
        <p className="tl-empty">{needle ? 'Nobody matches that. Check the spelling, or add them.' : show === 'needs' ? 'Nobody needs help right now.' : 'Nobody here.'}</p>
      ) : (
        <div className="rows people">
          {found.slice(0, limit).map((r) => {
            const href = `${path}?${r.query}`
            const names = r.batchIds.map((id) => batchName.get(id)).filter(Boolean).join(', ')
            return (
              <div key={r.key} className="r">
                <Link className="open" href={href} scroll={false} aria-label={`Open ${r.name}`} />
                <div className="who">
                  <span className="av" aria-hidden="true">{initials(r.name)}</span>
                  <div><b>{r.name}</b>{r.email !== r.name && <span>{r.email}</span>}</div>
                </div>
                <span className="t batch">{names || '–'}</span>
                <span className={`status ${r.tone}`}>{r.text}</span>
                <span className="end"><RowAction row={r} mayGrant={mayGrant} href={href} /></span>
              </div>
            )
          })}
        </div>
      )}
      {found.length > limit && (
        <div style={{ paddingTop: 12 }}><button type="button" className="btn btn-line sm" onClick={() => setLimit((n) => n + PAGE)}>Show more ({found.length - limit})</button></div>
      )}
    </section>
  )
}
