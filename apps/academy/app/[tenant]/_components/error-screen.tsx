'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { V11Frame } from './v11'
import './error-screen.css'

/*
 * The screen shown when a page fails to load or crashes.
 * 1. One job: get the visitor back to what they were doing.
 * 2. One filled button: "Try again". "Go to the home page" is a text link.
 * 3. Reading order: what happened (drawing, then headline) -> that nothing is lost -> the way out.
 */

function onConnectionChange(changed: () => void) {
  window.addEventListener('online', changed)
  window.addEventListener('offline', changed)
  return () => {
    window.removeEventListener('online', changed)
    window.removeEventListener('offline', changed)
  }
}

export function ErrorScreen({ error }: { error: unknown }) {
  const online = useSyncExternalStore(onConnectionChange, () => navigator.onLine, () => true)
  // Next sets `digest` on server errors; the same value is in the server log.
  const code = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined
  useEffect(() => { console.error(error) }, [error])

  return (
    <V11Frame shell="none">
      <div className="oops-bar">
        {/* One academy per deployment (plan/14), so the logo is a plain file. A plain <a>: a full load clears the broken state. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/cloudcadre/brand/finops-lockup.webp" alt="FinOps Trainings by CloudCadre, home" />
        </a>
      </div>
      <div className="oops">
        <svg className="oops-art" viewBox="0 0 320 112" role="img" aria-label="The connection between your device and our site broke">
          <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <rect x="20" y="28" width="76" height="52" rx="4" />
            <path d="M8 92h100" />
            <path d="M232 88h54a19 19 0 0 0 3-37.8A28 28 0 0 0 235 44a22 22 0 0 0-3 44z" />
            <path d="M116 62h22M182 62h22" strokeDasharray="2 10" />
          </g>
          <path d="M150 52l20 20M170 52l-20 20" fill="none" stroke="var(--acc)" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <h1 className="t-title">{online ? 'This page did not load' : 'You are offline'}</h1>
        <p className="t-lead">{online ? 'Something went wrong on the way. Your account and your progress are safe.' : 'Check your internet connection, then try again.'}</p>
        <div className="oops-act">
          {/* A full reload, not a re-render: it also picks up a new version of the site. */}
          <button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="link" href="/">Go to the home page</a>
        </div>
        {code && <p className="t-label">If it keeps happening, send us this code: <b>{code}</b></p>}
      </div>
    </V11Frame>
  )
}
