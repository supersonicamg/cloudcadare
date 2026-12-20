'use client'

import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { grantAccess } from './actions'

export function GrantForm({ courses }: { courses: { id: string; title: string }[] }) {
  const [s, onSubmit, pending] = useKeepForm(grantAccess)
  return (
    <form onSubmit={onSubmit} className="form">
      <div className="f2">
        <Field id="email" label="Student’s email"><input id="email" name="email" type="email" required className="in-t" /></Field>
        <Field id="course_id" label="Course">
          <select id="course_id" name="course_id" required className="in-t">{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        </Field>
      </div>
      <p className="hint">Emails are not checked automatically. Confirm who they are first, for example on WhatsApp.</p>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Giving access…' : 'Give access'}</button></div>
    </form>
  )
}
