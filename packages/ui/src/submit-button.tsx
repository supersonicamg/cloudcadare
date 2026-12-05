'use client'

import type { ButtonHTMLAttributes } from 'react'
import { useFormStatus } from 'react-dom'

/**
 * The button of a `<form action={…}>`, for forms that do not track their own state: while the action runs it cannot be
 * pressed again and shows a spinner (styles.css, `[aria-busy]`). `busyLabel` replaces the text meanwhile.
 */
export function SubmitButton({ children, busyLabel, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { busyLabel?: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" {...props} disabled={disabled || pending} aria-busy={pending || undefined}>
      {pending && busyLabel ? busyLabel : children}
    </button>
  )
}
