'use client'

import { useActionState, useState } from 'react'
import { contrastRatio, readableForeground } from '@educore/ui/tokens'
import { Card, Field, Msg, PageHeader } from '../_components/ui'
import { saveBranding, type BrandingState } from './actions'

const HEX = /^#[0-9a-fA-F]{6}$/

export function BrandingForm(props: { displayName: string; tagline: string; primary: string; accent: string }) {
  const [s, action, pending] = useActionState<BrandingState, FormData>(saveBranding, {})
  const [name, setName] = useState(props.displayName)
  const [tagline, setTagline] = useState(props.tagline)
  const [primary, setPrimary] = useState(props.primary)
  const [accent, setAccent] = useState(props.accent)
  const color = HEX.test(primary) ? primary : '#999999'
  const fg = HEX.test(primary) ? readableForeground(primary) : '#FFFFFF'
  const ratio = HEX.test(primary) ? contrastRatio(primary, fg) : 0

  const picker = (id: string, value: string, set: (v: string) => void, label: string) => (
    <div className="colour">
      <input id={id} name={id} value={value} onChange={(e) => set(e.target.value)} className="in-t" />
      <input type="color" aria-label={label} value={HEX.test(value) ? value : '#000000'} onChange={(e) => set(e.target.value.toUpperCase())} />
    </div>
  )

  return (
    <form action={action}>
      <PageHeader back={{ href: '/admin/settings', label: 'Settings' }} title="Name and logo" lead="Your academy’s name, logo, one-line description and colours.">
        <button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save changes'}</button>
      </PageHeader>
      <div className="stack">
        {s.error && <Msg tone="bad">{s.error}</Msg>}
        {s.saved && <Msg tone="ok">Saved. Your site updates within a moment.</Msg>}
        <div className="cols c2e">
          <Card title="Name and colours">
            <div className="form">
              <Field id="display_name" label="Academy name"><input id="display_name" name="display_name" value={name} onChange={(e) => setName(e.target.value)} required className="in-t" /></Field>
              <Field id="tagline" label="One-line description" hint="Shown under the name on your home page."><input id="tagline" name="tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} className="in-t" /></Field>
              <div className="f2">
                <Field id="primary" label="Main colour">{picker('primary', primary, setPrimary, 'Pick the main colour')}</Field>
                <Field id="accent" label="Highlight colour">{picker('accent', accent, setAccent, 'Pick the highlight colour')}</Field>
              </div>
              <p className="hint">Colours are used on the sign-in, sign-up and checkout pages. The home and course pages keep the standard design.</p>
              <p className="hint">{ratio >= 4.5 ? 'Text is easy to read on the main colour.' : 'Low contrast: the text colour is adjusted automatically, but this colour may look weak.'}</p>
            </div>
          </Card>
          <Card title="Preview">
            <div className="sitepre" aria-hidden="true">
              <div className="bar0">{name || 'Your academy'}</div>
              <div className="bd" style={{ background: 'var(--paper)' }}>
                <b>{tagline || name}</b>
                <span style={{ background: color, color: fg }}>Join now</span>
                <i style={{ display: 'block', width: 56, height: 6, borderRadius: 6, background: HEX.test(accent) ? accent : '#999999' }} />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </form>
  )
}
