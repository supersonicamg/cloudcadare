'use client'

import { useState } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { createBatch } from './actions'

const sixMonthsOn = (day: string) => {
  if (!day) return ''
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + 6)
  return d.toISOString().slice(0, 10)
}

export function NewBatchForm({ courses, batches }: {
  courses: { id: string; title: string }[]
  batches: { id: string; name: string; courseIds: string[] }[]
}) {
  const [s, onSubmit, pending] = useKeepForm(createBatch)
  const [course, setCourse] = useState(courses[0]?.id ?? '')
  const [access, setAccess] = useState('')
  const [touched, setTouched] = useState(false)
  const [from, setFrom] = useState('')
  const earlier = batches.filter((b) => b.courseIds.includes(course))
  return (
    <form onSubmit={onSubmit} className="form" style={{ paddingTop: 20 }}>
      {courses.length > 1 ? (
        <Field id="course_id" label="Course">
          <select id="course_id" name="course_id" value={course} onChange={(e) => { setCourse(e.target.value); setFrom('') }} className="in-t">
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </Field>
      ) : <input type="hidden" name="course_id" value={course} />}
      <Field id="name" label="Name"><input id="name" name="name" required maxLength={80} placeholder="CEAP Batch 5" className="in-t" autoFocus /></Field>
      <div className="f2">
        <Field id="start" label="First day" optional><input id="start" name="start" type="date" className="in-t" /></Field>
        <Field id="end" label="Last day" optional>
          <input id="end" name="end" type="date" className="in-t" onChange={(e) => { if (!touched) setAccess(sixMonthsOn(e.target.value)) }} />
        </Field>
      </div>
      <Field id="access" label="Access ends" optional hint="For everyone you add to this batch. Filled in as 6 months after the last day.">
        <input id="access" name="access" type="date" className="in-t" value={access} onChange={(e) => { setAccess(e.target.value); setTouched(true) }} />
      </Field>
      <label className="chk"><input type="checkbox" name="takes_new" defaultChecked />New paying students join this batch</label>
      {earlier.length > 0 ? (
        <Field id="copy" label="Start with" hint={from ? 'Copied sessions stay hidden until you show them. Videos are not uploaded again.' : undefined}>
          <select id="copy" name="copy" value={from} onChange={(e) => setFrom(e.target.value)} className="in-t">
            <option value="">Nothing yet</option>
            {earlier.map((b) => <option key={b.id} value={b.id}>Sessions and files from {b.name}</option>)}
          </select>
        </Field>
      ) : (
        <label className="chk"><input type="checkbox" name="take" defaultChecked />Put the current students and class recordings in this batch</label>
      )}
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Creating…' : 'Create batch'}</button></div>
    </form>
  )
}
