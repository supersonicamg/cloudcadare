'use client'

import { acceptInvite, type JoinState } from '../actions'
import { Field, FormError, useAuthForm } from '../../login/auth-fields'

export function JoinForm({ token, email, name, phone, what }: { token: string; email: string; name: string; phone: string; what: string }) {
  const { state, pending, formProps } = useAuthForm<JoinState>(acceptInvite.bind(null, token))
  return (
    <form {...formProps} className="auth-box">
      <div>
        <h1 className="t-title">{state.exists ? 'Enter your password' : 'Choose a password'}</h1>
        <p className="t-lead" style={{ marginTop: 8 }}>You are invited to <b>{what}</b>. This is your sign-in: <b>{email}</b></p>
      </div>
      <input type="hidden" name="username" autoComplete="username" value={email} />
      <Field state={state} name="name" label="Full name" autoComplete="name" maxLength={80} defaultValue={name}
        hint="Write it the way you want it on your certificate." />
      <Field state={state} name="whatsapp" label="WhatsApp number (optional)" type="tel" autoComplete="tel" placeholder="98765 43210" defaultValue={phone} required={false}
        hint="For class links. Outside India, start with + and your country code." />
      <Field state={state} name="password" label="Password" type="password" autoComplete={state.exists ? 'current-password' : 'new-password'}
        hint={state.exists ? 'The one you already use here.' : 'At least 8 characters.'} />
      <FormError state={state} />
      <button className="btn btn-full" disabled={pending} aria-busy={pending}>{pending ? 'Opening your course…' : 'Open my course'}</button>
    </form>
  )
}
