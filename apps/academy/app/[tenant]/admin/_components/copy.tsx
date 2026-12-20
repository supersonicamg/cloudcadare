'use client'

import { useState } from 'react'

export function CopyButton({ text, label, name }: { text: string; label: string; name?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button type="button" className="link" aria-label={name} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* clipboard blocked: the text is on screen */ }
    }}><span role="status">{copied ? 'Copied' : label}</span></button>
  )
}
