'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clock } from '@/lib/clock'
import { Ic, type IconName } from '../../_components/v11'
import { useStage } from './stage'
import { NotesPane } from './workspace-notes'

/** One piece of study material as the workspace shows it. */
export interface WsItem {
  id: string
  kind: string
  /** "Slides", "Document", "Reading"... */
  label: string
  title: string
  icon: IconName
  slides: boolean
  /** A class recording that plays on the video side (instead of opening in the panel). */
  video: boolean
  /** It reads better big (slides, documents, pictures, readings): offer "swap sides". */
  swappable: boolean
}

/**
 * The topic page, as one workspace (plan/mockups/topic-v21.html, variant A).
 *
 * Left: the lesson itself (the class recording), its title, and the one button that goes forward.
 * Right: a panel with two tabs, Study material and My notes. A file opens inside the panel, so the class keeps playing; the
 * Swap button puts the slides on the big side and the video into the panel. All topics are a drawer away (top bar).
 *
 * The server builds every piece (the player, the PDF reader, the reading text) and hands them in as nodes; this component
 * only decides which are showing. The pieces never change parents, only their place on a grid, so a swap does not restart
 * the video. On a phone the grid becomes one column: video stuck to the top, then the title, the tabs and the material.
 */
export function TopicWorkspace({ lead, meta, next, items, views, hasPlayer, notesOn, canSwap }: {
  /** The topic's own video block, or null when the topic has none (a reading, a lab). */
  lead: ReactNode | null
  /** The title, and for a reading topic the reading itself. */
  meta: ReactNode
  next: ReactNode
  items: WsItem[]
  /** What each piece of material looks like when open (PDF reader, picture, text, a message). */
  views: Record<string, ReactNode>
  hasPlayer: boolean
  notesOn: boolean
  canSwap: boolean
}) {
  const s = useStage()
  const { open, tab, setTab, swapped, setSwapped, openItem, opened, notes, page, goTo } = s
  const cur = open ? items.find((i) => i.id === open) ?? null : null
  const recOpen = Boolean(cur?.video)
  const hasItems = items.length > 0
  const showTabs = hasItems && notesOn
  const tabNow: 'material' | 'notes' = !hasItems ? 'notes' : !notesOn ? 'material' : tab
  // With no class playing here (a reading, a lab, a Teams link) there is nothing to keep small: an open file takes the big side.
  const big = Boolean(cur) && !recOpen && (canSwap ? swapped : !hasPlayer)
  const showSide = hasItems || notesOn

  const readerOn = Boolean(cur) && !recOpen && (tabNow === 'material' || big)
  const listOn = tabNow === 'material' && !(cur && !recOpen && !big)
  const notesShown = tabNow === 'notes' && notesOn

  // After the slides change size or come back from the notes tab, bring the reader back to the page you were on.
  const pageNow = useRef(page)
  useEffect(() => { pageNow.current = page })
  useEffect(() => {
    if (!readerOn || cur?.kind !== 'pdf') return
    const t = setTimeout(() => goTo(pageNow.current), 380)
    return () => clearTimeout(t)
  }, [readerOn, big, cur?.id, cur?.kind, goTo])

  const leadNode = recOpen && cur ? (
    <>
      <div className="now-on">
        <p className="t-small"><span className="src-chip">{cur.label}</span> <b>{cur.title}</b></p>
        <button type="button" className="link link-s" onClick={() => openItem(null)}><Ic n="back" s />Back to the topic video</button>
      </div>
      {views[cur.id]}
    </>
  ) : lead

  return (
    <div className="ws" data-swap={big ? '1' : undefined} data-lead={leadNode ? 'video' : 'none'} data-side={showSide ? undefined : 'none'}>
      <div className="ws-left">
        {leadNode && <section className="ws-lead" aria-label={recOpen ? cur?.title : 'The class recording'}>{leadNode}</section>}
        <section className="ws-below">{meta}</section>
        {next && <div className="ws-next">{next}</div>}
      </div>

      {showSide && (
        <aside className="ws-side" aria-label="Study material and notes">
          {showTabs ? (
            <div className="tabs" role="tablist" aria-label="Side panel">
              <button type="button" role="tab" id="ws-t-material" aria-selected={tabNow === 'material'} aria-controls="ws-p-material" onClick={() => setTab('material')}>Study material <em>{items.length}</em></button>
              <button type="button" role="tab" id="ws-t-notes" aria-selected={tabNow === 'notes'} aria-controls="ws-p-notes" onClick={() => setTab('notes')}>My notes <em>{notes.length}</em></button>
            </div>
          ) : (
            <div className="tabs"><button type="button" role="tab" aria-selected="true" tabIndex={-1}>{hasItems ? <>Study material <em>{items.length}</em></> : <>My notes <em>{notes.length}</em></>}</button></div>
          )}

          {hasItems && (
            <div className="ws-pane" id="ws-p-material" role="tabpanel" aria-labelledby="ws-t-material" hidden={!listOn}>
              <p className="t-label ws-mintro">{recOpen ? 'This recording replaced the class while you watch it.' : hasPlayer ? 'Opens here. The class keeps playing.' : 'Opens here.'}</p>
              <ul className="ws-ml">
                {items.map((i) => {
                  const seen = opened.has(i.id)
                  const here = open === i.id
                  return (
                    <li key={i.id}>
                      <button type="button" className={`ws-mrow${here ? ' cur' : ''}`} onClick={() => openItem(i.id)} aria-current={here ? 'true' : undefined}>
                        <span className={`ws-mi${i.slides ? ' slides' : ''}`}><Ic n={i.icon} /></span>
                        <span className="tx"><b>{i.title}</b><span>{i.label}{seen ? ' · opened' : ''}</span></span>
                        {seen && <span className="ok" aria-hidden="true"><Ic n="check" s /></span>}
                        <span className="chev" aria-hidden="true"><Ic n="chev" s /></span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {notesOn && (
            <div className="ws-pane" id="ws-p-notes" role="tabpanel" aria-labelledby="ws-t-notes" hidden={!notesShown}>
              <NotesPane hasPlayer={hasPlayer || recOpen} />
            </div>
          )}
        </aside>
      )}

      {cur && !recOpen && (
        <section className="ws-reader" data-off={readerOn ? undefined : ''} aria-label={cur.title} aria-hidden={readerOn ? undefined : true}>
          <div className="ws-rh">
            <div className="ws-rb">
              <button type="button" className="link link-s" onClick={() => openItem(null)}><Ic n="back" s />{big ? 'Close' : 'All study material'}</button>
              {canSwap && cur.swappable && (
                <button type="button" className="btn btn-line btn-sm ws-swap" onClick={() => setSwapped(!swapped)}>
                  <Ic n="swap" s />{big ? 'Video big' : `${cur.slides ? 'Slides' : cur.label} big`}
                </button>
              )}
            </div>
            <p className="ws-rt"><span className="t-label">{cur.label}</span><b>{cur.title}</b></p>
          </div>
          <div className="ws-rv" key={cur.id}>{views[cur.id]}</div>
        </section>
      )}
    </div>
  )
}

/** "34% watched": how far into the class the learner is, live. Shown under the title; the topic completes by itself as they watch. */
export function WatchLine({ completed, plays }: { completed: boolean; plays: boolean }) {
  const { time, duration } = useStage()
  const [pct, setPct] = useState(0)
  const [at, setAt] = useState(0)
  useEffect(() => {
    if (!plays) return
    const id = setInterval(() => {
      const t = time()
      setAt(Math.floor(t))
      setPct(duration > 0 ? Math.min(100, Math.round((t / duration) * 100)) : 0)
    }, 1000)
    return () => clearInterval(id)
  }, [plays, time, duration])
  if (completed) return <p className="ok-line ws-wl"><Ic n="check" s />Completed</p>
  if (!plays) return null
  return (
    <p className="ws-wl t-label">
      <span className="bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
      <span>{at > 0 ? `${pct}% watched · at ${clock(at)}` : 'Marked done by itself as you watch.'}</span>
    </p>
  )
}
