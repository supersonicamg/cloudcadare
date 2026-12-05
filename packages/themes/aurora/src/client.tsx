'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { WhatsAppIcon } from './parts'

/**
 * Phone action bar (program page only, plan/15 §8): a short line, WhatsApp and the page's one action (`children`). It slides up
 * once the button with id `trigger` has scrolled away. Phones
 * only: the CSS (mk.css) shows it below 560px. While hidden it is inert: out of the tab order and hidden from screen
 * readers. The wrapper has no height, so the bar never pushes the page down.
 */
export function PhoneBar({ title, line, trigger, whatsapp, children }: { title: string; line: string; trigger: string; whatsapp: string | null; children: ReactNode }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const check = () => {
      const start = document.getElementById(trigger)
      setOn(Boolean(start && start.getBoundingClientRect().bottom < 0))
    }
    check()
    addEventListener('scroll', check, { passive: true })
    addEventListener('resize', check)
    return () => { removeEventListener('scroll', check); removeEventListener('resize', check) }
  }, [trigger])
  return (
    <div className="mbar-wrap">
      <div className={`mbar${on ? ' show' : ''}`} aria-hidden={!on} inert={!on}>
        <p><b>{title}</b>{line}</p>
        {whatsapp && <a className="wa-btn" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Ask on WhatsApp"><WhatsAppIcon /></a>}
        {children}
      </div>
    </div>
  )
}
