'use client'

import { useEffect, useState } from 'react'
import type { AboutContent } from '@educore/ui/theme'

// The one moving part of the About page that needs the browser: the hero's goal card (plan/15 §9). Same rule as every part of the
// home page: the server renders the FINAL state (so the page reads with no JavaScript and for reduced motion); once the browser has
// hydrated and motion is allowed, the drawing restarts from nothing and builds itself once. It does not loop; a replay button plays it
// again. The numbers and the timeline use `Seen` and `CountUp` from home-client.tsx.

const STILL = '(prefers-reduced-motion: reduce)'
/** Past the last step: every step shown. */
const ALL = 99
/** When each step lands, in ms after the card is first drawn: pillars, plank 1, plank 2, plank 3, the learner crosses, the green pill. */
const AT = [100, 650, 1250, 1850, 2600, 4400]

const classes = (k: number) => Array.from({ length: Math.min(k, AT.length) }, (_, i) => `s${i + 1}`).join(' ')
const Flag = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V4h11l-1.5 4L15 12H4" /></svg>
const Replay = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>

/**
 * "From knowing it to doing it": theory on the left, the job on the right, a gap between them. Three planks (real labs, mentor
 * checks, mock interviews) land one after the other and build the bridge; then the learner walks across and a green pill says
 * they are ready. The legend under the drawing lights up in step with the planks. All words come from the content.
 */
export function GoalCard({ g }: { g: AboutContent['hero']['goal'] }) {
  const [k, setK] = useState(ALL)
  const [tick, setTick] = useState(0)
  const [still, setStill] = useState(true) // until the browser says motion is fine, show the finished drawing and no button

  useEffect(() => { setStill(matchMedia(STILL).matches) }, [])
  useEffect(() => {
    if (still) { setK(ALL); return }
    setK(0)
    const timers = AT.map((t, n) => setTimeout(() => setK(n + 1), t))
    return () => timers.forEach(clearTimeout)
  }, [still, tick])

  return (
    <div className={`ab-card ${classes(k)}`} role="group" aria-label={g.label}>
      <div className="sh">
        <div>
          <p className="mo">{g.label}</p>
          <h2 className="h3 st-title">{g.title}</h2>
        </div>
        {!still && <button type="button" className="pp ab-replay" aria-label="Replay the drawing" onClick={() => setTick((t) => t + 1)}><Replay /></button>}
      </div>
      <div className="vzw">
        <svg className="vz vz-br" viewBox="0 40 440 150" role="img" aria-label={`A bridge made of ${g.steps.join(', ').toLowerCase()} takes a learner from ${g.theory.toLowerCase()} to ${g.job.toLowerCase()}`}>
          <path className="gap" d="M104 101H336" />
          <text className="gaptx" x="220" y="84" textAnchor="middle">{g.gap}</text>
          <g className="pop"><rect x="0" y="100" width="100" height="90" rx="12" fill="#EEF1F7" stroke="#DCE4F5" strokeWidth="1.5" /><text x="50" y="152" textAnchor="middle">{g.theory}</text></g>
          <g className="pop"><rect x="340" y="100" width="100" height="90" rx="12" fill="#0C1226" /><text className="w" x="390" y="152" textAnchor="middle">{g.job}</text></g>
          {[0, 1, 2].map((i) => (
            <g key={i} className={`pl pl${i + 1}`}><rect x={100 + i * 80} y="100" width="80" height="24" /><text className="w" x={140 + i * 80} y="117" textAnchor="middle">{i + 1}</text></g>
          ))}
          <g className="wk"><circle cx="50" cy="88" r="11" fill="#0C1226" stroke="#fff" strokeWidth="3" /></g>
          <g className="ready"><rect x="270" y="44" width="170" height="30" rx="15" /><circle cx="288" cy="59" r="5" /><text x="300" y="64">{g.ready}</text></g>
        </svg>
      </div>
      <ol className="ab-legend">
        {g.steps.map((t, i) => <li key={t} className={`l${i + 1}`}><i aria-hidden="true">{i + 1}</i>{t}</li>)}
      </ol>
      <p className="you"><Flag /><span>{g.line}</span></p>
    </div>
  )
}
