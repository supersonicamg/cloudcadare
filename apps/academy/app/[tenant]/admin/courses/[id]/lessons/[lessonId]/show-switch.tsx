'use client'

import { useOptimistic, useTransition } from 'react'
import { setTopicShown } from '../../../recordings-actions'

/** Show or hide the topic at once; it is not part of "Save topic". */
export function ShowSwitch({ courseId, lessonId, shown, blocked }: { courseId: string; lessonId: string; shown: boolean; blocked: string | null }) {
  const [on, setOn] = useOptimistic(shown)
  const [pending, start] = useTransition()
  return (
    <label className="sw" style={{ marginTop: 18 }}>
      <span style={{ display: 'block' }}>
        <b>Show to students</b>
        <span style={{ display: 'block' }}>{blocked ?? (on ? 'Students can see it.' : 'Off: only your team can see it.')}</span>
      </span>
      <input type="checkbox" role="switch" checked={on} disabled={pending || (!on && Boolean(blocked))}
        onChange={(e) => { const next = e.target.checked; start(async () => { setOn(next); await setTopicShown(courseId, lessonId, next, new FormData()) }) }} />
    </label>
  )
}
