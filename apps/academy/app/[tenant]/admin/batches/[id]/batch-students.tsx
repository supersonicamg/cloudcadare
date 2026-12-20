'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Ico } from '../../_components/icons'
import { initials } from '../../_components/ui'
import { CopyText, type ActResult } from '../../_components/act'
import { RowAction, type Row } from '../../students/people-list'
import { extendMany, moveMany, removeMany, resendMany, restoreMany, type Picked } from '../../students/actions'

const PAGE = 30

/** The batch's students beside its sessions: whoever needs something comes first. Several can be ticked and changed at once. */
export function BatchStudents({ rows, mayGrant, courseId, batchId, moveTo }: { rows: Row[]; mayGrant: boolean; courseId: string; batchId: string; moveTo: { id: string; name: string }[] }) {
  const path = usePathname()
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [target, setTarget] = useState('')
  const [until, setUntil] = useState('')
  const [said, setSaid] = useState<ActResult & { undo?: () => Promise<ActResult> }>({})
  const [busy, start] = useTransition()
  const needle = q.trim().toLowerCase()
  const found = rows.filter((r) => !needle || `${r.name} ${r.email} ${r.phone}`.toLowerCase().includes(needle))
  const shown = all || needle ? found : found.slice(0, PAGE)

  const chosen = rows.filter((r) => ticked.has(r.key))
  const who: Picked = {
    enrollments: chosen.flatMap((r) => (r.enrollmentId ? [r.enrollmentId] : [])),
    // Someone with access in this batch is changed through their access; their leftover invite is left alone.
    invites: chosen.flatMap((r) => (!r.enrollmentId && r.listId ? [r.listId] : [])),
  }
  const toggle = (key: string) => setTicked((t) => { const n = new Set(t); if (n.has(key)) n.delete(key); else n.add(key); return n })
  const stop = () => { setSelecting(false); setTicked(new Set()); setSaid({}) }
  const run = (work: () => Promise<ActResult>, undo?: () => Promise<ActResult>) => start(async () => {
    const r = await work().catch(() => ({ error: 'That did not go through. Check your internet and try again.' }) as ActResult)
    setSaid({ ...r, ...(r.error ? {} : { undo }) })
    if (!r.error) setTicked(new Set())
  })

  return (
    <div className="stack" style={{ gap: 8 }}>
      {rows.length > 6 && (
        <label className="find"><Ico n="search" /><span className="sr-only">Find in this batch</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" autoComplete="off" />
        </label>
      )}
      {mayGrant && rows.length > 1 && (
        <div className="line">
          <button type="button" className="btn btn-line sm" onClick={() => (selecting ? stop() : setSelecting(true))}>{selecting ? 'Done' : 'Select several'}</button>
          {selecting && (
            <label className="tick-line">
              <input type="checkbox" checked={found.length > 0 && found.every((r) => ticked.has(r.key))}
                onChange={(e) => setTicked(e.target.checked ? new Set(found.map((r) => r.key)) : new Set())} />
              All {found.length}
            </label>
          )}
        </div>
      )}
      <ul className="people-col">
        {shown.map((r) => {
          const href = `${path}?${r.query}`
          return (
            <li key={r.key}>
              {selecting
                ? <label className="open tick-all"><span className="sr-only">Tick {r.name}</span><input type="checkbox" checked={ticked.has(r.key)} onChange={() => toggle(r.key)} /></label>
                : <Link className="open" href={href} scroll={false} aria-label={`Open ${r.name}`} />}
              <span className={`av${selecting && ticked.has(r.key) ? ' on' : ''}`} aria-hidden="true">{selecting && ticked.has(r.key) ? <Ico n="check" /> : initials(r.name)}</span>
              <span className="who-t"><b>{r.name}</b><span className={`status ${r.tone}`}>{r.text}</span></span>
              <span className="end">{!selecting && r.needs && <RowAction row={r} mayGrant={mayGrant} href={href} />}</span>
            </li>
          )
        })}
      </ul>
      {!found.length && <p className="tl-empty">{needle ? 'Nobody matches that.' : 'No students yet. Add them with the button above.'}</p>}
      {!all && !needle && found.length > PAGE && <div><button type="button" className="btn btn-line sm" onClick={() => setAll(true)}>Show all {found.length}</button></div>}

      {selecting && (
        <div className="bulk" role="group" aria-label="Change the ticked students">
          <p aria-live="polite">
            {said.error ? <span className="said bad" role="alert">{said.error}</span> : said.message ? <span className="said" role="status">{said.message}</span> : <b>{chosen.length} ticked</b>}
            {said.undo && <> <button type="button" className="link" style={{ fontSize: 'inherit' }} disabled={busy} onClick={() => run(said.undo!)}>Undo</button></>}
          </p>
          {chosen.length > 0 && (
            <>
              {moveTo.length > 0 && (
                <div className="add-row">
                  <select className="sel" aria-label="Batch to move them to" value={target} onChange={(e) => setTarget(e.target.value)}>
                    <option value="">Move to…</option>
                    {moveTo.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                  <button type="button" className="btn btn-line sm" disabled={busy || !target} onClick={() => run(() => moveMany(courseId, who, target), () => moveMany(courseId, who, batchId))}>Move</button>
                </div>
              )}
              <div className="add-row">
                <input type="date" className="in-t sm" aria-label="New access end date" value={until} onChange={(e) => setUntil(e.target.value)} />
                <button type="button" className="btn btn-line sm" disabled={busy || !until} onClick={() => run(() => extendMany(who, until))}>Set end date</button>
              </div>
              <div className="acts-row">
                {who.invites.length > 0 && <button type="button" className="btn btn-line sm" disabled={busy} onClick={() => run(() => resendMany(who.invites))}>Send invite again ({who.invites.length})</button>}
                <CopyText text={chosen.map((r) => r.email).join(', ')}>Copy emails</CopyText>
                <button type="button" className="danger" disabled={busy} onClick={() => run(() => removeMany(who), () => restoreMany(who))}>Remove access</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
