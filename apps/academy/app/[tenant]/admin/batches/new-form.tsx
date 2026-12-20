'use client'

import { useState } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { buttonSm, inputSm } from '@/lib/ui'
import { Check, Field } from '../_components/ui'
import { createBatch } from './actions'

export function NewBatchForm({ courses, unused }: {
  courses: { id: string; title: string; hasBatch: boolean }[]
  /** Batches that no course uses yet. */
  unused: { id: string; name: string }[]
}) {
  const [s, onSubmit, pending] = useKeepForm(createBatch)
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '')
  const [existing, setExisting] = useState('')
  const first = !courses.find((c) => c.id === courseId)?.hasBatch
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Field id="course_id" label="Course">
        <select id="course_id" name="course_id" required value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputSm}>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </Field>
      {unused.length > 0 && (
        <Field id="existing" label="Batch">
          <select id="existing" name="existing" value={existing} onChange={(e) => setExisting(e.target.value)} className={inputSm}>
            <option value="">Make a new one</option>
            {unused.map((b) => <option key={b.id} value={b.id}>Use “{b.name}”</option>)}
          </select>
        </Field>
      )}
      {!existing && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="name" label="Batch name"><input id="name" name="name" required maxLength={80} placeholder="January 2027 batch" className={inputSm} /></Field>
          <Field id="start" label="Starts on" optional><input id="start" name="start" type="date" className={inputSm} /></Field>
        </div>
      )}
      {first && (
        <Check name="take" defaultChecked title="Put the current students and recordings in this batch"
          hint="Keep this ticked if they belong to it. Unticked, students see no class recordings until you add both to a batch." />
      )}
      {s.error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 t-label !text-danger-ink">{s.error}</p>}
      {s.saved && <p role="status" className="rounded-xl bg-ok-bg px-4 py-3 t-label !text-ok-ink">{s.message}</p>}
      <div><button className={buttonSm} disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Create batch'}</button></div>
    </form>
  )
}
