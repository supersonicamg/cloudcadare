import { Suspense } from 'react'
import Link from 'next/link'
import { getShell } from '@/lib/shell'
import { waHref } from '../_components/v11-bars'
import { AuthFoot } from './auth-foot'
import { AuthFrame } from './auth-frame'
import { entryContext, withNext } from './context'
import { LoginForm } from './login-form'

export const metadata = { title: 'Log in' }

async function Content({ searchParams, tenantId }: { searchParams: PageProps<'/[tenant]/login'>['searchParams']; tenantId: string }) {
  const { next } = await searchParams
  const entry = await entryContext(next, tenantId)
  return (
    <>
      <LoginForm {...entry} />
      <AuthFoot><p>New here? <Link className="link link-s" href={withNext('/signup', entry.next)}>Create an account</Link></p></AuthFoot>
    </>
  )
}

export default async function LoginPage(props: PageProps<'/[tenant]/login'>) {
  const { brand, home, bundle } = await getShell()
  return (
    <AuthFrame brand={brand} months={home?.program?.months} helpHref={waHref(brand, 'Hi, I cannot log in.')}>
      {/* searchParams is request-time data: it streams inside Suspense under Cache Components. */}
      <Suspense fallback={<div className="auth-box" aria-busy />}>
        <Content searchParams={props.searchParams} tenantId={bundle.tenant.id} />
      </Suspense>
    </AuthFrame>
  )
}
