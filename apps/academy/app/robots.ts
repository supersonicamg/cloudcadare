import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/lib/env'
import { notFound } from 'next/navigation'
import { tenantFromHost } from '@/lib/dal'

// Metadata files live at the root of app/ (Next ignores robots and manifest anywhere else), outside the [tenant] root params, so the academy comes from the Host header, the same way the proxy finds it.
const bundleOrNotFound = async () => (await tenantFromHost()) ?? notFound()

// Served at /robots.txt. Public pages are open; the signed-in areas are not for search engines.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { tenant } = await bundleOrNotFound()
  const origin = siteOrigin(tenant.slug)
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/dashboard', '/learn', '/progress', '/checkout', '/orders', '/api', '/login', '/logout'] },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  }
}
