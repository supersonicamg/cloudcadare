'use client'

import { useActionState } from 'react'
import { Field, Msg } from '../_components/ui'
import { refund, type RefundState } from './actions'

export function RefundForm({ orderId, left }: { orderId: string; left: string }) {
  const [s, action, pending] = useActionState<RefundState, FormData>(refund.bind(null, orderId), {})
  return (
    <form action={action} className="form">
      <div className="f2">
        <Field id="amount" label="Amount (₹)" hint={`Leave blank to refund all that is left (${left}).`}><input id="amount" name="amount" inputMode="decimal" placeholder={left} className="in-t" /></Field>
        <Field id="reason" label="Reason"><input id="reason" name="reason" maxLength={300} className="in-t" /></Field>
      </div>
      <label className="chk"><input type="checkbox" name="revoke" defaultChecked /> <span>Take away their access to the course</span></label>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">Refund sent.</Msg>}
      <div><button className="btn btn-line" disabled={pending} aria-busy={pending}>{pending ? 'Refunding…' : 'Refund'}</button></div>
    </form>
  )
}
