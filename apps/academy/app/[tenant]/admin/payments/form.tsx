'use client'

import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { saveGateway } from './actions'

export function GatewayForm({ mode, keyId, hasSecret, hasWebhookSecret }: { mode: 'test' | 'live'; keyId: string; hasSecret: boolean; hasWebhookSecret: boolean }) {
  const [s, onSubmit, pending] = useKeepForm(saveGateway.bind(null, hasSecret))
  return (
    <form onSubmit={onSubmit} className="form" autoComplete="off">
      <Field id="mode" label="Mode">
        <select id="mode" name="mode" defaultValue={mode} className="in-t">
          <option value="test">Test (no real money)</option>
          <option value="live">Live</option>
        </select>
      </Field>
      <Field id="key_id" label="Key ID"><input id="key_id" name="key_id" defaultValue={keyId} placeholder="rzp_test_…" required className="in-t" /></Field>
      <Field id="secret" label="Key Secret"><input id="secret" name="secret" type="password" autoComplete="new-password" placeholder={hasSecret ? 'Saved. Leave blank to keep it.' : ''} className="in-t" /></Field>
      <Field id="webhook_secret" label="Webhook secret" hint="The secret you set when you add the webhook in Razorpay (see below).">
        <input id="webhook_secret" name="webhook_secret" type="password" autoComplete="new-password" placeholder={hasWebhookSecret ? 'Saved. Leave blank to keep it.' : ''} className="in-t" />
      </Field>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn btn-line" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save payment account'}</button></div>
    </form>
  )
}
