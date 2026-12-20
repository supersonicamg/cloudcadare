'use client'

import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { saveContact } from './actions'

export function ContactForm({ whatsapp, phone, email, address }: { whatsapp: string; phone: string; email: string; address: string }) {
  const [s, onSubmit, pending] = useKeepForm(saveContact)
  return (
    <form onSubmit={onSubmit} className="form">
      <Field id="whatsapp" label="WhatsApp number" hint="Every WhatsApp button on your website opens a chat with this number. Empty: the buttons are hidden.">
        <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={whatsapp} className="in-t" placeholder="98765 43210" />
      </Field>
      <Field id="phone" label="Phone number" optional hint="Shown at the bottom of every page.">
        <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={phone} className="in-t" />
      </Field>
      <Field id="email" label="Email" optional><input id="email" name="email" type="email" defaultValue={email} className="in-t" placeholder="hello@youracademy.com" /></Field>
      <Field id="address" label="Address" optional><textarea id="address" name="address" rows={3} maxLength={200} defaultValue={address} className="in-t area" /></Field>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save contact details'}</button></div>
    </form>
  )
}
