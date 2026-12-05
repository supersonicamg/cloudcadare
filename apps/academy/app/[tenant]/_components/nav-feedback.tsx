'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

/** A page change that never lands (a cancelled download, a redirect back to the same address) must not spin forever. */
const GIVE_UP_MS = 20_000
let timer: number | undefined

// Plain DOM attributes, not React state: a state update made during a navigation would wait for the navigation itself.
function stop() {
  window.clearTimeout(timer)
  document.documentElement.removeAttribute('data-navigating')
  document.querySelectorAll('[data-pending]').forEach((el) => el.removeAttribute('data-pending'))
}

function start(from: Element | null) {
  stop()
  document.documentElement.setAttribute('data-navigating', '')
  from?.setAttribute('data-pending', '')
  timer = window.setTimeout(stop, GIVE_UP_MS)
}

/** The link this click will follow to another page of this site in this tab, or null. */
function pageLink(e: MouseEvent): HTMLAnchorElement | null {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null
  const a = (e.target as Element).closest?.('a[href]')
  if (!(a instanceof HTMLAnchorElement) || a.hasAttribute('download') || (a.target && a.target !== '_self')) return null
  if (a.origin !== location.origin || a.pathname.startsWith('/api/')) return null
  // Same address (or only another #section): nothing is loading.
  return a.pathname === location.pathname && a.search === location.search ? null : a
}

/**
 * Says "your click was received" on every page change (styles.css, `.nav-bar` and `[data-pending]`): a line across the
 * top, and a spinner or pulse on what was pressed. Form buttons that run a server action show their own state
 * (SubmitButton); this covers links and the forms the browser itself submits (search, log out).
 */
export function NavFeedback() {
  const path = usePathname()
  const search = useSearchParams().toString()
  useEffect(() => { stop() }, [path, search])

  useEffect(() => {
    // Capture: next/link cancels the click's default action to navigate itself, so listen before it does.
    const onClick = (e: MouseEvent) => { const a = pageLink(e); if (a) start(a) }
    // Bubble, on window: by now React has cancelled every submit it handles itself. What is left leaves the page.
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement
      if (!e.defaultPrevented && form.target !== '_blank') start(e.submitter)
    }
    document.addEventListener('click', onClick, true)
    window.addEventListener('submit', onSubmit)
    // The back button can bring a page back from memory exactly as it was left.
    window.addEventListener('pageshow', stop)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('submit', onSubmit)
      window.removeEventListener('pageshow', stop)
      stop()
    }
  }, [])

  return <div className="nav-bar" aria-hidden="true" />
}
