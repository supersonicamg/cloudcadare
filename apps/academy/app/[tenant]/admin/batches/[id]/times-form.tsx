'use client'

import { useState } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../../_components/ui'
import { addClassTimes } from '../actions'

const DAYS = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['0', 'Sun']] as const

export function TimesForm({ batchId, courseId, start, today }: { batchId: string; courseId: string; start: string; today: string }) {
  const [s, onSubmit, pending] = useKeepForm(addClassTimes.bind(null, batchId, courseId))
  const [count, setCount] = useState('24')
  return (
    <form onSubmit={onSubmit} className="form" style={{ paddingTop: 20 }}>
      <fieldset>
        <legend style={{ fontWeight: 600, color: 'var(--ink)', fontSize: 15 }}>Days</legend>
        <div className="acts-row">
          {DAYS.map(([value, label]) => <label key={value} className="tick-line"><input type="checkbox" name="day" value={value} />{label}</label>)}
        </div>
      </fieldset>
      <div className="f2">
        <Field id="time" label="Starts at (India time)"><input id="time" name="time" type="time" required defaultValue="19:00" className="in-t" /></Field>
        <Field id="minutes" label="Minutes each"><input id="minutes" name="minutes" inputMode="numeric" required defaultValue="90" className="in-t" /></Field>
        <Field id="first" label="From"><input id="first" name="first" type="date" required min={today} defaultValue={start > today ? start : today} className="in-t" /></Field>
        <Field id="count" label="How many classes"><input id="count" name="count" type="number" min={1} max={60} required value={count} onChange={(e) => setCount(e.target.value)} className="in-t" /></Field>
      </div>
      <Field id="title" label="Name of the class"><input id="title" name="title" required minLength={2} maxLength={160} defaultValue="Live class" className="in-t" /></Field>
      <Field id="link" label="Meeting link" hint="Students never see the address. Their Join button opens it during the class."><input id="link" name="link" type="url" required className="in-t" placeholder="https://teams.microsoft.com/…" autoComplete="off" /></Field>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Adding…' : `Add ${count || 0} ${count === '1' ? 'class' : 'classes'}`}</button></div>
    </form>
  )
}
