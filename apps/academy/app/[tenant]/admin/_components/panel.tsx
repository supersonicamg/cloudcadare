'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Ico } from './icons'

/**
 * A student, an add form or a session, over the list it came from (plan/20 §2): close it and you are where you were.
 * What is open lives in the address (?s=…), so a panel can be linked to and the back button closes it.
 */
export function Panel({ close, title, sub, wide, children }: { close: string; title: string; sub?: ReactNode; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const leave = () => router.push(close, { scroll: false })

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) {
      d.showModal()
      // The browser would ring the close button; start on the panel itself unless a field has taken the cursor.
      if (document.activeElement?.classList.contains('panel-x')) d.focus()
    }
    return () => d?.close()
  }, [])

  return (
    <dialog ref={ref} tabIndex={-1} className={`panel${wide ? ' wide' : ''}`} aria-label={title}
      onCancel={(e) => { e.preventDefault(); leave() }}
      onClick={(e) => { if (e.target === ref.current) leave() }}>
      <div className="panel-h">
        <div style={{ minWidth: 0 }}>
          <h2 className="h2">{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <button type="button" className="panel-x" onClick={leave} aria-label="Close"><Ico n="close" /></button>
      </div>
      <div className="panel-b">{children}</div>
    </dialog>
  )
}
