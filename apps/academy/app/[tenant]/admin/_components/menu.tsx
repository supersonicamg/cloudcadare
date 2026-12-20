'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Ico } from './icons'

/**
 * A small "more" menu. Uses a native <details>, so it works before the page hydrates; this only adds what the
 * browser does not: it closes on an outside click, on Escape, and after one of its forms is sent.
 */
export function Menu({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const close = () => { if (box.current) box.current.open = false }
    const outside = (e: PointerEvent) => { if (box.current?.open && !box.current.contains(e.target as Node)) close() }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !box.current?.open) return
      close()
      box.current.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [])

  return (
    <details ref={box} className="more" style={{ position: 'relative' }}>
      <summary aria-label={label} title={label} className="ibtn"><Ico n="more" fill /></summary>
      {/* Closed a tick later so the browser still sends the form that was just pressed. */}
      <div onSubmit={() => setTimeout(() => { if (box.current) box.current.open = false }, 0)} className={`menu${wide ? ' wide' : ''}`}>
        {children}
      </div>
    </details>
  )
}
