'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Ic } from '../../_components/v11'
import { postProgress } from './use-progress'

export interface Neighbour { href: string; title: string }

/**
 * The one place a learner moves on from a lesson. The one filled button always goes forward:
 *   - "Mark complete and continue" when the lesson only counts once the learner says so;
 *   - "Next topic: ..." otherwise (videos and recordings finish by themselves while they play);
 *   - "Back to my course" on the last lesson.
 * The way back (Previous) and what happens on its own sit on the left as plain words.
 */
export function LessonActions({ lessonId, rule, completed, tracked, autoOnOpen, plays, next, prev, backHref, quiet = false, upNext }: {
  lessonId: string; rule: string; completed: boolean; tracked: boolean
  /** The topic workspace shows this as an "Up next" card: the next topic's number and a line about it (its length, its files). */
  upNext?: { no: string | null; meta: string | null }
  /** Opening the topic counts as finishing it (reading, files, images) unless its rule is "manual". */
  autoOnOpen: boolean
  /** A video or recording: it completes while it plays. */
  plays: boolean
  next: Neighbour | null; prev: Neighbour | null; backHref: string
  /** The forward button is an outline (a quiz that is not passed yet has its own filled button). */
  quiet?: boolean
}) {
  const router = useRouter()
  const [done, setDone] = useState(completed)
  const [pending, start] = useTransition()
  const sent = useRef(false)

  useEffect(() => {
    if (!tracked || done || !autoOnOpen || rule === 'manual' || sent.current) return
    sent.current = true
    void postProgress({ lessonId }).then((r) => { if (r?.completed) { setDone(true); router.refresh() } })
  }, [lessonId, rule, done, tracked, autoOnOpen, router])

  const needsClick = tracked && !done && rule === 'manual'
  const target = next?.href ?? backHref
  const cls = quiet ? 'btn btn-line' : 'btn'

  const status = (
    <span className="t-label" role="status">
      {done && !completed ? <span className="ok-line"><Ic n="check" s />Completed</span>
        : needsClick ? 'Press the button when you have finished this topic.'
        : plays && tracked && !done ? 'This topic is marked done by itself as you watch.'
        : null}
    </span>
  )
  const go = needsClick ? (
    <button type="button" disabled={pending} aria-busy={pending} className={cls} onClick={() => start(async () => {
      const r = await postProgress({ lessonId, complete: true })
      if (r?.completed) { setDone(true); router.refresh(); router.push(target) }
    })}>
      {next ? 'Mark complete and continue' : 'Mark complete'}
    </button>
  ) : (
    <Link href={target} className={cls}>{next ? (upNext ? 'Next topic' : `Next topic: ${next.title}`) : 'Back to topics'}</Link>
  )

  if (upNext) {
    return (
      <div className="acts ws-acts">
        <div className="lft">
          {next
            ? <>
                <p className="t-label">Up next{upNext.no ? ` · Topic ${upNext.no}` : ''}</p>
                <p className="t-card">{next.title}</p>
                {upNext.meta && <p className="t-label">{upNext.meta}</p>}
              </>
            : <p className="t-card">That was the last topic of the course.</p>}
          {status}
        </div>
        <div className="ws-go">
          {prev && <Link href={prev.href} className="link link-s">Previous</Link>}
          {go}
        </div>
      </div>
    )
  }

  return (
    <div className="acts">
      <div className="lft">
        {prev && <Link href={prev.href} className="link link-s">Previous: {prev.title}</Link>}
        {status}
      </div>
      {go}
    </div>
  )
}
