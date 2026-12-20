'use client'

import { useActionState } from 'react'
import { verifyStep, type StepResult } from '../security/actions'
import { Field, Msg } from '../_components/ui'

export function VerifyForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<StepResult, FormData>(verifyStep.bind(null, next), undefined)
  return (
    <form action={action} className="form">
      <Field id="code" label="Code from your authenticator app">
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus className="in-t code" />
      </Field>
      {state?.error && <Msg tone="bad">{state.error}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Checking…' : 'Verify'}</button></div>
    </form>
  )
}
