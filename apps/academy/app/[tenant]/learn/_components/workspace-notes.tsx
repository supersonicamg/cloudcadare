'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { clock } from '@/lib/clock'
import { Ic } from '../../_components/v11'
import { useStage } from './stage'

/**
 * The "My notes" tab of the topic workspace: write a note and read your notes in the same place.
 * A note is pinned to a moment of the class or to a page of the slides on screen, whichever the learner picks (when both
 * exist); the moment is fixed when the box gets the cursor, so the video can keep playing while they type.
 * Clicking a note's moment or page goes there.
 */
export function NotesPane({ hasPlayer }: { hasPlayer: boolean }) {
  const s = useStage()
  const { notes, undo, undoRemove, jump, remove, sources, setBox, add, time, page, items, open, lessonId, tab } = s
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [now, setNow] = useState(0)
  const [stamp, setStamp] = useState<number | null>(null)
  const [pick, setPick] = useState<'time' | 'page'>('time')
  const draftKey = `notes-draft:${lessonId}`

  const pdfOpen = open ? items.find((i) => i.id === open && i.kind === 'pdf') ?? null : null
  const target: 'time' | 'page' | 'topic' = pick === 'page' && pdfOpen ? 'page' : hasPlayer ? 'time' : pdfOpen ? 'page' : 'topic'

  // A draft survives a reload or a closed tab: it is kept in this browser while typing.
  useEffect(() => { const d = localStorage.getItem(draftKey); const t = setTimeout(() => { if (d) setText(d) }, 0); return () => clearTimeout(t) }, [draftKey])
  useEffect(() => { if (text) localStorage.setItem(draftKey, text); else localStorage.removeItem(draftKey) }, [text, draftKey])
  // The moment shown on the chip follows the video while the tab is on screen.
  useEffect(() => {
    if (target !== 'time' || tab !== 'notes') return
    const id = setInterval(() => setNow(Math.floor(time())), 500)
    return () => clearInterval(id)
  }, [target, tab, time])
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(null), 2500); return () => clearTimeout(t) }, [saved])

  const submit = async () => {
    if (!text.trim()) { setError('Write something first.'); return }
    setBusy(true); setError(null)
    const at = target === 'time' ? { seconds: Math.floor(stamp ?? time()), page: null } : target === 'page' ? { seconds: null, page } : { seconds: null, page: null }
    const err = await add('note', text.trim(), at)
    setBusy(false)
    if (err) { setError(err); return }
    setSaved(at.seconds !== null ? `Saved at ${clock(at.seconds)}.` : at.page !== null ? `Saved on page ${at.page}.` : 'Saved.')
    setText(''); setStamp(null)
  }

  const timeChip = <><Ic n="play" s />at {clock(stamp ?? now)}</>
  const pageChip = <><Ic n="slides" s />page {page}</>

  return (
    <div className="ws-n">
      <div className="ws-nbox">
        <div className="ws-nh">
          <label htmlFor="note-box">New note</label>
          {hasPlayer && pdfOpen ? (
            <span className="ws-seg" role="group" aria-label="Pin the note to">
              <button type="button" aria-pressed={target === 'time'} onClick={() => setPick('time')}>{timeChip}</button>
              <button type="button" aria-pressed={target === 'page'} onClick={() => setPick('page')}>{pageChip}</button>
            </span>
          ) : target === 'time' ? <span className="ws-chip">{timeChip}</span>
            : target === 'page' ? <span className="ws-chip">{pageChip}</span>
            : null}
        </div>
        <textarea id="note-box" ref={setBox} className="in" rows={3} value={text} maxLength={4000}
          placeholder="What do you want to remember?"
          onFocus={() => { if (target === 'time') setStamp(Math.floor(time())) }}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit() } }} />
        <div className="ws-na">
          <span className="t-label kbd-hint">{hasPlayer ? <>Press <kbd>N</kbd> to pause and write.</> : 'Only you can see your notes.'}</span>
          {saved && <span className="ok-line" role="status"><Ic n="check" s />{saved}</span>}
          <button type="button" onClick={() => void submit()} disabled={busy} aria-busy={busy} className="btn btn-line btn-sm">Save note</button>
        </div>
        {error && <p role="alert" className="note-l"><Ic n="info" s />{error}</p>}
      </div>

      {undo && (
        <p role="status" className="note-l side-undo">
          <span>{undo.kind === 'bookmark' ? 'Bookmark' : undo.kind === 'highlight' ? 'Highlight' : 'Note'} deleted.</span>
          <button type="button" className="link link-s" onClick={undoRemove}>Undo</button>
        </p>
      )}

      {notes.length > 0 ? (
        <>
          <p className="t-label ws-nl-h">{notes.length} on this topic. Press a time or a page to go there.</p>
          <ul className="ws-nl" aria-label="Your notes on this topic">
            {notes.map((n) => {
              const at = n.positionSeconds !== null ? clock(n.positionSeconds) : n.pageNo !== null ? `Page ${n.pageNo}` : null
              const icon = n.kind === 'bookmark' ? 'bookmark' : n.kind === 'highlight' ? 'hl' : n.positionSeconds !== null ? 'play' : n.pageNo !== null ? 'slides' : 'note'
              return (
                <li key={n.id}>
                  {at
                    ? <button type="button" className="ws-stamp" onClick={() => jump(n)} aria-label={`Go to ${at}`}><Ic n={icon} s />{at}</button>
                    : <span className="ws-stamp plain"><Ic n={icon} s /></span>}
                  <div className="ws-nb">
                    {n.body ? <p>{n.kind === 'highlight' ? <mark>{n.body}</mark> : n.body}</p> : <p className="t-label">{n.kind === 'bookmark' ? 'Bookmark' : 'Note'}</p>}
                    {n.resourceId && sources[n.resourceId] && <span className="t-label">{sources[n.resourceId]}</span>}
                  </div>
                  <button type="button" className="ws-ic" onClick={() => remove(n.id)} aria-label={`Delete this ${n.kind}`}><Ic n="x" s /></button>
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="t-small ws-nempty"><b>No notes on this topic yet.</b> {hasPlayer ? 'Press N while the class plays, or use the bookmark under the video.' : 'Write one above.'}</p>
      )}
      <p className="ws-nf"><Link href="/learn/notes" className="link link-s">My notes on every topic</Link></p>
    </div>
  )
}
