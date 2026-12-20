'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../../_components/ui'
import { addClass, updateClass } from './actions'

export interface ClassValues { id: string; title: string; course: string; batch: string; date: string; time: string; minutes: number; link: string }

export function ClassForm({ courses, batches, today, edit }: {
  /** The class being changed. Without it, a new one is added. */
  edit?: ClassValues
  courses: { id: string; title: string }[]
  /** Batches of each course. Empty when the academy does not use batches. */
  batches: { id: string; name: string; courseId: string }[]
  today: string
}) {
  const [s, onSubmit, pending] = useKeepForm(edit ? updateClass.bind(null, edit.id) : addClass)
  const [course, setCourse] = useState(edit?.course ?? courses[0]?.id ?? '')
  const own = batches.filter((b) => b.courseId === course)
  return (
    <form onSubmit={onSubmit} className="form">
      <div className="f2">
        <Field id="title" label="Name of the class"><input id="title" name="title" required minLength={2} maxLength={160} defaultValue={edit?.title} className="in-t" placeholder="Savings Plans in practice" autoComplete="off" /></Field>
        <Field id="course_id" label="Course">
          <select id="course_id" name="course_id" required className="in-t" value={course} onChange={(e) => setCourse(e.target.value)}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </Field>
        <Field id="date" label="Date"><input id="date" name="date" type="date" required min={today} defaultValue={edit?.date} className="in-t" /></Field>
        <Field id="time" label="Starts at (India time)"><input id="time" name="time" type="time" required defaultValue={edit?.time} className="in-t" /></Field>
        <Field id="minutes" label="Length in minutes"><input id="minutes" name="minutes" inputMode="numeric" required defaultValue={edit?.minutes ?? 90} className="in-t" /></Field>
        {own.length > 0 && (
          <Field id="batch_id" label="Batch">
            <select key={course} id="batch_id" name="batch_id" defaultValue={edit?.batch} className="in-t"><option value="">Everyone in the course</option>{own.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </Field>
        )}
        {!edit && (
          <Field id="weeks" label="How many weeks" hint="1 is a single class. 12 puts it on the same day and time for 12 weeks.">
            <input id="weeks" name="weeks" type="number" min={1} max={30} defaultValue={1} required className="in-t" />
          </Field>
        )}
      </div>
      <Field id="link" label="Meeting link" hint="Students never see the address. Their Join button opens it during the class."><input id="link" name="link" type="url" required defaultValue={edit?.link} className="in-t" placeholder="https://teams.microsoft.com/…" autoComplete="off" /></Field>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">{s.message}</Msg>}
      <div className="acts-row">
        <button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : edit ? 'Save changes' : 'Save class'}</button>
        <Link className="link" href="/admin/students/classes">{s.saved ? 'Done' : 'Close'}</Link>
      </div>
    </form>
  )
}
