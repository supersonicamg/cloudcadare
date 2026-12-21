'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Ic } from '../../_components/v11'

export interface DrawerLesson {
  id: string
  /** The number among the month's topics ("9"). */
  n: string
  title: string
  /** "1 h 42 min · 4 files" */
  meta: string
  done: boolean
  /** Why it is not open yet ("Opens 3 Jan"), or null. */
  lock: string | null
}
export interface DrawerMonth { id: string; label: string; title: string; lessons: DrawerLesson[] }

/**
 * Every topic of the course, one tap from where the learner is studying. A button in the top bar opens it over the page, so
 * the class does not have to be left to see what comes next. It opens on the month you are in; the search looks through all
 * of them. (Native <dialog>: Escape, the focus trap and the dimmed page come with it.)
 */
export function TopicsDrawer({ months, currentId, doneCount, total, allHref }: { months: DrawerMonth[]; currentId: string; doneCount: number; total: number; allHref: string }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const here = months.find((m) => m.lessons.some((l) => l.id === currentId))?.id ?? months[0]?.id ?? ''
  const [month, setMonth] = useState(here)
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(false)

  const show = () => { setMonth(here); setQ(''); dlg.current?.showModal(); setShown(true) }
  const hide = () => dlg.current?.close()

  // On opening, the topic you are on is brought into view.
  useEffect(() => {
    if (!shown) return
    const ol = list.current
    const cur = ol?.querySelector<HTMLElement>('[aria-current]')
    if (ol && cur) ol.scrollTop = Math.max(0, cur.offsetTop - ol.offsetTop - ol.clientHeight / 2 + cur.clientHeight / 2)
  }, [shown, month])

  const term = q.trim().toLowerCase()
  const rows = term
    ? months.flatMap((m) => m.lessons.filter((l) => l.title.toLowerCase().includes(term)).map((l) => ({ ...l, from: m.label })))
    : (months.find((m) => m.id === month)?.lessons ?? []).map((l) => ({ ...l, from: null as string | null }))

  return (
    <>
      <button type="button" className="fback ws-dr-btn" onClick={show} aria-haspopup="dialog"><Ic n="list" />All topics</button>
      <dialog ref={dlg} className="ws-dr" aria-label="All topics" onClose={() => setShown(false)} onClick={(e) => { if (e.target === dlg.current) hide() }}>
        <div className="ws-dr-in">
          <div className="ws-dr-h">
            <div>
              <p className="t-card">All topics</p>
              <p className="t-label">{doneCount} of {total} done</p>
            </div>
            <button type="button" className="ws-ic" onClick={hide} aria-label="Close"><Ic n="x" /></button>
          </div>
          <div className="ws-dr-c">
            {months.length > 1 && !term && (
              <div className="tabs" role="tablist" aria-label="Months">
                {months.map((m) => (
                  <button key={m.id} type="button" role="tab" aria-selected={month === m.id} onClick={() => setMonth(m.id)}>{m.label}</button>
                ))}
              </div>
            )}
            <label className="ws-search">
              <Ic n="search" s />
              <span className="sr">Search all topics</span>
              <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search all ${total} topics`} />
            </label>
          </div>
          <ol className="ws-dr-l" ref={list}>
            {rows.length === 0 && <li className="t-small ws-dr-none">No topic matches “{q}”.</li>}
            {rows.map((l) => {
              const cur = l.id === currentId
              const body = (
                <>
                  <span className={`tno sm${l.done ? ' done' : ''}${l.lock ? ' lock' : ''}`}>{l.lock ? <Ic n="lock" s /> : l.done ? <Ic n="check" s /> : l.n}</span>
                  <span className="tx"><b>{l.title}</b><span>{[cur ? 'You are here' : null, l.from, l.lock ?? l.meta].filter(Boolean).join(' · ')}</span></span>
                </>
              )
              return (
                <li key={l.id}>
                  {l.lock
                    ? <div className="ws-dr-row locked">{body}</div>
                    : <Link href={cur ? '#' : `${allHref}/${l.id}`} className={`ws-dr-row${cur ? ' cur' : ''}`} aria-current={cur ? 'page' : undefined} onClick={cur ? (e) => { e.preventDefault(); hide() } : hide}>{body}</Link>}
                </li>
              )
            })}
          </ol>
          <div className="ws-dr-f"><Link href={`${allHref}/topics`} className="link link-s" onClick={hide}>Open the topics page</Link></div>
        </div>
      </dialog>
    </>
  )
}
