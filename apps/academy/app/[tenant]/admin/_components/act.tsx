'use client'

import { useState, useTransition, type ReactNode } from 'react'

export interface ActResult { error?: string; message?: string }

const NO_ANSWER = 'That did not go through. Check your internet and try again.'

/** A button that does one thing and says how it went, right where it was pressed. */
export function Act({ run, children, busy = 'Working…', className = 'btn btn-line sm', label }: {
  run: () => Promise<ActResult | void>; children: ReactNode; busy?: string; className?: string
  /** Read out instead of the text, when several rows carry the same button. */
  label?: string
}) {
  const [pending, start] = useTransition()
  const [said, setSaid] = useState<ActResult>({})
  return (
    <span className="act">
      <button type="button" className={className} disabled={pending} aria-busy={pending} aria-label={label}
        onClick={() => start(async () => { setSaid((await run().catch(() => ({ error: NO_ANSWER }))) ?? {}) })}>
        {pending ? busy : children}
      </button>
      {said.error ? <span role="alert" className="said bad">{said.error}</span> : said.message ? <span role="status" className="said">{said.message}</span> : null}
    </span>
  )
}

/** Puts a link or a message on the clipboard. When the browser will not, the text is shown to be selected by hand. */
export function CopyText({ text, children, className = 'btn btn-line sm', label }: { text: string; children: ReactNode; className?: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'show'>('idle')
  return (
    <span className="act">
      <button type="button" className={className} aria-label={label} onClick={async () => {
        try { await navigator.clipboard.writeText(text); setState('copied') } catch { setState('show') }
      }}>{children}</button>
      {state === 'copied' && <span role="status" className="said">Copied</span>}
      {state === 'show' && <input readOnly value={text} className="in-t sm" aria-label="Select and copy" autoFocus onFocus={(e) => e.target.select()} />}
    </span>
  )
}
