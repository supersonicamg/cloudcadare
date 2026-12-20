'use client'

import { useActionState, useEffect, useRef, useState, startTransition, type FormEvent } from 'react'
import Link from 'next/link'
import { parseLearnerList } from '@educore/core/accounts'
import { Msg } from '../_components/ui'
import { addPeople, previewPeople, type Added, type Sorted } from './actions'

export interface BatchChoice { id: string; name: string; courseIds: string[]; until: string; takesNew: boolean }

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
const shortList = (list: string[]) => `${list.slice(0, 3).join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}`

function Group({ n, title, note, children }: { n: number; title: string; note?: string; children?: React.ReactNode }) {
  if (!n) return null
  return (
    <div>
      <span className="n">{n}</span>
      <div><b style={{ fontWeight: 600, color: 'var(--ink)' }}>{title}</b>{note && <small>{note}</small>}</div>
      <span>{children}</span>
    </div>
  )
}

export function AddForm({ courses, batches, first, close }: { courses: { id: string; title: string }[]; batches: BatchChoice[]; first: string | null; close: string }) {
  const [state, run, pending] = useActionState<Added, FormData>(addPeople, {})
  const opening = batches.find((b) => b.id === first) ?? batches.find((b) => b.takesNew) ?? batches[0]
  const [course, setCourse] = useState((first && opening?.courseIds[0]) || courses[0]!.id)
  const offer = batches.filter((b) => b.courseIds.includes(course))
  const [batch, setBatch] = useState(opening && opening.courseIds.includes(course) ? opening.id : offer[0]?.id ?? '')
  const [until, setUntil] = useState(opening?.id === batch ? opening.until : offer.find((b) => b.id === batch)?.until ?? '')
  const [raw, setRaw] = useState('')
  const [move, setMove] = useState(false)
  const [answer, setAnswer] = useState<{ key: string; sorted?: Sorted; problem?: string }>({ key: '' })
  const [again, setAgain] = useState(false)
  const turn = useRef(0)

  // The list is sorted as it is typed; an answer counts only for exactly what is in the form now.
  const listed = raw.includes('@')
  const key = `${course}|${batch}|${raw}`
  const current = listed && answer.key === key ? answer : null
  const preview = current?.sorted ?? null
  const problem = current?.problem ?? ''
  const checking = listed && !current

  useEffect(() => {
    const mine = ++turn.current
    if (!listed) return
    const timer = setTimeout(() => {
      previewPeople(course, batch, raw).then((r) => {
        if (turn.current !== mine) return
        setAnswer('error' in r ? { key, problem: r.error ?? '' } : { key, sorted: r })
      }, () => { if (turn.current === mine) setAnswer({ key, problem: 'Could not check the list. Check your internet.' }) })
    }, 500)
    return () => clearTimeout(timer)
  }, [listed, key, course, batch, raw])

  const pickBatch = (id: string) => { setBatch(id); setUntil(batches.find((b) => b.id === id)?.until ?? '') }
  const pickCourse = (id: string) => { setCourse(id); pickBatch(batches.find((b) => b.courseIds.includes(id))?.id ?? '') }
  const batchName = batches.find((b) => b.id === batch)?.name
  const count = preview ? preview.now.length + preview.invite.length + preview.place.length + (move ? preview.move.length : 0) : 0

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setAgain(false)
    startTransition(() => run(data))
  }

  if (state.done && !again) {
    const d = state.done
    return (
      <div className="sect">
        <Msg tone="ok">Done.</Msg>
        <ul className="plain-list">
          {d.access > 0 && <li><span>{people(d.access)} can open the course now</span></li>}
          {d.invited > 0 && <li><span>{people(d.invited)} invited<small>Their email has a personal link. It works for 14 days.</small></span></li>}
          {d.placed > 0 && <li><span>{people(d.placed)} put into {batchName}</span></li>}
          {d.moved > 0 && <li><span>{people(d.moved)} moved to {batchName}</span></li>}
          {d.failed.length > 0 && <li><span className="status bad">Could not add {shortList(d.failed)}</span></li>}
        </ul>
        {!d.mailed && <Msg tone="bad">The invite emails could not be queued. Open each person and copy their link.</Msg>}
        <div className="acts-row">
          <Link className="btn sm" href={close} scroll={false}>Close</Link>
          <button type="button" className="btn btn-line sm" onClick={() => { setRaw(''); setMove(false); setAgain(true) }}>Add more</button>
        </div>
      </div>
    )
  }

  const fix = (email: string, better: string) => setRaw((r) => r.replace(new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), better))

  return (
    <form onSubmit={submit} className="form" style={{ gap: 16, paddingTop: 20 }}>
      <input type="hidden" name="course_id" value={course} />
      {courses.length > 1 && (
        <div className="fld">
          <label htmlFor="add-course">Course</label>
          <select id="add-course" className="sel f" value={course} onChange={(e) => pickCourse(e.target.value)}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
      )}
      <div className="acts-row">
        {offer.length > 0 && (
          <label className="act"><span className="small">Batch</span>
            <select name="batch_id" className="sel" value={batch} onChange={(e) => pickBatch(e.target.value)}>
              <option value="">No batch</option>
              {offer.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
        <label className="act"><span className="small">Access until</span>
          <input type="date" name="until" className="in-t sm" style={{ width: 'auto' }} value={until} onChange={(e) => setUntil(e.target.value)} />
        </label>
      </div>
      <div className="fld">
        <label htmlFor="add-emails">Emails, or rows from Excel</label>
        <textarea id="add-emails" name="emails" rows={8} className="in-t area" value={raw} onChange={(e) => setRaw(e.target.value)}
          placeholder={'anita@example.com, Anita Desai, 98765 43210\nravi@example.com'} autoFocus />
        <p className="hint">One person a line. Name and phone are optional.</p>
      </div>

      <div aria-live="polite">
        {checking && <p className="small">Checking the list…</p>}
        {problem && <Msg tone="bad">{problem}</Msg>}
        {preview && !checking && (
          <div className="found">
            <Group n={preview.now.length} title="Have an account" note="Get access now" />
            <Group n={preview.invite.length} title="Are new" note="Get an invite email" />
            <Group n={preview.place.length} title={`Already in, without a batch`} note={`Go into ${batchName}`} />
            <Group n={preview.move.length} title={`In ${[...new Set(preview.move.map((m) => m.from))].join(', ')}`}
              note={move ? `They will see ${batchName}’s recordings, not the old batch’s` : `Left where they are. ${shortList(preview.move.map((m) => m.email))}`}>
              <label className="tick-line"><input type="checkbox" name="move" checked={move} onChange={(e) => setMove(e.target.checked)} />Move</label>
            </Group>
            <Group n={preview.already.length} title="Already have it" note={shortList(preview.already)} />
            <Group n={preview.invited.length} title="Already invited" note="Open them to send the invite again" />
            <Group n={preview.suspended.length} title="Suspended, not added" note={shortList(preview.suspended)} />
            <Group n={preview.invalid.length} title="Not an email address" note={shortList(preview.invalid)} />
            <Group n={preview.repeats.length} title="Listed twice" note="Counted once" />
            {preview.typos.map((t) => (
              <div key={t.email}>
                <span className="n">!</span>
                <div><b style={{ fontWeight: 600, color: 'var(--ink)' }}>Looks mistyped</b><small>{t.email} → {t.better}</small></div>
                <button type="button" className="btn btn-line sm" onClick={() => fix(t.email, t.better)}>Fix</button>
              </div>
            ))}
          </div>
        )}
        {!preview && !checking && !problem && raw.trim() && !parseLearnerList(raw).valid.length && <p className="small">No email address found yet.</p>}
      </div>

      {state.error && <Msg tone="bad">{state.error}</Msg>}
      <div className="sticky-acts">
        <button className="btn" disabled={pending || checking || !count} aria-busy={pending}>
          {pending ? 'Giving access…' : count ? `Give access to ${people(count)}` : 'Give access'}
        </button>
      </div>
    </form>
  )
}
