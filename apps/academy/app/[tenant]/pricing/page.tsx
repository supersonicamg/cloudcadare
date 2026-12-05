import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getShell } from '@/lib/shell'

export const metadata: Metadata = { title: 'Pricing' }

/** The fee and the next batch, on their own page. Only for an academy whose theme and content provide it. */
export default async function PricingPage() {
  const { theme, brand, nav, account, site, home } = await getShell({ home: true })
  if (!theme.PricingPage || !home?.batch) notFound()
  return (
    <theme.SiteLayout brand={brand} nav={nav} account={account} site={site}>
      <theme.PricingPage brand={brand} content={home} />
    </theme.SiteLayout>
  )
}
