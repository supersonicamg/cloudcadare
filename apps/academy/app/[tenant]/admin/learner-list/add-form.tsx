'use client'

import { useActionState, useMemo, useRef, useState } from 'react'
import { parseLearnerList } from '@educore/core/accounts'
import { Ico } from '../_components/icons'
import { Msg } from '../_components/ui'
import { addToList, type AddResult } from './actions'

interface Option { id: string; label: string }

const group = (title: string, list: string[]) =>
  list.length ? (
    <li>
      <p><b style={{ color: 'var(--ink)' }}>{title}: {list.length}</b></p>
      <p className="small break-words">{list.slice(0, 8).join(', ')}{list.length > 8 ? ` and ${list.length - 8} more` : ''}</p>
    </li>
  ) : null

export function AddForm({ courses, batches }: { courses: Option[]; batches: Option[] }) {
  const [state, action, pending] = useActionState<AddResult, FormData>(addToList, {})
  const [text, setText] = useState('')
  const file = useRef<HTMLInputElement>(null)
  // The same rules the server uses, so the preview never disagrees with the result.
  const preview = useMemo(() => parseLearnerList(text), [text])
  const flagged = preview.invalid.length + preview.repeats.length

  return (
    <form action={action} className="form">
      <div className="fld">
        <label htmlFor="emails">Emails</label>
        <textarea id="emails" name="emails" rows={6} value={text} onChange={(e) => setText(e.target.value)} required spellCheck={false}
          aria-describedby="emails-hint" placeholder={'anita@example.com\nvikram@example.com, Vikram S'} className="in-t area" />
        <p id="emails-hint" className="hint">One per line, or comma separated. You can paste a column from a spreadsheet, with a name after the email.</p>
      </div>

      <div className="fld">
        <label htmlFor="course_id">Course</label>
        <select id="course_id" name="course_id" required className="in-t">{courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
      </div>
      <div className="fld">
        <label htmlFor="batch_id">Batch <span className="hint">Optional</span></label>
        <select id="batch_id" name="batch_id" className="in-t"><option value="">No batch</option>{batches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select>
        {batches.length > 0 && <p className="hint">Class recordings are shown to their own batch only. With no batch, this person sees none until you choose one.</p>}
      </div>
      <div className="fld">
        <label htmlFor="until">Access until <span className="hint">Optional</span></label>
        <input id="until" name="until" type="date" className="in-t" aria-describedby="until-hint" />
        <p id="until-hint" className="hint">Blank: the batch end plus 6 months. With no batch, access has no end date.</p>
      </div>

      {preview.valid.length + flagged > 0 && (
        <div role="status" className="note-line">
          <Ico n="info" />
          <span>
            <b>Check before adding:</b> {preview.valid.length} will be added and emailed an invite
            {preview.invalid.length > 0 && <>, {preview.invalid.length} look wrong ({preview.invalid.slice(0, 3).join(', ')})</>}
            {preview.repeats.length > 0 && <>, {preview.repeats.length} repeated</>}.
          </span>
        </div>
      )}

      <div className="acts-row">
        <button className="btn" disabled={pending || preview.valid.length === 0}>{pending ? 'Adding…' : 'Add to list'}</button>
        <button type="button" className="btn btn-line" onClick={() => file.current?.click()}>Load a CSV file</button>
        <input ref={file} type="file" accept=".csv,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-label="CSV file with emails"
          onChange={async (e) => { const f = e.target.files?.[0]; if (f && f.size < 200_000) setText(await f.text()); e.target.value = '' }} />
      </div>

      {state.error && <Msg tone="bad">{state.error}</Msg>}
      {state.done && (
        <div role="status" className="note-line">
          <Ico n="check" />
          <div className="stack" style={{ gap: 8 }}>
            <p><b>{state.done.added.length ? `${state.done.added.length} added to the list` : 'Nothing new was added'}</b></p>
            {state.done.added.length > 0 && (
              <p className="small">{state.done.invited ? 'We are emailing each of them a link to sign up.' : 'The invite emails could not be sent. Ask them to sign up with that email.'}</p>
            )}
            <ul className="stack" style={{ gap: 10 }}>
              {group('Already on the list', state.done.existing)}
              {group('Already have access', state.done.hasAccess)}
              {group('Look wrong, not added', state.done.invalid)}
              {group('Repeated in your paste', state.done.repeats)}
            </ul>
          </div>
        </div>
      )}
    </form>
  )
}
