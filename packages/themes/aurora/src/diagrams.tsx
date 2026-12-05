'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { MonthDrawing } from '@educore/ui/theme'
import { TopicIcon } from './topics'

// The four month drawings of the hero's story card (plan/15 §10.3, §11). Made in code, never generated images, because
// an image cannot show an exact claim. Each drawing is built in steps: `k` is how many steps have happened, and the
// drawing carries the classes s1..sk, so the CSS can show each step. At the last step every drawing reads on its own
// (reduced motion, screenshots, no JavaScript). All words and figures come from the content (`MonthDrawing`).

/** When each step lands, in ms after the slide opens. The last one is early enough that nothing sits still for long. */
const AT: Record<MonthDrawing['kind'], number[]> = {
  clouds: [100, 650, 1300, 1650, 2300],
  bill: [250, 900, 1500, 2100, 2750],
  pipeline: [200, 750, 1300, 1850, 2450],
  review: [300, 780, 1260, 1740, 2220, 2700],
}
export const stepTimes = (d: MonthDrawing) => AT[d.kind]
/** Past the last step: every step shown. */
export const ALL_STEPS = 99

const inr = (n: number) => '₹' + n.toLocaleString('en-IN')
const steps = (k: number) => Array.from({ length: Math.min(k, 6) }, (_, i) => `s${i + 1}`).join(' ')

/** A number that counts down to a new value (never up: a restart jumps back at once). */
function useCountTo(value: number) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    if (value >= start || matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return }
    const t0 = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 650)
      const v = Math.round((start - (start - value) * (1 - Math.pow(1 - k, 3))) / 100) * 100
      from.current = k >= 1 ? value : v
      setShown(k >= 1 ? value : v)
      if (k < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return shown
}

const CLOUD_X = [80, 200, 320]
const CLOUD_PATHS = CLOUD_X.map((x) => `M${x} 76 C${x} 122 200 108 200 150`)
const CLOUDS = ['aws', 'azure', 'gcp'] as const

function Clouds({ k }: { k: number }) {
  return (
    <svg className={`vz vz-c ${steps(k)}`} viewBox="0 0 400 200" role="img" aria-label="AWS, Azure and Google Cloud joining into one live app">
      {CLOUD_PATHS.map((d, i) => <path key={d} d={d} style={{ '--i': i } as CSSProperties} />)}
      {CLOUD_PATHS.map((d, i) => <circle key={d} className="pk" r={5} style={{ offsetPath: `path('${d}')`, '--i': i } as CSSProperties} />)}
      {CLOUDS.map((c, i) => (
        <g key={c} className="coin" style={{ '--i': i } as CSSProperties}>
          <circle className="bg" cx={CLOUD_X[i]} cy={44} r={32} />
          <use href={`#lg-${c}`} x={CLOUD_X[i]! - 18} y={26} width={36} height={36} />
        </g>
      ))}
      <g className="app"><rect className="box" x={125} y={150} width={150} height={44} rx={12} /><text x={200} y={178} textAnchor="middle">Your app</text></g>
      <g className="live"><rect x={288} y={158} width={72} height={28} rx={14} /><circle cx={304} cy={172} r={5} /><text x={316} y={177}>Live</text></g>
    </svg>
  )
}

function Bill({ d, k }: { d: Extract<MonthDrawing, { kind: 'bill' }>; k: number }) {
  const cut = (i: number) => d.cuts[i]?.amount ?? 0
  const after = [d.total, d.total - cut(0), d.total - cut(0) - cut(1)] as const
  const target = k >= 4 ? after[2] : k >= 2 ? after[1] : after[0]
  const shown = useCountTo(target)
  const saving = cut(0) + cut(1)
  const bar = { '--w1': `${(after[1] / d.total) * 100}%`, '--w2': `${(after[2] / d.total) * 100}%` } as CSSProperties
  return (
    <div className={`vz vz-b ${steps(k)}`} style={bar} role="img" aria-label={`${d.title}: cut from ${inr(d.total)} to ${inr(after[2])}`}>
      <p className="tot"><span>{d.title}</span><b>{inr(shown)}</b></p>
      <span className="bar"><i /></span>
      <ul>{d.cuts.slice(0, 2).map((c) => <li key={c.label}><span>{c.label}</span><b>−{inr(c.amount)}</b></li>)}</ul>
      <p className="save">You save {inr(saving)} a month</p>
    </div>
  )
}

const PIPE = [['cicd', 'Push'], ['docker', 'Package'], ['terraform', 'Build'], ['kubernetes', 'Run']] as const

function Pipeline({ k }: { k: number }) {
  return (
    <div className={`vz vz-p ${steps(k)}`} role="img" aria-label="Code goes from a push through Docker and Terraform to Kubernetes">
      <span className="line"><b /></span>
      {PIPE.map(([t, label], i) => <div key={t} className={`nd n${i + 1}`}><span><TopicIcon topic={t} size={30} /></span><small>{label}</small></div>)}
      <p className="ok">✓ 4 of 4 pods ready</p>
    </div>
  )
}

function Review({ d, k }: { d: Extract<MonthDrawing, { kind: 'review' }>; k: number }) {
  return (
    <ul className={`vz vz-r ${steps(k)}`} aria-label={d.checks.join(', ')}>
      {d.checks.map((c, i) => <li key={c} className={i < k ? 'on' : undefined}><i />{c}</li>)}
      <li className="ready">{d.done}</li>
    </ul>
  )
}

export function Drawing({ d, k }: { d: MonthDrawing; k: number }) {
  switch (d.kind) {
    case 'clouds': return <Clouds k={k} />
    case 'bill': return <Bill d={d} k={k} />
    case 'pipeline': return <Pipeline k={k} />
    case 'review': return <Review d={d} k={k} />
  }
}
