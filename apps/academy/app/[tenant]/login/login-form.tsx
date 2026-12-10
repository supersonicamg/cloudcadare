'use client'

import Link from 'next/link'
import { signIn } from './actions'
import { CourseContext, Field, FormError, useAuthForm, type LoginContext } from './auth-fields'

export function LoginForm({ next, context }: { next: string; context?: LoginContext }) {
  const { state, pending, formProps } = useAuthForm(signIn)
  return (
    <form {...formProps} className="auth-box">
      {context && <CourseContext context={context} intro="Log in to continue with" />}
      <div>
        <h1 className="t-title">{context ? 'Log in to buy this course' : 'Welcome back'}</h1>
        <p className="t-lead" style={{ marginTop: 8 }}>Log in to carry on where you left off.</p>
      </div>
      <input type="hidden" name="next" value={next} />
      <Field state={state} name="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" />
      <Field state={state} name="password" label="Password" type="password" autoComplete="current-password"
        aside={<Link className="fld-aside" href="/forgot-password">Forgot password?</Link>} />
      <FormError state={state} />
      <button className="btn btn-full" disabled={pending} aria-busy={pending}>{pending ? 'Logging in…' : 'Log in'}</button>
    </form>
  )
}
