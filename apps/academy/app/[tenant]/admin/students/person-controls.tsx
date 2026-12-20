'use client'

import { useState, useTransition } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { fixInviteEmail, giveAccess, saveStudent, setBatch, setInviteBatch, setUntil } from './actions'

export interface Option { id: string; label: string }

/** A value that saves as soon as it is chosen, and says so beside itself. */
export function BatchPick({ courseId, enrollmentId, inviteId, value, options, label }: {
  courseId: string; enrollmentId?: string; inviteId?: string; value: string; options: Option[]; label: string
}) {
  const [pending, start] = useTransition()
  const [now, setNow] = useState(value)
  const [said, setSaid] = useState<{ error?: string; message?: string }>({})
  return (
    <span className="act">
      <select className="sel" aria-label={label} value={now} disabled={pending} onChange={(e) => {
        const next = e.target.value
        setNow(next)
        start(async () => {
          const r = enrollmentId ? await setBatch(courseId, enrollmentId, next) : await setInviteBatch(courseId, inviteId!, next)
          if (r.error) setNow(value)
          setSaid(r)
        })
      }}>
        <option value="">No batch</option>
        {options.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
      </select>
      {pending ? <span className="said">Saving…</span> : said.error ? <span role="alert" className="said bad">{said.error}</span> : said.message ? <span role="status" className="said">{said.message}</span> : null}
    </span>
  )
}

export function UntilPick({ enrollmentId, value, label }: { enrollmentId: string; value: string; label: string }) {
  const [pending, start] = useTransition()
  const [day, setDay] = useState(value)
  const [saved, setSaved] = useState(value)
  const [said, setSaid] = useState<{ error?: string; message?: string }>({})
  return (
    <span className="act">
      <input type="date" className="in-t sm" style={{ width: 'auto' }} aria-label={label} value={day} onChange={(e) => { setDay(e.target.value); setSaid({}) }} />
      {day !== saved && (
        <button type="button" className="btn sm" disabled={pending} onClick={() => start(async () => {
          const r = await setUntil(enrollmentId, day)
          if (!r.error) setSaved(day)
          setSaid(r)
        })}>{pending ? 'Saving…' : day ? 'Save date' : 'Remove end date'}</button>
      )}
      {said.error ? <span role="alert" className="said bad">{said.error}</span> : said.message ? <span role="status" className="said">{said.message}</span> : null}
    </span>
  )
}

export function GiveForm({ memberId, courses, batches, first }: { memberId: string; courses: Option[]; batches: (Option & { courseIds: string[]; until: string })[]; first: string }) {
  const [state, onSubmit, pending] = useKeepForm(giveAccess.bind(null, memberId))
  const [course, setCourse] = useState(courses[0]?.id ?? '')
  const offer = batches.filter((b) => b.courseIds.includes(course))
  const [batch, setBatchId] = useState(offer.find((b) => b.id === first)?.id ?? offer[0]?.id ?? '')
  const until = batches.find((b) => b.id === batch)?.until ?? ''
  const name = courses.find((c) => c.id === course)?.label ?? 'the course'
  return (
    <form onSubmit={onSubmit} className="form" style={{ gap: 12 }}>
      {courses.length > 1 ? (
        <select name="course_id" className="sel f" aria-label="Course" value={course} onChange={(e) => { setCourse(e.target.value); setBatchId('') }}>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      ) : <input type="hidden" name="course_id" value={course} />}
      <div className="add-row">
        {offer.length > 0 && (
          <select name="batch_id" className="sel" aria-label="Batch" value={batch} onChange={(e) => setBatchId(e.target.value)}>
            <option value="">No batch</option>
            {offer.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
        )}
        <label className="act"><span className="small">until</span><input key={batch} type="date" name="until" defaultValue={until} className="in-t sm" style={{ width: 'auto' }} /></label>
      </div>
      {state.error && <Msg tone="bad">{state.error}</Msg>}
      <div><button className="btn sm" disabled={pending}>{pending ? 'Giving access…' : `Give access to ${name}`}</button></div>
    </form>
  )
}

export function DetailsForm({ memberId, name, phone, email }: { memberId: string; name: string; phone: string; email: string }) {
  const [state, onSubmit, pending] = useKeepForm(saveStudent.bind(null, memberId))
  return (
    <form onSubmit={onSubmit} className="form" style={{ gap: 14 }}>
      <Field id="p-name" label="Name" hint="Printed on certificates">
        <input id="p-name" name="name" defaultValue={name} required minLength={2} maxLength={80} className="in-t" />
      </Field>
      <Field id="p-phone" label="WhatsApp number" optional>
        <input id="p-phone" name="phone" type="tel" defaultValue={phone} inputMode="tel" autoComplete="off" className="in-t" placeholder="98765 43210" />
      </Field>
      <p className="small">They sign in with {email}. The email cannot be changed here.</p>
      {state.error ? <Msg tone="bad">{state.error}</Msg> : state.message ? <Msg tone="ok">{state.message}</Msg> : null}
      <div><button className="btn btn-line sm" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  )
}

/** A mistyped address is put right where the problem shows. */
export function FixEmailForm({ inviteId, email }: { inviteId: string; email: string }) {
  const [state, onSubmit, pending] = useKeepForm(fixInviteEmail.bind(null, inviteId))
  return (
    <form onSubmit={onSubmit} className="form" style={{ gap: 10 }}>
      <Field id="fix-email" label="The right email address" hint={`The invite to ${email} is removed.`}>
        <input id="fix-email" name="email" type="email" required autoComplete="off" defaultValue={email} className="in-t" />
      </Field>
      {state.error ? <Msg tone="bad">{state.error}</Msg> : state.message ? <Msg tone="ok">{state.message}</Msg> : null}
      <div><button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Sending…' : 'Invite this address instead'}</button></div>
    </form>
  )
}
