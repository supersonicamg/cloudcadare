'use client'

import { useState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

function Yes({ text }: { text: string }) {
  const { pending } = useFormStatus()
  return <button disabled={pending} aria-busy={pending} className="btn sm warn">{pending ? 'Working…' : text}</button>
}

/**
 * A destructive action in two steps: the first press only asks "are you sure?", in plain words, next to the button.
 * `children` are extra fields sent with it (such as a reason).
 */
export function ConfirmButton({ action, label, question, yes, children, name }: {
  action: (form: FormData) => void | Promise<void>; label: string; question: string; yes: string; children?: ReactNode
  /** Read out instead of the label, when several buttons on a page say the same thing. */
  name?: string
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return <button type="button" aria-label={name} onClick={() => setAsking(true)} className="danger">{label}</button>
  }
  return (
    <form action={action} className="confirm" style={{ textAlign: 'left', whiteSpace: 'normal' }}>
      <span>{question}</span>
      {children}
      <Yes text={yes} />
      <button type="button" autoFocus className="link" onClick={() => setAsking(false)}>No, keep it</button>
    </form>
  )
}
