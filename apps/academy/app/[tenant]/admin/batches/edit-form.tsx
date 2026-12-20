'use client'

import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { updateBatch } from './actions'

export function EditBatchForm({ id, courseId, name, status, start, end, access, takesNew }: {
  id: string; courseId: string; name: string; status: string; start: string; end: string; access: string; takesNew: boolean
}) {
  const [s, onSubmit, pending] = useKeepForm(updateBatch.bind(null, id, courseId))
  return (
    <form onSubmit={onSubmit} className="form">
      <Field id="name" label="Name"><input id="name" name="name" defaultValue={name} required maxLength={80} className="in-t" /></Field>
      <div className="f2">
        <Field id="start" label="First day" optional><input id="start" name="start" type="date" defaultValue={start} className="in-t" /></Field>
        <Field id="end" label="Last day" optional><input id="end" name="end" type="date" defaultValue={end} className="in-t" /></Field>
      </div>
      <Field id="access" label="Access ends" optional hint="For students you add to this batch from now on. Someone with their own date keeps it.">
        <input id="access" name="access" type="date" defaultValue={access} className="in-t" />
      </Field>
      <Field id="status" label="Where it is now">
        <select id="status" name="status" defaultValue={status === 'cancelled' ? 'completed' : status} className="in-t">
          <option value="upcoming">Not started</option><option value="enrolling">Open for joining</option><option value="ongoing">Running</option><option value="completed">Finished</option>
        </select>
      </Field>
      <label className="chk"><input type="checkbox" name="takes_new" defaultChecked={takesNew} />New paying students join this batch</label>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn sm" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  )
}
