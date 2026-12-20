'use client'

import { useState, type ReactNode } from 'react'
import { Ico, type AdminIcon } from './icons'

export interface Pane { key: string; label: string; icon: AdminIcon; content: ReactNode }

/**
 * What to add to a month, one choice at a time. Every pane stays mounted (only hidden): the page refreshes after each
 * uploaded file, and switching panes must never throw away the uploads still running.
 * An empty month opens its first pane; a month with lessons starts closed.
 */
export function AddPanel({ id, empty, panes }: { id: string; empty: boolean; panes: Pane[] }) {
  const [open, setOpen] = useState<string | null>(empty ? (panes[0]?.key ?? null) : null)
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="add-row">
        {panes.map((p) => (
          <button key={p.key} type="button" aria-expanded={open === p.key} aria-controls={`${id}-${p.key}`} onClick={() => setOpen((now) => (now === p.key ? null : p.key))}
            className="btn btn-line sm">
            <Ico n={p.icon} /> {p.label}
          </button>
        ))}
      </div>
      {panes.map((p) => <div key={p.key} id={`${id}-${p.key}`} hidden={open !== p.key} className="pn-nest">{p.content}</div>)}
    </div>
  )
}
