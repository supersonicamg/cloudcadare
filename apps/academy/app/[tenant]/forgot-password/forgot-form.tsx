'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { AuthFoot } from '../login/auth-foot'
import { Field, FormError, useAuthForm } from '../login/auth-fields'
import { requestReset, setNewPassword } from './actions'

/** Two steps on one page: the email, then the code with the new password. */
export function ForgotForm() {
  const ask = useAuthForm(requestReset)
  const set = useAuthForm(setNewPassword)
  const email = ask.state.sentTo

  // "Send again" opens after a few seconds, the same limit the server keeps.
  const [wait, setWait] = useState(10)
  const [seen, setSeen] = useState(ask.state)
  if (seen !== ask.state) {
    setSeen(ask.state)
    if (ask.state.sentTo) setWait(10)
  }
  useEffect(() => {
    const t = setInterval(() => setWait((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(t)
  }, [])

  if (!email) {
    return (
      <>
        <form {...ask.formProps} className="auth-box">
          <div>
            <h1 className="t-title">Reset your password</h1>
            <p className="t-lead" style={{ marginTop: 8 }}>Enter your email and we will send you a 6-digit code.</p>
          </div>
          <Field state={ask.state} name="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" />
          <FormError state={ask.state} />
          <button className="btn btn-full" disabled={ask.pending} aria-busy={ask.pending}>{ask.pending ? 'Sending…' : 'Email me a code'}</button>
        </form>
        <AuthFoot><p>Remembered it? <Link className="link link-s" href="/login">Log in</Link></p></AuthFoot>
      </>
    )
  }

  return (
    <>
      <div className="auth-box">
        <div>
          <h1 className="t-title">Choose a new password</h1>
          <p className="t-lead" style={{ marginTop: 8 }}>
            If <b>{email}</b> has an account, we sent it a code. Use the same email you signed up with.{' '}
            {/* A full load, so the page starts again at the email step. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="link" style={{ minHeight: 0, fontSize: 'inherit' }} href="/forgot-password">Change email</a>
          </p>
        </div>
        <form {...set.formProps}>
          <input type="hidden" name="email" value={email} />
          <Field state={set.state} name="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus
            hint="It works for 10 minutes." />
          <Field state={set.state} name="password" label="New password" type="password" autoComplete="new-password" hint="At least 8 characters." />
          <FormError state={set.state} />
          <button className="btn btn-full" disabled={set.pending} aria-busy={set.pending}>{set.pending ? 'Saving…' : 'Save new password'}</button>
        </form>
      </div>
      <AuthFoot>
        <form {...ask.formProps}>
          <input type="hidden" name="email" value={email} />
          <FormError state={ask.state} />
          <p role="status">
            No email yet? Check your spam or junk folder, or{' '}
            <button type="submit" disabled={wait > 0 || ask.pending} className="link link-s">
              {wait > 0 ? <span>send again in <span className="tnum">{wait}s</span></span> : ask.pending ? 'Sending…' : 'send it again'}
            </button>
          </p>
        </form>
        <p><Link className="link link-s" href="/login">Back to log in</Link></p>
      </AuthFoot>
    </>
  )
}
