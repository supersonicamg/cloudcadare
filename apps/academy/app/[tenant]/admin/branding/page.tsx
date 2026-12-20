import { DEFAULT_COLORS, parseTokens } from '@educore/ui/tokens'
import { requireAccess } from '@/lib/dal'
import { brandInfo } from '@/lib/brand'
import { BrandingForm } from './form'
import { LogoCard } from './logo'

export const metadata = { title: 'Name and logo' }

export default async function BrandingPage() {
  const a = await requireAccess({ permission: 'tenant.branding.manage', feature: 'core.branding' }, '/admin/branding')
  const { data } = await a.db.from('tenant_branding').select('display_name, tagline, tokens, logo_path').eq('tenant_id', a.bundle.tenant.id).single()
  const colors = { ...DEFAULT_COLORS, ...parseTokens(data?.tokens).colors }
  const name = data?.display_name ?? a.bundle.tenant.name
  const logo = brandInfo({ ...a.bundle.branding, logoPath: data?.logo_path ?? null }, '', 0).logoUrl
  return (
    <div className="stack">
      <BrandingForm displayName={name} tagline={data?.tagline ?? ''} primary={colors.primary} accent={colors.accent} />
      <LogoCard url={logo ?? null} name={name} />
    </div>
  )
}
