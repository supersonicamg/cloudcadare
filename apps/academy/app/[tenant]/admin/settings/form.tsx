'use client'

import { useKeepForm } from '@/lib/use-keep-form'
import { Card, Check, Msg } from '../_components/ui'
import { saveSettings } from './actions'

export function SettingsForm({ openSignup, emailCode, onlinePayments, replayMonths, sells }: {
  openSignup: boolean; emailCode: boolean; onlinePayments: boolean; replayMonths: number; sells: boolean
}) {
  const [s, onSubmit, pending] = useKeepForm(saveSettings)
  return (
    <form onSubmit={onSubmit} className="stack narrow">
      <Card title="Signing up">
        <div className="form">
          <Check name="open_signup" defaultChecked={openSignup} title="Anyone can create an account"
            hint="Turn off to stop all new sign-ups, including people you have invited. Students who already have an account still sign in." />
          <Check name="email_code" defaultChecked={emailCode} title="Confirm email addresses with a 6-digit code"
            hint="Keep this on. Turn it off only if your emails are not arriving. While it is off, invited people do not get their course by themselves: add them after they sign up." />
        </div>
      </Card>
      {sells && (
        <Card title="Checkout">
          <Check name="online_payments" defaultChecked={onlinePayments} title="Students can pay online"
            hint="Turn off to hide UPI and card payment at checkout. Students can then join only with a discount code, or when you add them." />
        </Card>
      )}
      <Card title="Class recordings">
        <div className="fld">
          <label htmlFor="replay_months">Months students keep access after their batch ends</label>
          <input id="replay_months" name="replay_months" type="number" min={1} max={60} required defaultValue={replayMonths} className="in-t" style={{ maxWidth: 140 }} />
          <p className="hint">Used when you add someone and leave the end date empty. It does not change people already added.</p>
        </div>
      </Card>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  )
}
