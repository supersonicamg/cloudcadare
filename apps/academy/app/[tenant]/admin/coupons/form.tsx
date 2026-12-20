'use client'

import { useActionState } from 'react'
import { Field, Msg } from '../_components/ui'
import { Ico } from '../_components/icons'
import { createCoupon, type CouponFormState } from './actions'

export function CouponCreateForm() {
  const [s, action, pending] = useActionState<CouponFormState, FormData>(createCoupon, {})
  return (
    <form action={action} className="form">
      <Field id="code" label="Code" hint="What students type."><input id="code" name="code" required autoComplete="off" placeholder="DIWALI20" className="in-t" style={{ textTransform: 'uppercase' }} /></Field>
      <div className="f2">
        <Field id="type" label="Kind of discount"><select id="type" name="type" className="in-t"><option value="percent">Percent off</option><option value="fixed">Rupees off</option></select></Field>
        <Field id="value" label="How much" hint="A percentage, or rupees."><input id="value" name="value" inputMode="decimal" required className="in-t" /></Field>
      </div>
      <details className="disc">
        <summary><Ico n="down" />Limits (optional)</summary>
        <div className="form pn-nest">
          <Field id="ends_on" label="Last day it works"><input id="ends_on" name="ends_on" type="date" className="in-t sm" /></Field>
          <Field id="max_redemptions" label="Total uses" hint="Empty means no limit."><input id="max_redemptions" name="max_redemptions" inputMode="numeric" className="in-t sm" /></Field>
          <Field id="per_member" label="Uses per student"><input id="per_member" name="per_member" inputMode="numeric" defaultValue="1" className="in-t sm" /></Field>
          <Field id="max_discount" label="Biggest discount (₹)" hint="For percent codes."><input id="max_discount" name="max_discount" inputMode="decimal" className="in-t sm" /></Field>
          <Field id="min_order" label="Smallest price it works on (₹)"><input id="min_order" name="min_order" inputMode="decimal" className="in-t sm" /></Field>
        </div>
      </details>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">Code made. Copy it from the list and send it to your students.</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Making…' : 'Make code'}</button></div>
    </form>
  )
}
