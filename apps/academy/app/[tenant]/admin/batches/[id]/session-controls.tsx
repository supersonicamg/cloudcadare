'use client'

import { useState, useTransition } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Msg } from '../../_components/ui'
import { setTopicShown } from '../../courses/recordings-actions'
import { removeFile, renameSession } from '../actions'

export function RenameForm({ lessonId, title }: { lessonId: string; title: string }) {
  const [s, onSubmit, pending] = useKeepForm(renameSession.bind(null, lessonId))
  const [value, setValue] = useState(title)
  return (
    <form onSubmit={onSubmit} className="stack" style={{ gap: 8 }}>
      <div className="add-row">
        <input name="title" className="in-t sm" aria-label="Name of the session" value={value} onChange={(e) => setValue(e.target.value)} required minLength={2} maxLength={160} />
        {value !== title && <button className="btn sm" disabled={pending}>{pending ? 'Saving…' : 'Save name'}</button>}
      </div>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
    </form>
  )
}

export function ShowSwitch({ courseId, lessonId, shown, students }: { courseId: string; lessonId: string; shown: boolean; students: number }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState('')
  const press = () => start(async () => {
    setError('')
    await setTopicShown(courseId, lessonId, !shown, new FormData()).catch(() => setError('That did not go through. Try again.'))
  })
  return (
    <span className="act">
      <button type="button" className={shown ? 'btn btn-line sm' : 'btn sm'} disabled={pending} aria-busy={pending} onClick={press}>
        {pending ? 'Saving…' : shown ? 'Hide' : `Show to ${students} ${students === 1 ? 'student' : 'students'}`}
      </button>
      {error && <span role="alert" className="said bad">{error}</span>}
    </span>
  )
}

/** Removing a file can be taken back, so it does not ask first. */
export function FileRow({ id, title, note }: { id: string; title: string; note: string }) {
  const [pending, start] = useTransition()
  const [removed, setRemoved] = useState(false)
  const [error, setError] = useState('')
  const press = (restore: boolean) => start(async () => {
    const r = await removeFile(id, restore)
    setError(r.error ?? '')
    if (!r.error) setRemoved(!restore)
  })
  return (
    <li>
      <span style={{ minWidth: 0, flex: '1 1 220px' }}>{removed ? <s>{title}</s> : title}<small>{removed ? 'Removed' : note}</small></span>
      <span className="act">
        {removed
          ? <button type="button" className="btn btn-line sm" disabled={pending} onClick={() => press(true)}>Undo</button>
          : <button type="button" className="danger" disabled={pending} onClick={() => press(false)} aria-label={`Remove ${title}`}>Remove</button>}
        {error && <span role="alert" className="said bad">{error}</span>}
      </span>
    </li>
  )
}
