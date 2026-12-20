'use client'

import { useActionState } from 'react'
import { SubmitButton } from '@educore/ui/submit-button'
import { buttonOutline, buttonSm, inputSm } from '@/lib/ui'
import { Card, Field } from '../_components/ui'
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
      {s.error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 t-label !text-danger-ink">{s.error}</p>}
      {s.message && <p role="status" className="rounded-xl bg-ok-bg px-4 py-3 t-label !text-ok-ink">{s.message}</p>}
    </>
  )
}

export function RecordingsPanel({ courseId, months, batches, target, missing }: RecordingsPanelProps) {
  const [checked, check, checking] = useActionState<RecordingsState, FormData>(checkRecordings, {})
  const [saved, save, saving] = useActionState<RecordingsState, FormData>(saveRecordings.bind(null, courseId), {})
  const month = months.find((m) => m.id === target?.sectionId)

  const choose = (
    <form action={save} className="grid max-w-xl gap-3">
      <Field id="section_id" label="New recordings go into">
        <select id="section_id" name="section_id" key={target?.sectionId ?? 'none'} defaultValue={target?.sectionId ?? months.at(-1)?.id} className={inputSm}>
          {months.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </Field>
      {batches.length > 0 && (
        <Field id="batch_id" label="They belong to" hint="Only this batch will see them. With no batch chosen, no student sees them until you add them to one.">
          <select id="batch_id" name="batch_id" key={target?.batchId ?? 'none'} defaultValue={target?.batchId ?? ''} className={inputSm}>
            <option value="">No batch yet</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
      )}
      <label className="flex min-h-11 items-center gap-3 t-label !text-fg">
        <input type="checkbox" name="include_old" className="h-5 w-5" /> Also bring in recordings that are already in SharePoint
      </label>
      <Result s={saved} />
      <div><button className={buttonSm} disabled={saving} aria-busy={saving}>{saving ? 'Saving…' : target ? 'Save' : 'Turn on'}</button></div>
    </form>
  )

  return (
    <Card title="Class recordings from SharePoint"
      lead={target ? `New ones become topics in ${month?.name ?? 'a month that was deleted'}. Students see a topic only after you press Show.` : 'Bring new class recordings in by themselves. Each becomes a topic that stays hidden until you press Show.'}>
      {missing.length > 0 ? (
        <p className="rounded-xl bg-tint-2 px-4 py-3 t-label !text-fg">Settings still missing on the server: {missing.join(', ')}.</p>
      ) : !months.length ? (
        <p className="t-body">Add a month first.</p>
      ) : !target ? choose : (
        <div className="grid gap-4">
          <form action={check}>
            <button className={buttonSm} disabled={checking} aria-busy={checking}>{checking ? 'Checking SharePoint…' : 'Check now'}</button>
          </form>
          <Result s={checked} />
          <details>
            <summary className="min-h-11 cursor-pointer content-center t-label !text-primary">Change month or turn off</summary>
            <div className="mt-3 grid gap-4">
              {choose}
              <form action={stopRecordings}><SubmitButton className={buttonOutline} busyLabel="Turning off…">Turn off</SubmitButton></form>
            </div>
          </details>
        </div>
      )}
    </Card>
  )
}
