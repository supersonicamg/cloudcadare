'use client'

import { useActionState, useState, useTransition } from 'react'
import { Field, Msg } from '../_components/ui'
import { finishEnrol, startEnrol, type EnrolStart, type StepResult } from './actions'

export function EnrolForm({ next }: { next: string }) {
  const [setup, setSetup] = useState<Extract<EnrolStart, { factorId: string }> | null>(null)
  const [startError, setStartError] = useState<string | null>(null)
  const [starting, begin] = useTransition()

  if (!setup) {
    return (
      <div className="stack" style={{ gap: 12, justifyItems: 'start' }}>
        <button className="btn" disabled={starting} aria-busy={starting} onClick={() => begin(async () => {
          const r = await startEnrol()
          if ('error' in r) setStartError(r.error); else setSetup(r)
        })}>{starting ? 'Starting…' : 'Set up authenticator app'}</button>
        {startError && <Msg tone="bad">{startError}</Msg>}
      </div>
    )
  }
  return <Verify setup={setup} next={next} />
}

function Verify({ setup, next }: { setup: Extract<EnrolStart, { factorId: string }>; next: string }) {
  const [state, action, pending] = useActionState<StepResult, FormData>(finishEnrol.bind(null, setup.factorId, next), undefined)
  return (
    <div className="stack">
      <div className="qrbox">
        {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI from Supabase Auth */}
        <img src={setup.qr} alt="QR code for your authenticator app" width={192} height={192} className="qr" style={{ width: 192, height: 192 }} />
        <ol className="stepl">
          <li>Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy).</li>
          <li>Scan this code, or type the key by hand.</li>
          <li>Enter the 6-digit code the app shows.</li>
        </ol>
      </div>
      <p className="small">Key: <code className="select-all break-all" data-testid="totp-secret" style={{ color: 'var(--ink)' }}>{setup.secret}</code></p>
      <form action={action} className="form">
        <Field id="code" label="Code" hint="Keep the app: you will need it each time you sign in to change prices, payment settings or students’ access.">
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required className="in-t code" />
        </Field>
        {state?.error && <Msg tone="bad">{state.error}</Msg>}
        <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Checking…' : 'Turn on two-step check'}</button></div>
      </form>
    </div>
  )
}
