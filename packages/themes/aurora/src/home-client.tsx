'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type AnimationEvent, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import type { HomeContent, LabCard, ProgramMonth } from '@educore/ui/theme'
import { ALL_STEPS, Drawing, stepTimes } from './diagrams'
import { TopicIcon, topicName, topicVars } from './topics'

// The moving parts of the home page (plan/15 §9, §10). Rule for every one of them: the server renders the FINAL state
// (so the page reads with no JavaScript and for reduced motion); once the browser has hydrated and motion is allowed,
// the part restarts from the beginning and plays when it is on screen. Every self-moving thing can be stopped.

const STILL = '(prefers-reduced-motion: reduce)'
const subscribeStill = (cb: () => void) => { const m = matchMedia(STILL); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) }
/** True when the visitor asked for no motion. The server assumes motion is fine; the browser corrects it on hydration. */
const useStill = () => useSyncExternalStore(subscribeStill, () => matchMedia(STILL).matches, () => false)

/** True once the element has been (at least 40%) on screen; with `once` false it follows the element in and out of view. */
function useSeen(ref: RefObject<Element | null>, { once = true, threshold = 0.4 } = {}) {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e) return
      setSeen(e.isIntersecting)
      if (e.isIntersecting && once) io.disconnect()
    }, { threshold })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, once, threshold])
  return seen
}

/** Arrow keys, Home and End move between the tabs of a tab list (plan/15 §14). */
function tabKeys(count: number, current: number, go: (i: number) => void, tabs: RefObject<Array<HTMLElement | null>>) {
  return (e: KeyboardEvent) => {
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (current + 1) % count
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (current + count - 1) % count
        : e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : -1
    if (to < 0) return
    e.preventDefault()
    go(to)
    tabs.current[to]?.focus()
  }
}

const Flag = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V4h11l-1.5 4L15 12H4" /></svg>

/* ------------------------------------------------------------------ hero: the story card */

const PauseIcon = () => <svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1" width="3.5" height="12" rx="1" /><rect x="8.5" y="1" width="3.5" height="12" rx="1" /></svg>
const PlayIcon = () => <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9.5-5.5z" /></svg>

/**
 * The hero's story card (plan/15 §10.3): months 1 to 4 play one after the other, about 3.8 s each, and the drawing of
 * each month builds in steps the whole time. The active tab is a solid blue pill with a light sweep showing the time
 * left; when it ends the next month opens. A pause button stops the advance (hover does not: it froze the card while
 * people read). With reduced motion nothing moves by itself: month 1 shows in its final state and the tabs still work.
 */
export function StoryCard({ months }: { months: ProgramMonth[] }) {
  const still = useStill()
  const [i, setI] = useState(0)
  const [k, setK] = useState(ALL_STEPS)
  const [tick, setTick] = useState(0)
  const [paused, setPaused] = useState(false)
  const [chosen, setChosen] = useState(false)
  const tabs = useRef<Array<HTMLElement | null>>([])
  const month = months[i]!

  // Each month's drawing starts from nothing and builds up; with reduced motion it is simply finished.
  useEffect(() => {
    if (still) { setK(ALL_STEPS); return }
    setK(0)
    const timers = stepTimes(month.drawing).map((t, n) => setTimeout(() => setK(n + 1), t))
    return () => timers.forEach(clearTimeout)
  }, [i, tick, still, month.drawing])

  const go = useCallback((to: number, byHand = false) => {
    setI(to)
    setTick((t) => t + 1) // a new sweep, even when the same month is clicked again
    if (byHand) setChosen(true)
  }, [])
  const onEnd = (e: AnimationEvent) => { if (e.animationName === 'mk-fill' && !still) go((i + 1) % months.length) }

  return (
    <div className={`jr${paused ? ' paused' : ''}`} aria-label="The program, month by month">
      <div className="segs" role="tablist" aria-label="Months" onAnimationEnd={onEnd} onKeyDown={tabKeys(months.length, i, (to) => go(to, true), tabs)}>
        {months.map((m, j) => (
          <button
            key={m.n} ref={(el) => { tabs.current[j] = el }} type="button" role="tab" id={`jr-t${m.n}`} aria-controls="jr-panel"
            aria-selected={j === i} tabIndex={j === i ? 0 : -1} className={j < i ? 'done' : undefined} onClick={() => go(j, true)}
          >
            <small>Month {m.n}</small>
            <b>{m.short}</b>
            {j === i && !still && <span className="sweep" key={tick} aria-hidden="true" />}
          </button>
        ))}
      </div>
      {/* All four months share one grid cell, so the card is as tall as the tallest month and switching never moves the page.
          The other three are invisible copies that only hold the height. */}
      <div className="slw">
        {months.map((m, j) => j === i ? (
          <div className="sl" key={`on-${i}`} id="jr-panel" role="tabpanel" aria-labelledby={`jr-t${m.n}`} aria-live={chosen ? 'polite' : 'off'}>
            <Slide m={m} total={months.length} k={k} still={still} paused={paused} onPause={() => setPaused((p) => !p)} />
          </div>
        ) : (
          <div className="sl ghost" key={`off-${j}`} aria-hidden="true">
            <Slide m={m} total={months.length} k={ALL_STEPS} still={still} onPause={() => {}} />
          </div>
        ))}
      </div>
    </div>
  )
}

function Slide({ m, total, k, still, paused = false, onPause }: { m: ProgramMonth; total: number; k: number; still: boolean; paused?: boolean; onPause: () => void }) {
  return (
    <>
      <div className="sh">
        <div>
          <p className="mo">Month {m.n} of {total}{m.labs > 0 && ` · ${m.labs} labs`}</p>
          <p className="h3 st-title">{m.title}</p>
        </div>
        {!still && (
          <button type="button" className="pp" aria-pressed={paused} aria-label={`${paused ? 'Play' : 'Pause'} the months`} onClick={onPause}>
            {paused ? <PlayIcon /> : <PauseIcon />}
          </button>
        )}
      </div>
      <div className="vzw"><Drawing d={m.drawing} k={k} /></div>
      <a className="you" href={`#month-${m.n}`}><Flag /><span>You build: {m.project}</span></a>
    </>
  )
}

/* ------------------------------------------------------------------ things that start when seen */

/** A section that adds `data-seen` when it is on screen and `data-armed` once the browser can play its motion (CSS: mk.css). */
export function Seen({ as: Tag = 'div', once = true, threshold, children, ...rest }: HTMLAttributes<HTMLElement> & { as?: 'div' | 'section'; once?: boolean; threshold?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const still = useStill()
  const [armed, setArmed] = useState(false)
  useEffect(() => setArmed(true), [])
  const seen = useSeen(ref, { once, threshold })
  return <Tag ref={ref as RefObject<HTMLDivElement>} {...rest} data-armed={armed && !still ? '' : undefined} data-seen={seen ? '' : undefined}>{children}</Tag>
}

/** A number that counts up from 0 the first time it is seen. The server (and reduced motion) shows the final value. */
export function CountUp({ to, prefix = '', suffix = '' }: { to: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLElement>(null)
  const still = useStill()
  const seen = useSeen(ref)
  const [n, setN] = useState(to)
  const [armed, setArmed] = useState(false)
  useEffect(() => { if (!matchMedia(STILL).matches) { setN(0); setArmed(true) } }, [])
  useEffect(() => {
    if (!armed || !seen || still) return
    const t0 = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 1100)
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))))
      if (k < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [armed, seen, still, to])
  return <b ref={ref}>{prefix}{(still ? to : n).toLocaleString('en-IN')}{suffix}</b>
}

/* ------------------------------------------------------------------ the program, month by month */

/**
 * Month tabs on the left, the open month's timeline on the right (plan/15 §10.5). A link to `#month-2` opens month 2:
 * each tab has that id, so the browser scrolls to it and this opens it. The timeline draws itself when seen and on
 * every tab change.
 */
export function ProgramTabs({ months }: { months: ProgramMonth[] }) {
  const still = useStill()
  const [i, setI] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const tabs = useRef<Array<HTMLElement | null>>([])
  const seen = useSeen(panel)
  const [armed, setArmed] = useState(false)
  const [changed, setChanged] = useState(false)
  useEffect(() => setArmed(true), [])

  useEffect(() => {
    const open = () => {
      const n = Number(/^#month-(\d+)$/.exec(location.hash)?.[1])
      const to = months.findIndex((m) => m.n === n)
      if (to >= 0) { setI(to); setChanged(true) }
    }
    open()
    addEventListener('hashchange', open)
    return () => removeEventListener('hashchange', open)
  }, [months])

  const m = months[i]!
  const play = armed && !still ? (seen || changed ? 'play' : 'wait') : ''
  const select = (to: number) => { setI(to); setChanged(true) }
  return (
    <div className="p4">
      <div className="p4-tabs" role="tablist" aria-label="Months" onKeyDown={tabKeys(months.length, i, select, tabs)}>
        {months.map((t, j) => (
          <button
            key={t.n} ref={(el) => { tabs.current[j] = el }} id={`month-${t.n}`} type="button" role="tab" aria-controls="p4-panel"
            aria-selected={j === i} tabIndex={j === i ? 0 : -1} onClick={() => select(j)}
          >
            <span className="k" aria-hidden="true">{t.n}</span>
            <b>{t.title}</b>
            <span>{t.labs > 0 ? `${t.labs} labs` : 'Capstone and interviews'}</span>
          </button>
        ))}
      </div>
      <div className="p4-panel" id="p4-panel" role="tabpanel" aria-labelledby={`month-${m.n}`} ref={panel}>
        <div className="top">
          <div><p className="small">Month {m.n}</p><h3 className="h3">{m.title}</h3></div>
          <p className="meta">
            {m.labs > 0 && <span><b>{m.labs}</b>labs</span>}
            <span><b>{m.modules.length}</b>parts</span>
            <span><b>1</b>project</span>
          </p>
        </div>
        <ol className={`tl ${play}`} key={m.n}>
          {m.modules.map((mod, j) => (
            <li key={mod.title} style={{ '--i': j } as CSSProperties}>
              <span className="nd" style={topicVars(mod.topic)}><TopicIcon topic={mod.topic} /></span>
              <b>{mod.title}</b>
              {mod.note && <span className="n">{mod.note}</span>}
            </li>
          ))}
        </ol>
        <p className="proj"><Flag /><span>You build: <b>{m.project}</b></span></p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ how you learn */

const STEP_ICONS: Record<NonNullable<HomeContent['how']>['steps'][number]['icon'], ReactNode> = {
  live: <><rect x="2" y="5" width="14" height="14" rx="2" /><path d="M16 10l6-3v10l-6-3" /></>,
  lab: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 9l3 3-3 3M12 15h5" /></>,
  check: <><path d="M12 2l2.4 2.2 3.2-.4.8 3.1 2.8 1.6-1.2 3 1.2 3-2.8 1.6-.8 3.1-3.2-.4L12 22l-2.4-2.2-3.2.4-.8-3.1L2.8 15.5 4 12.5l-1.2-3 2.8-1.6.8-3.1 3.2.4z" /><path d="M8.5 12.5l2.3 2.3 4.7-4.8" /></>,
  replay: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M10 9l5 3-5 3z" /></>,
}

/** Four steps; the highlight moves to the next when the bar on the active card is full. Runs only while on screen; hover or focus pauses it. */
export function HowLoop({ steps }: { steps: NonNullable<HomeContent['how']>['steps'] }) {
  const ref = useRef<HTMLOListElement>(null)
  const still = useStill()
  const seen = useSeen(ref, { once: false, threshold: 0.3 })
  const [armed, setArmed] = useState(false)
  const [on, setOn] = useState(0)
  useEffect(() => setArmed(true), [])
  const run = armed && !still
  return (
    <ol
      ref={ref} className="loop" data-run={run && seen ? '' : undefined}
      onAnimationEnd={(e) => { if (e.animationName === 'mk-fill') setOn((o) => (o + 1) % steps.length) }}
    >
      {steps.map((s, i) => (
        <li key={s.title} className={`st${i === on ? ' on' : ''}`}>
          <span className="ic"><svg viewBox="0 0 24 24" aria-hidden="true">{STEP_ICONS[s.icon]}</svg></span>
          <span className="k">Step {i + 1}</span>
          <h3 className="h3">{s.title}</h3>
          <p>{s.text}</p>
          {/* The link covers the whole card (mk.css), so the card is one target. */}
          <a className="stretch" href={s.link.href}>{s.link.label}</a>
          {run && i === on && <span className="bar" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  )
}

/* ------------------------------------------------------------------ labs */

type Line = LabCard['screen'][number]
const lineView = (l: Line) => l.kind === 'cmd' ? <><span className="p">$</span> {l.text}</> : l.kind === 'ok' ? <span className="ok">{l.text}</span> : l.text

/** A small terminal that types the lab's real command and prints its result the first time it is seen. */
function Terminal({ lines, delay }: { lines: Line[]; delay: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const still = useStill()
  const seen = useSeen(ref)
  // `null`: the final state (server, reduced motion). Otherwise how many lines are finished and what is typed of the next.
  const [typed, setTyped] = useState<{ done: number; part: number } | null>(null)
  useEffect(() => { if (!matchMedia(STILL).matches) setTyped({ done: 0, part: 0 }) }, [])
  useEffect(() => {
    if (!seen || still) return
    let done = 0, part = 0
    let t: ReturnType<typeof setTimeout>
    const step = () => {
      if (done >= lines.length) { setTyped({ done, part: 0 }); return }
      const l = lines[done]!
      if (l.kind === 'cmd' && part < l.text.length) { part++; setTyped({ done, part }); t = setTimeout(step, 34); return }
      done++; part = 0
      setTyped({ done, part })
      t = setTimeout(step, l.kind === 'cmd' ? 300 : l.kind === 'ok' ? 520 : 190)
    }
    t = setTimeout(step, delay)
    return () => clearTimeout(t)
  }, [seen, still, lines, delay])

  const shown = typed && !still ? lines.slice(0, typed.done) : lines
  const next = typed && !still ? lines[typed.done] : undefined
  return (
    <div className="scr" ref={ref} aria-hidden="true">
      {shown.map((l) => <div key={l.text}>{lineView(l)}</div>)}
      {next?.kind === 'cmd' && <div><span className="p">$</span> {next.text.slice(0, typed?.part)}<span className="cur" /></div>}
      {typed && !still && (!next || next.kind !== 'cmd') && <div><span className="p">$</span> <span className="cur" /></div>}
    </div>
  )
}

/** A lab card: its terminal, the tool and month, minutes, the title and who checks it. The card opens the month it belongs to. */
export function LabTile({ lab, index }: { lab: LabCard; index: number }) {
  return (
    <a className="lab" href={`#month-${lab.month}`} style={topicVars(lab.topic)}>
      <Terminal lines={lab.screen} delay={index * 250} />
      <div className="b">
        <p className="tag"><TopicIcon topic={lab.topic} size={20} />{topicName(lab.topic)} · Month {lab.month}<span className="m">{lab.minutes} min</span></p>
        <h3 className="h3">{lab.title}</h3>
        <p className="small">{lab.note}</p>
      </div>
    </a>
  )
}

/* ------------------------------------------------------------------ learners */

type Placement = NonNullable<HomeContent['placements']>['items'][number]

function Learner({ p, again }: { p: Placement; again?: boolean }) {
  return (
    <li className="lc" aria-hidden={again || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ph" src={p.photo} alt="" width={240} height={240} loading="lazy" decoding="async" />
      <div className="b">
        <p className="pk">₹{p.lpa}<small>LPA</small></p>
        <p className="n">{p.name}</p>
        <p className="role">{p.now}</p>
        {p.logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className="co" src={p.logo} alt={again ? '' : p.company} height={17} loading="lazy" decoding="async" />
          : <p className="cot">{p.company}</p>}
      </div>
    </li>
  )
}

/** One row of real learners sliding left (owner, 5 Dec 2026). Pauses on hover and focus, and has a button. The list is repeated once so the loop has no gap. */
export function Marquee({ items, footnote }: { items: Placement[]; footnote: string }) {
  const [paused, setPaused] = useState(false)
  return (
    <div className={`mq-wrap${paused ? ' paused' : ''}`}>
      <div className="mq" tabIndex={0} role="group" aria-label="Learners">
        <ul className="mq-track">
          {items.map((p) => <Learner key={p.name} p={p} />)}
          {items.map((p) => <Learner key={`again-${p.name}`} p={p} again />)}
        </ul>
      </div>
      <div className="wrap mq-ctl">
        <span className="label">{footnote}</span>
        <button type="button" className="link mq-btn" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>{paused ? 'Play sliding' : 'Pause sliding'}</button>
      </div>
    </div>
  )
}

