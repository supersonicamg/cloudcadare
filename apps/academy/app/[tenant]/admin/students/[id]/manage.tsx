'use client'

import { useState } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../../_components/ui'
import { Ico } from '../../_components/icons'
import { changeBatch, changeEnd, giveCourse, saveStudent } from '../actions'

function Result({ state }: { state: { error?: string; message?: string } }) {
  return state.error ? <Msg tone="bad">{state.error}</Msg> : state.message ? <Msg tone="ok">{state.message}</Msg> : null
}

export function EndDateForm({ enrollmentId, until, course }: { enrollmentId: string; until: string; course: string }) {
  const [state, onSubmit, pending] = useKeepForm(changeEnd.bind(null, enrollmentId))
  return (
    <form onSubmit={onSubmit} className="form">
      <div className="fld">
        <label htmlFor={`u-${enrollmentId}`}>Access until <span className="hint">Empty: no end date</span></label>
        <div className="add-row">
          <input id={`u-${enrollmentId}`} name="until" type="date" defaultValue={until} className="in-t sm" />
          <button className="btn btn-line sm" disabled={pending} aria-label={`Save the end date for ${course}`}>{pending ? 'Saving…' : 'Save date'}</button>
        </div>
      </div>
      <Result state={state} />
    </form>
  )
}

export function BatchForm({ courseId, enrollmentId, batchId, batches }: { courseId: string; enrollmentId: string; batchId: string; batches: { id: string; label: string }[] }) {
  const [state, onSubmit, pending] = useKeepForm(changeBatch.bind(null, courseId, enrollmentId))
  return (
    <form onSubmit={onSubmit} className="form">
      <div className="fld">
        <label htmlFor={`b-${enrollmentId}`}>Batch <span className="hint">Decides which class recordings they see</span></label>
        <div className="add-row">
          <select id={`b-${enrollmentId}`} name="batch_id" defaultValue={batchId} className="in-t sm">
            <option value="">No batch</option>{batches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
          <button className="btn btn-line sm" disabled={pending}>{pending ? 'Saving…' : 'Save batch'}</button>
        </div>
      </div>
      <Result state={state} />
    </form>
  )
}

export function GiveCourseForm({ memberId, courses }: { memberId: string; courses: { id: string; label: string }[] }) {
  const [state, onSubmit, pending] = useKeepForm(giveCourse.bind(null, memberId))
  return (
    <form onSubmit={onSubmit} className="form">
      <div className="fld">
        <label htmlFor="give">Give a course</label>
        <div className="add-row">
          <select id="give" name="course_id" required className="in-t sm">{courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
          <button className="btn sm" disabled={pending}>{pending ? 'Adding…' : 'Give course'}</button>
        </div>
      </div>
      <Result state={state} />
    </form>
  )
}

export function DetailsForm({ memberId, name, phone, email }: { memberId: string; name: string; phone: string; email: string }) {
  const [state, onSubmit, pending] = useKeepForm(saveStudent.bind(null, memberId))
  return (
    <form onSubmit={onSubmit} className="form">
      <Field id="name" label="Name" hint="Printed on certificates">
        <input id="name" name="name" defaultValue={name} required minLength={2} maxLength={80} className="in-t" />
      </Field>
      <Field id="phone" label="WhatsApp number" optional>
        <input id="phone" name="phone" type="tel" defaultValue={phone} inputMode="tel" autoComplete="off" className="in-t" placeholder="98765 43210" />
      </Field>
      <p className="small">They sign in with {email}. The email cannot be changed here.</p>
      <Result state={state} />
      <div><button className="btn btn-line sm" disabled={pending}>{pending ? 'Saving…' : 'Save details'}</button></div>
    </form>
  )
}

/** A ready message to send: staff never see or set anyone's password. */
export function CopyMessage({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="stack" style={{ gap: 10 }}>
      <textarea readOnly rows={9} value={text} className="in-t area" aria-label="Message with sign-in steps" onFocus={(e) => e.target.select()} />
      <div className="acts-row">
        <button type="button" className="btn btn-line sm" onClick={async () => {
          try { await navigator.clipboard.writeText(text); setCopied(true) } catch { /* clipboard blocked: the text is on screen to select */ }
        }}><Ico n="copy" />Copy message</button>
        <span className="small" role="status">{copied ? 'Copied.' : ''}</span>
      </div>
    </div>
  )
}
