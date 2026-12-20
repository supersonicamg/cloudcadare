'use client'

import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { updateBatch } from './actions'

export function EditBatchForm({ id, name, status, start, end }: { id: string; name: string; status: string; start: string; end: string }) {
  const [s, onSubmit, pending] = useKeepForm(updateBatch.bind(null, id))
  return (
    <form onSubmit={onSubmit} className="form">
      <div className="f2">
        <Field id="name" label="Name"><input id="name" name="name" defaultValue={name} required maxLength={80} className="in-t" /></Field>
        <Field id="status" label="Where it is now">
          <select id="status" name="status" defaultValue={status === 'cancelled' ? 'completed' : status} className="in-t">
            <option value="upcoming">Not started</option><option value="enrolling">Open for joining</option><option value="ongoing">Running</option><option value="completed">Finished</option>
          </select>
        </Field>
        <Field id="start" label="First day" optional><input id="start" name="start" type="date" defaultValue={start} className="in-t" /></Field>
        <Field id="end" label="Last day" optional hint="New students added by email keep access for some months after this day."><input id="end" name="end" type="date" defaultValue={end} className="in-t" /></Field>
      </div>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save batch'}</button></div>
    </form>
  )
}
