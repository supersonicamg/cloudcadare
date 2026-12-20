import Link from 'next/link'
import { requireAccess } from '@/lib/dal'
import { safeAdminNext } from '@/lib/admin-next'
import { EnrolForm } from './enrol-form'
import { Card, Chip, PageHeader } from '../_components/ui'

export const metadata = { title: 'My account' }

export default async function Security({ searchParams }: PageProps<'/[tenant]/admin/security'>) {
  const { next: rawNext } = await searchParams
  const next = safeAdminNext(Array.isArray(rawNext) ? rawNext[0] : rawNext)
  const a = await requireAccess({ permission: 'member.view' }, '/admin/security')
  const { data } = await a.db.auth.mfa.listFactors()
  const enrolled = (data?.totp.length ?? 0) > 0
  const verified = a.principal.aal === 'aal2'

  return (
    <>
      <PageHeader back={{ href: '/admin/settings', label: 'Settings' }} title="My account" lead="Your own sign-in. Changing prices, access or settings needs a second check: a 6-digit code from an app on your phone." />
      <div className="stack narrow">
      <Card title="Name and password" lead={a.memberName}>
        <p className="small">These are changed on your own account pages, the same ones students use.</p>
        <div className="acts-row" style={{ marginTop: 10 }}>
          <Link className="btn btn-line sm" href="/account">Change name or photo</Link>
          <Link className="btn btn-line sm" href="/account/security">Change password</Link>
        </div>
      </Card>
      <Card title="Code from your phone" aside={<Chip tone={enrolled ? 'ok' : 'warn'} dot>{enrolled ? 'On' : 'Not set up'}</Chip>}>
        {enrolled ? (
          <div className="stack" style={{ gap: 12, justifyItems: 'start' }}>
            <p>The second check is <b>on</b> for your account.</p>
            <p className="small">{verified ? 'You have already entered your code this time.' : 'You will be asked for a code when you open one of those pages.'}</p>
            {!verified && <Link href={`/admin/mfa?next=${encodeURIComponent(next)}`} className="btn">Enter my code now</Link>}
          </div>
        ) : (
          <>
            {next !== '/admin' && <p className="msg info" style={{ marginBottom: 16 }}>The page you opened needs this. Set it up once, then you will go straight back.</p>}
            <EnrolForm next={next} />
          </>
        )}
      </Card>
      </div>
    </>
  )
}
