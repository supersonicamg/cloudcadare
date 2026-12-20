'use client'

import { useActionState } from 'react'
import { SubmitButton } from '@educore/ui/submit-button'
import { Card, Field, Msg } from '../_components/ui'
import { checkRecordings, saveRecordings, stopRecordings, type RecordingsState } from './recordings-actions'

export interface RecordingsPanelProps {
  courseId: string
  months: { id: string; name: string }[]
  /** The course's batches. Empty: the course is not split into batches. */
  batches: { id: string; name: string }[]
  /** Where new recordings go now; null when this course does not receive them. */
  target: { sectionId: string; since: string | null; batchId: string | null } | null
  /** Settings not filled in on the server yet. */
  missing: string[]
}

function Result({ s }: { s: RecordingsState }) {
  return (
    <>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
    </>
  )
}

export function RecordingsPanel({ courseId, months, batches, target, missing }: RecordingsPanelProps) {
  const [checked, check, checking] = useActionState<RecordingsState, FormData>(checkRecordings, {})
  const [saved, save, saving] = useActionState<RecordingsState, FormData>(saveRecordings.bind(null, courseId), {})
  const month = months.find((m) => m.id === target?.sectionId)

  const choose = (
    <form action={save} className="form" style={{ gap: 12, maxWidth: 560 }}>
      <Field id="section_id" label="New recordings go into">
        <select id="section_id" name="section_id" key={target?.sectionId ?? 'none'} defaultValue={target?.sectionId ?? months.at(-1)?.id} className="in-t sm">
          {months.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </Field>
      {batches.length > 0 && (
        <Field id="batch_id" label="They belong to" hint="Only this batch will see them. With no batch chosen, no student sees them until you add them to one.">
          <select id="batch_id" name="batch_id" key={target?.batchId ?? 'none'} defaultValue={target?.batchId ?? ''} className="in-t sm">
            <option value="">No batch yet</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
      )}
      <label className="chk">
        <input type="checkbox" name="include_old" /> <span>Also bring in recordings that are already in SharePoint</span>
      </label>
      <Result s={saved} />
      <div><button className="btn btn-line sm" disabled={saving} aria-busy={saving}>{saving ? 'Saving…' : target ? 'Save' : 'Turn on'}</button></div>
    </form>
  )

  return (
    <Card title="Class recordings from SharePoint"
      lead={target ? `New ones become topics in ${month?.name ?? 'a month that was deleted'}. Students see a topic only after you press Show.` : 'Bring new class recordings in by themselves. Each becomes a topic that stays hidden until you press Show.'}>
      {missing.length > 0 ? (
        <p className="msg info">Settings still missing on the server: {missing.join(', ')}.</p>
      ) : !months.length ? (
        <p className="tl-empty">Add a month first.</p>
      ) : !target ? choose : (
        <div className="stack" style={{ gap: 12 }}>
          <form action={check}>
            <button className="btn btn-line sm" disabled={checking} aria-busy={checking}>{checking ? 'Checking SharePoint…' : 'Check now'}</button>
          </form>
          <Result s={checked} />
          <details className="disc">
            <summary>Change month or turn off</summary>
            <div className="stack" style={{ gap: 12, marginTop: 12 }}>
              {choose}
              <form action={stopRecordings}><SubmitButton className="btn btn-line sm" busyLabel="Turning off…">Turn off</SubmitButton></form>
            </div>
          </details>
        </div>
      )}
    </Card>
  )
}
