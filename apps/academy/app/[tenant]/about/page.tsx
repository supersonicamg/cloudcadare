import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getShell } from '@/lib/shell'

export const metadata: Metadata = {
  title: 'About us',
  description: 'We teach cloud the way the job works: real labs, a mentor who checks your work, and mock interviews.',
}

/** Who we are and what we are here to do. Only for an academy whose theme and content provide it. */
export default async function AboutPage() {
  const { theme, brand, nav, account, site, about } = await getShell({ home: true })
  if (!theme.AboutPage || !about) notFound()
  return (
    <theme.SiteLayout brand={brand} nav={nav} account={account} site={site}>
      <theme.AboutPage brand={brand} content={about} />
    </theme.SiteLayout>
  )
}
