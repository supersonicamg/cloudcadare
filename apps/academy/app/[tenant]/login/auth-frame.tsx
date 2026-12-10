import type { ReactNode } from 'react'
import { figtree } from '@educore/theme-aurora/font'
import type { BrandInfo, ProgramMonth } from '@educore/ui/theme'
import { V11Frame, Wa } from '../_components/v11'
import { Brand } from '../_components/v11-bars'
import './auth.css'

/*
 * Log in, sign up, email code and forgot password, in the version 13 look (plan/15 §5-7; plan/mockups/app-v16.html).
 * 1. One job per screen: the form, alone in a white card, with one filled button.
 * 2. Beside it on a wide screen: the four months and what you build in each, so the page shows why you are here.
 * 3. WhatsApp help lives in the header; the way to the other forms is the line at the foot of the card.
 * `children` is the card: a `.auth-box` and, under it, an <AuthFoot> (./auth-foot).
 */
export function AuthFrame({ brand, months, helpHref, children }: { brand: BrandInfo; months?: ProgramMonth[]; helpHref?: string | null; children: ReactNode }) {
  const side = months?.length ? months : null
  return (
    <V11Frame shell="none">
      <div className={`au ${figtree.variable}`}>
        <header className="au-hd">
          <Brand brand={brand} />
          {helpHref && (
            <a className="au-wa" href={helpHref} target="_blank" rel="noopener noreferrer" aria-label="Ask us on WhatsApp" title="Ask us on WhatsApp"><Wa /></a>
          )}
        </header>
        <div className={side ? 'au-main' : 'au-main solo'}>
          {/* The form comes first in the page, so it is read first; CSS puts the months on its left. */}
          <div className="au-card">{children}</div>
          {side && (
            <section className="au-side" aria-labelledby="au-side-h">
              <h2 id="au-side-h"><span>{side.length} months.</span> <span>{side.length} things you build.</span></h2>
              <ol className="au-line">
                {side.map((m) => (
                  <li key={m.n}>
                    <span className="au-node" aria-hidden="true">{m.n}</span>
                    <div><b>{m.title}</b><p>{m.project}</p></div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </V11Frame>
  )
}
