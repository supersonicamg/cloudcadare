'use client'

import { useMemo, useRef, useState } from 'react'
import { parseLearnerList } from '@educore/core/accounts'
import { useActionState } from 'react'
import { Ico } from '../../_components/icons'
import { Msg } from '../../_components/ui'
import { addStudents, type AddResult } from '../actions'

interface Option { id: string; label: string }

const group = (title: string, list: string[]) =>
  list.length ? (
    <li>
      <p><b style={{ color: 'var(--ink)' }}>{title}: {list.length}</b></p>
      <p className="small break-words">{list.slice(0, 8).join(', ')}{list.length > 8 ? ` and ${list.length - 8} more` : ''}</p>
    </li>
  ) : null

export function AddForm({ courses, batches, email = '' }: { courses: Option[]; batches: (Option & { courseIds: string[] })[]; email?: string }) {
  const [state, action, pending] = useActionState<AddResult, FormData>(addStudents, {})
  const [text, setText] = useState(email)
  const [course, setCourse] = useState(courses[0]?.id ?? '')
  const file = useRef<HTMLInputElement>(null)
  // The same rules the server uses, so the preview never disagrees with the result.
  const preview = useMemo(() => parseLearnerList(text), [text])
  const flagged = preview.invalid.length + preview.repeats.length
  const own = batches.filter((b) => b.courseIds.includes(course))
  const done = state.done

  return (
    <form action={action} className="form">
      <div className="fld">
        <label htmlFor="emails">1. Who? <span className="hint">One email, or a whole list</span></label>
        <textarea id="emails" name="emails" rows={6} value={text} onChange={(e) => setText(e.target.value)} required spellCheck={false}
          aria-describedby="emails-hint" placeholder={'anita@example.com\nvikram@example.com, Vikram S'} className="in-t area" />
        <p id="emails-hint" className="hint">One per line, or comma separated. You can paste a column from a spreadsheet, with a name after the email.</p>
        <div>
          <button type="button" className="link" onClick={() => file.current?.click()}><Ico n="up" />Load them from a CSV file</button>
          <input ref={file} type="file" accept=".csv,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-label="CSV file with emails"
            onChange={async (e) => { const f = e.target.files?.[0]; if (f && f.size < 200_000) setText(await f.text()); e.target.value = '' }} />
        </div>
      </div>

      <div className="f2">
        <div className="fld" style={{ alignContent: 'start' }}>
          <label htmlFor="course_id">2. Which course?</label>
          <select id="course_id" name="course_id" required className="in-t" value={course} onChange={(e) => setCourse(e.target.value)}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        {own.length > 0 && (
          <div className="fld" style={{ alignContent: 'start' }}>
            <label htmlFor="batch_id">Batch <span className="hint">Optional</span></label>
            <select key={course} id="batch_id" name="batch_id" className="in-t"><option value="">No batch yet</option>{own.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select>
            <p className="hint">Class recordings are shown to their own batch only.</p>
          </div>
        )}
        <div className="fld" style={{ alignContent: 'start' }}>
          <label htmlFor="until">Access until <span className="hint">Optional</span></label>
          <input id="until" name="until" type="date" className="in-t" aria-describedby="until-hint" />
          <p id="until-hint" className="hint">Empty: the usual length for the course or batch.</p>
        </div>
      </div>

      {preview.valid.length + flagged > 0 && (
        <div role="status" className="note-line">
          <Ico n="info" />
          <span>
            <b>{preview.valid.length} {preview.valid.length === 1 ? 'person' : 'people'} ready.</b> Signed up already: the course opens at once. Not signed up: we email them a link.
            {preview.invalid.length > 0 && <> {preview.invalid.length} look wrong ({preview.invalid.slice(0, 3).join(', ')}).</>}
            {preview.repeats.length > 0 && <> {preview.repeats.length} repeated.</>}
          </span>
        </div>
      )}

      {state.error && <Msg tone="bad">{state.error}</Msg>}
      {done && (
        <div role="status" className="note-line">
          <Ico n="check" />
          <div className="stack" style={{ gap: 8 }}>
            <p><b>{done.given.length + done.invited.length ? 'Done' : 'Nothing new was added'}</b></p>
            {done.invited.length > 0 && !done.mailed && <p className="small">The invite emails could not be sent. Ask them to sign up with that email.</p>}
            <ul className="stack" style={{ gap: 10 }}>
              {group('Course opened now', done.given)}
              {group(done.mailed ? 'Invited by email' : 'Added to the invite list', done.invited)}
              {group('Already had the course', done.alreadyHad)}
              {group('Already invited', done.alreadyInvited)}
              {group('Suspended, not added', done.suspended)}
              {group('Could not be added', done.failed)}
              {group('Look wrong, not added', done.invalid)}
              {group('Repeated in your list', done.repeats)}
            </ul>
          </div>
        </div>
      )}

      <div><button className="btn" disabled={pending || preview.valid.length === 0} aria-busy={pending}>{pending ? 'Adding…' : preview.valid.length > 1 ? `Add ${preview.valid.length} students` : 'Add student'}</button></div>
    </form>
  )
}
