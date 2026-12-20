'use client'

import { useState, type ReactNode } from 'react'

/** A long list shows its first few rows until asked. Rows with the class "keep" (something to fix) always show. */
export function Fold({ className, hidden, more, children }: { className?: string; hidden: number; more: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <ul className={`${className ?? ''}${open ? '' : ' fold'}`}>{children}</ul>
      {hidden > 0 && !open && <div style={{ paddingTop: 10 }}><button type="button" className="link" onClick={() => setOpen(true)}>{more}</button></div>}
    </>
  )
}
