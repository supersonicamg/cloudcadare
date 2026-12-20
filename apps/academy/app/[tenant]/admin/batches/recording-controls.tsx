'use client'

import { useState, useTransition } from 'react'
import { setTopicShown } from '../courses/recordings-actions'
import { setRecordingBatch } from './actions'

/** Show or hide one recording, on its row in the batch. */
export function ShowButton({ courseId, lessonId, title, shown, preparing }: { courseId: string; lessonId: string; title: string; shown: boolean; preparing: boolean }) {
  const [pending, start] = useTransition()
  if (preparing) return <span className="small">Preparing video</span>
  const press = () => start(async () => { await setTopicShown(courseId, lessonId, !shown, new FormData()) })
  return shown
    ? <button type="button" className="link" onClick={press} disabled={pending} aria-label={`Hide ${title} from students`}>{pending ? 'Hiding…' : 'Hide'}</button>
    : <button type="button" className="btn sm" onClick={press} disabled={pending} aria-label={`Show ${title} to students`}>{pending ? 'Showing…' : 'Show to students'}</button>
}

/** Which batch sees this recording. Choosing one also shows it, so there is no second step. */
export function BatchChoice({ courseId, lessonId, batchId, batches }: { courseId: string; lessonId: string; batchId: string | null; batches: { id: string; name: string }[] }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState('')
  return (
    <div className="fld" style={{ marginTop: 16 }}>
      <label htmlFor="recording-batch">Which batch sees it</label>
      <select id="recording-batch" className="in-t sm" value={batchId ?? ''} disabled={pending}
        onChange={(e) => { const next = e.target.value || null; setError(''); start(async () => { setError((await setRecordingBatch(courseId, lessonId, next)).error ?? '') }) }}>
        <option value="">No batch yet: no student sees it</option>
        {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      {error && <p role="alert" className="msg bad">{error}</p>}
    </div>
  )
}
