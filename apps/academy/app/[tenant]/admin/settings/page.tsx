import Link from 'next/link'
import { isEnabled } from '@educore/features'
import { requireAccess } from '@/lib/dal'
import { paymentsOff } from '@/lib/online-payments'
import { rights } from '../_components/sections'
import { Card, PageHeader } from '../_components/ui'
import { Ico, type AdminIcon } from '../_components/icons'
import { SettingsForm } from './form'

export const metadata = { title: 'Settings' }

/* Everything that is set once and then left alone, in one place. */
export default async function Settings() {
  const a = await requireAccess({ permission: 'member.view' }, '/admin/settings')
  const r = rights(a)
  const places: { show: boolean; href: string; icon: AdminIcon; title: string; text: string }[] = [
    { show: r.website, href: '/admin/branding', icon: 'globe', title: 'Name and logo', text: 'What your website and emails look like' },
    { show: r.website, href: '/admin/contact', icon: 'phone', title: 'Contact details', text: 'WhatsApp, phone and email shown to students' },
    { show: r.paymentSetup, href: '/admin/payments', icon: 'card', title: 'How students pay', text: 'UPI ID, QR code and card payments' },
    { show: r.team, href: '/admin/team', icon: 'team', title: 'Team', text: 'Who helps you, and what each of them may do' },
    { show: r.activity, href: '/admin/activity', icon: 'clock', title: 'Activity log', text: 'Who changed what, and when' },
    { show: true, href: '/admin/security', icon: 'shield', title: 'My account', text: 'Your password and two-step code' },
  ]
  const form = r.settings ? await a.db.from('tenant_settings').select('auth, learning, commerce').eq('tenant_id', a.bundle.tenant.id).maybeSingle() : null
  if (form?.error) throw new Error('Settings could not be read')
  const auth = (form?.data?.auth ?? {}) as { open_signup?: boolean }
  const learning = (form?.data?.learning ?? {}) as { email_code?: string; replay_months?: number | string }
  return (
    <>
      <PageHeader title="Settings" />
      <div className="stack narrow">
        <Card>
          <div className="todo">
            {places.filter((p) => p.show).map((p) => (
              <Link key={p.href} href={p.href}>
                <span className="ti"><Ico n={p.icon} /></span>
                <span><b>{p.title}</b><span className="s">{p.text}</span></span>
                <Ico n="right" className="go" />
              </Link>
            ))}
          </div>
        </Card>
        {form && (
          <>
            <h2 className="h2">Sign-up and checkout</h2>
            <SettingsForm openSignup={auth.open_signup !== false} emailCode={learning.email_code !== 'off'} onlinePayments={!paymentsOff(form.data?.commerce)}
              replayMonths={Number(learning.replay_months) || 6} sells={isEnabled(a.bundle.features, 'commerce.checkout')} />
          </>
        )}
      </div>
    </>
  )
}
