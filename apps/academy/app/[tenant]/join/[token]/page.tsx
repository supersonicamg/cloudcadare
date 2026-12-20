import { Suspense } from 'react'
import Link from 'next/link'
import { readInvite } from '@educore/core/accounts/privileged'
import { getShell } from '@/lib/shell'
import { waHref } from '../../_components/v11-bars'
import { AuthFoot } from '../../login/auth-foot'
import { AuthFrame } from '../../login/auth-frame'
import { JoinForm } from './join-form'

export const metadata = { title: 'Join your course', robots: { index: false, follow: false }, referrer: 'no-referrer' as const }

const WHY = {
  expired: { title: 'This link has run out', text: 'Invite links work for 14 days. Ask the academy to send you a new one.' },
  used: { title: 'This invite was already used', text: 'Log in with your email and password. Forgot the password? You can set a new one from the log in page.' },
  bad: { title: 'This link does not work', text: 'Copy the whole link from the email, or ask the academy to send it again.' },
}

async function Content({ params, tenantId }: { params: Promise<{ token: string }>; tenantId: string }) {
  const { token } = await params
  const found = await readInvite(tenantId, token)
  if (!('invite' in found)) {
    const why = WHY[found.problem]
    return (
      <>
        <div className="auth-box">
          <div>
            <h1 className="t-title">{why.title}</h1>
            <p className="t-lead" style={{ marginTop: 8 }}>{why.text}</p>
          </div>
          <Link className="btn btn-full" href="/login">Log in</Link>
        </div>
      </>
    )
  }
  const { invite } = found
  return (
    <>
      <JoinForm token={token} email={invite.email} name={invite.name ?? ''} phone={invite.phone ?? ''} what={invite.batch ? `${invite.course}, ${invite.batch}` : invite.course} />
      <AuthFoot><p>Already have your password? <Link className="link link-s" href="/login">Log in</Link></p></AuthFoot>
    </>
  )
}

export default async function JoinPage(props: PageProps<'/[tenant]/join/[token]'>) {
  const { brand, home, bundle } = await getShell()
  return (
    <AuthFrame brand={brand} months={home?.program?.months} helpHref={waHref(brand, 'Hi, I need help joining my course.')}>
      <Suspense fallback={<div className="auth-box" aria-busy />}>
        <Content params={props.params} tenantId={bundle.tenant.id} />
      </Suspense>
    </AuthFrame>
  )
}
