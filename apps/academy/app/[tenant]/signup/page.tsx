import { Suspense } from 'react'
import Link from 'next/link'
import type { BrandInfo } from '@educore/ui/theme'
import { getShell } from '@/lib/shell'
import { AuthFrame, AuthTop } from '../login/auth-frame'
import { entryContext, withNext } from '../login/context'
import { SignUpForm } from './signup-form'

export const metadata = { title: 'Create account' }

async function Content({ searchParams, tenantId, brand, facts }: {
  searchParams: PageProps<'/[tenant]/signup'>['searchParams']; tenantId: string; brand: BrandInfo; facts?: Array<{ label: string; value: string; note?: string }>
}) {
  const { next, email } = await searchParams
  // The link in the invite email carries the address that is on the learner list.
  const invitedEmail = typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined
  const entry = await entryContext(next, tenantId)
  return (
    <>
      <AuthTop brand={brand}><span className="ask">Have an account? </span><Link className="link link-s" href={withNext('/login', entry.next)}>Log in</Link></AuthTop>
      <SignUpForm {...entry} invitedEmail={invitedEmail} facts={invitedEmail ? undefined : facts} />
    </>
  )
}

export default async function SignUpPage(props: PageProps<'/[tenant]/signup'>) {
  const { brand, home, bundle } = await getShell()
  // The home page shows neither the batch date nor the fee, so both come from the batch here.
  const batch = home?.batch
  const facts = home && [
    ...(batch ? [{ label: 'Next batch', value: batch.date }] : []),
    ...home.hero.facts,
    ...(batch ? [{ label: batch.fee.title, value: batch.fee.amount, note: batch.fee.per }] : []),
  ]
  return (
    <AuthFrame brand={brand} photo={home?.authPhoto}>
      <Suspense fallback={<><AuthTop brand={brand} /><div className="auth-box" aria-busy /></>}>
        <Content searchParams={props.searchParams} tenantId={bundle.tenant.id} brand={brand} facts={facts} />
      </Suspense>
    </AuthFrame>
  )
}
