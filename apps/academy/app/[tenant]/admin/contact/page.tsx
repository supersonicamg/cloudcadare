import { requireAccess } from '@/lib/dal'
import { Card, PageHeader } from '../_components/ui'
import { ContactForm } from './form'

export const metadata = { title: 'Contact details' }

export default async function Contact() {
  const a = await requireAccess({ permission: 'tenant.branding.manage', feature: 'core.branding' }, '/admin/contact')
  const { data } = await a.db.from('tenant_branding').select('contact').eq('tenant_id', a.bundle.tenant.id).single()
  const c = (data?.contact ?? {}) as { whatsapp?: string; phone?: string; email?: string; address?: string }
  return (
    <>
      <PageHeader back={{ href: '/admin/settings', label: 'Settings' }} title="Contact details" lead="How students and visitors reach you. These show on your website, sign-in pages and checkout." />
      <Card className="narrow">
        <ContactForm whatsapp={c.whatsapp ?? ''} phone={c.phone ?? ''} email={c.email ?? ''} address={c.address ?? ''} />
      </Card>
    </>
  )
}
