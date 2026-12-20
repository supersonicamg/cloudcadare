'use client'

import { useState, type ReactNode } from 'react'

/** One upload box, pointed at a month. Every month's box stays mounted, so changing the month never stops an upload. */
export function AddVideos({ months }: { months: { id: string; name: string; box: ReactNode }[] }) {
  const [at, setAt] = useState(months.at(-1)?.id ?? '')
  return (
    <div className="stack" style={{ gap: 14 }}>
      {months.length > 1 && (
        <div className="fld">
          <label htmlFor="videos-month">Add them to</label>
          <select id="videos-month" className="in-t sm" value={at} onChange={(e) => setAt(e.target.value)}>
            {months.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}
      {months.map((m) => <div key={m.id} hidden={months.length > 1 && m.id !== at}>{m.box}</div>)}
    </div>
  )
}
