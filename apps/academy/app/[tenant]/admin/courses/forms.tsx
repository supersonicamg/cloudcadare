'use client'

import { useActionState, type ReactNode } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Card, Check, Chip, Field, Msg, PageHeader } from '../_components/ui'
import { Ico } from '../_components/icons'
import { addLesson, addSection, createCourse, renameSection, setCoursePrice, updateCourse, type FormState } from './actions'

const KINDS = [
  ['course', 'Course'], ['live_program', 'Live program'], ['material_pack', 'Study material pack'], ['test_series', 'Test series'],
] as const

function Status({ s, done = 'Saved.' }: { s: FormState; done?: string }) {
  if (s.error) return <Msg tone="bad">{s.error}</Msg>
  if (s.saved) return <Msg tone="ok">{done}</Msg>
  return null
}

/** The page's title block, given by the page so that the form can put its save button beside the title. */
export interface Head { title: string; crumbs: { label: string; href?: string }[]; lead: ReactNode; tabs: ReactNode }

/** A name and a type. Creates a draft and opens it. */
export function CreateCourseForm() {
  const [s, action, pending] = useActionState<FormState, FormData>(createCourse, {})
  return (
    <form action={action} className="form" style={{ maxWidth: 560 }}>
      <Field id="title" label="Course name"><input id="title" name="title" required className="in-t" /></Field>
      <Field id="kind" label="Type"><select id="kind" name="kind" className="in-t">{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Status s={s} />
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Creating…' : 'Create course'}</button></div>
    </form>
  )
}

export interface CourseFormValues {
  title: string; subtitle: string | null; summary: string | null; level: string; deliveryMode: string
  estimatedMinutes: number | null; outcomes: string[]; requirements: string[]; openEnrolment: boolean; sequential: boolean; certificate: boolean | null
}

export function EditCourseForm({ id, v, head }: { id: string; v: CourseFormValues; head: Head }) {
  const [s, onSubmit, pending] = useKeepForm(updateCourse.bind(null, id))
  return (
    <form onSubmit={onSubmit}>
      <PageHeader title={head.title} crumbs={head.crumbs} lead={head.lead}>
        <button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save details'}</button>
      </PageHeader>
      {head.tabs}
      <div className="stack">
        <Status s={s} />
        <div className="cols c2">
          <Card title="About this course" lead="Shown to people before they join.">
            <div className="form">
              <Field id="title" label="Course name"><input id="title" name="title" defaultValue={v.title} required className="in-t" /></Field>
              <Field id="subtitle" label="One-line description" optional><input id="subtitle" name="subtitle" defaultValue={v.subtitle ?? ''} className="in-t" /></Field>
              <Field id="summary" label="About the course" optional><textarea id="summary" name="summary" rows={4} defaultValue={v.summary ?? ''} className="in-t area" /></Field>
              <Field id="outcomes" label="Students will be able to" hint="One per line." optional><textarea id="outcomes" name="outcomes" rows={5} defaultValue={v.outcomes.join('\n')} className="in-t area" /></Field>
              <Field id="requirements" label="Students need before starting" hint="One per line." optional><textarea id="requirements" name="requirements" rows={4} defaultValue={v.requirements.join('\n')} className="in-t area" /></Field>
            </div>
          </Card>
          <div className="stack">
            <Card title="Rules">
              <Check name="open_enrolment" defaultChecked={v.openEnrolment} title="Anyone can join for free" hint="Leave off for paid or invite-only courses. It stops applying once you set a price." />
              <Check name="sequential" defaultChecked={v.sequential} title="Topics open in order" hint="A student finishes one topic before the next opens." />
              {v.certificate !== null && <Check name="certificate" defaultChecked={v.certificate} title="Give a certificate when finished" hint="Students get one automatically." />}
            </Card>
            <Card title="How it is taught">
              <div className="form">
                <Field id="level" label="Level">
                  <select id="level" name="level" defaultValue={v.level} className="in-t">
                    {[['all', 'For everyone'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </Field>
                <Field id="delivery_mode" label="Format">
                  <select id="delivery_mode" name="delivery_mode" defaultValue={v.deliveryMode} className="in-t">
                    {[['live', 'Live classes'], ['self_paced', 'Recorded, at your own pace'], ['cohort', 'In batches'], ['hybrid', 'Online and in person'], ['offline', 'In person']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </Field>
                <Field id="estimated_minutes" label="Total minutes" optional><input id="estimated_minutes" name="estimated_minutes" inputMode="numeric" defaultValue={v.estimatedMinutes ?? ''} className="in-t" /></Field>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </form>
  )
}

export function AddSectionForm({ courseId }: { courseId: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(addSection.bind(null, courseId), {})
  return (
    <form action={action} className="stack" style={{ gap: 12 }}>
      <Field id="stitle" label="Add a month or topic">
        <div className="add-row">
          <input id="stitle" name="title" required placeholder="Month 2: Azure networking" className="in-t sm" style={{ flex: '1 1 220px', width: 'auto' }} />
          <button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Adding…' : 'Add month'}</button>
        </div>
      </Field>
      <Status s={s} done="Added." />
    </form>
  )
}

export function RenameSectionForm({ courseId, sectionId, label, title, stacked = false }: { courseId: string; sectionId: string; label: string; title: string; stacked?: boolean }) {
  const [s, onSubmit, pending] = useKeepForm(renameSection.bind(null, courseId, sectionId))
  return (
    <form onSubmit={onSubmit} className="form" style={{ gap: 12 }}>
      <div className={stacked ? 'form' : 'f2'} style={{ gap: 12 }}>
        <Field id={`label-${sectionId}`} label="Small heading" optional><input id={`label-${sectionId}`} name="label" defaultValue={label} placeholder="Month 1" className="in-t sm" /></Field>
        <Field id={`title-${sectionId}`} label="Name"><input id={`title-${sectionId}`} name="title" defaultValue={title} required className="in-t sm" /></Field>
      </div>
      <Status s={s} />
      <div><button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save name'}</button></div>
    </form>
  )
}

export function AddLessonForm({ courseId, sectionId, quizzes = false }: { courseId: string; sectionId: string; quizzes?: boolean }) {
  const [s, action, pending] = useActionState<FormState, FormData>(addLesson.bind(null, courseId, sectionId), {})
  return (
    <form action={action} className="form" style={{ gap: 12 }}>
      <div className="f2" style={{ gap: 12 }}>
        <Field id={`new-${sectionId}`} label="Topic name"><input id={`new-${sectionId}`} name="title" required className="in-t sm" /></Field>
        <Field id={`type-${sectionId}`} label="What is it?">
          <select id={`type-${sectionId}`} name="type" className="in-t sm">
            {[['article', 'Reading page'], ['external_link', 'Web link'], ...(quizzes ? [['quiz', 'Quiz']] : []), ['video', 'Video from a link (YouTube, Teams…)'], ['live', 'Class recording']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
      </div>
      <Status s={s} done="Added. Open it in the list above to put its content in." />
      <div><button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Adding…' : 'Add topic'}</button></div>
    </form>
  )
}

export function PriceForm({ courseId, price, compareAt, gst, selling, head, title, lead, now, stop }: {
  courseId: string; price: number | null; compareAt: number | null; gst: boolean; selling: boolean
  head: Head; title: string; lead: string; now: string | null; stop: ReactNode
}) {
  const [s, onSubmit, pending] = useKeepForm(setCoursePrice.bind(null, courseId))
  const rupees = (m: number | null) => (m === null ? '' : String(m / 100))
  return (
    <>
      <PageHeader title={head.title} crumbs={head.crumbs} lead={head.lead}>
        <button form="price-form" className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : selling ? 'Update price' : 'Start selling'}</button>
      </PageHeader>
      {head.tabs}
      <Card title={title} lead={lead} className="narrow" aside={<Chip tone="ok"><Ico n="check" />Security code verified</Chip>}>
        <div className="form">
          {now && <p className="small">Students see now: <b style={{ color: 'var(--ink)' }}>{now}</b></p>}
          <form id="price-form" onSubmit={onSubmit} className="form">
            <div className="f2">
              <Field id="price" label="Price (₹)"><input id="price" name="price" inputMode="decimal" defaultValue={rupees(price)} required className="in-t" /></Field>
              <Field id="compare_at" label="Old price (₹)" hint="Shown crossed out." optional><input id="compare_at" name="compare_at" inputMode="decimal" defaultValue={rupees(compareAt)} className="in-t" /></Field>
            </div>
            <Check name="gst_included" defaultChecked={gst} title="The price includes 18% GST" />
            <Status s={s} />
          </form>
          {stop && <div className="acts-row">{stop}</div>}
        </div>
      </Card>
    </>
  )
}
