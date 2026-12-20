'use client'

import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import type { UpiSettings } from '@educore/core/commerce/upi'
import { saveUpi } from './upi-actions'

export function UpiForm({ s }: { s: UpiSettings }) {
  const [state, onSubmit, pending] = useKeepForm(saveUpi)
  return (
    <form onSubmit={onSubmit} className="form" autoComplete="off">
      <label className="chk">
        <input type="checkbox" name="enabled" defaultChecked={s.enabled} />
        <span>Accept UPI QR payments</span>
      </label>
      <div className="f2">
        <Field id="vpa" label="UPI ID" hint="Where the money goes. Check it twice: students pay to this ID.">
          <input id="vpa" name="vpa" defaultValue={s.vpa} placeholder="cloudcadre@okaxis" className="in-t" />
        </Field>
        <Field id="payee_name" label="Name shown to students" hint="They see this in their UPI app before paying.">
          <input id="payee_name" name="payee_name" defaultValue={s.payeeName} required maxLength={60} className="in-t" />
        </Field>
        <Field id="whatsapp_number" label="WhatsApp number for screenshots" hint="Students send their payment screenshot here.">
          <input id="whatsapp_number" name="whatsapp_number" type="tel" defaultValue={s.whatsappNumber} placeholder="+91 98765 43210" className="in-t" />
        </Field>
        <Field id="alert_email" label="Email for new payments" hint="Optional. Not sent yet: the payments list shows the count.">
          <input id="alert_email" name="alert_email" type="email" defaultValue={s.alertEmail} className="in-t" />
        </Field>
        <Field id="hours_text" label="When you check payments">
          <input id="hours_text" name="hours_text" defaultValue={s.hoursText} placeholder="9am to 9pm, Mon to Sat" maxLength={80} className="in-t" />
        </Field>
        <Field id="sla_text" label="How long it takes">
          <input id="sla_text" name="sla_text" defaultValue={s.slaText} placeholder="usually within 2 hours" maxLength={80} className="in-t" />
        </Field>
      </div>
      <label className="chk">
        <input type="checkbox" name="razorpay_coming_soon" defaultChecked={s.razorpayComingSoon} />
        <span>Show Razorpay as “Coming soon” at checkout, until its keys are saved</span>
      </label>
      {state.error && <Msg tone="bad">{state.error}</Msg>}
      {state.saved && <Msg tone="ok">{state.message}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  )
}
