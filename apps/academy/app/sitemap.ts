import type { MetadataRoute } from 'next'
import { isEnabled } from '@educore/features'
import { cachedCourses } from '@/lib/catalog'
import { siteOrigin } from '@/lib/env'
import { notFound } from 'next/navigation'
import { tenantFromHost } from '@/lib/dal'

// Metadata files live at the root of app/ (Next ignores robots and manifest anywhere else), outside the [tenant] root params, so the academy comes from the Host header, the same way the proxy finds it.
const bundleOrNotFound = async () => (await tenantFromHost()) ?? notFound()

// Served at /sitemap.xml: the public pages only (home, pricing, about, the courses).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const bundle = await bundleOrNotFound()
  const origin = siteOrigin(bundle.tenant.slug)
  const pages: MetadataRoute.Sitemap = [{ url: `${origin}/`, changeFrequency: 'weekly', priority: 1 }]
  // /pricing exists only for the aurora theme (it answers 404 otherwise).
  // /about, the same.
  if (bundle.branding.themeKey === 'aurora') {
    pages.push({ url: `${origin}/pricing`, changeFrequency: 'weekly', priority: 0.8 })
    pages.push({ url: `${origin}/about`, changeFrequency: 'monthly', priority: 0.6 })
  }
  if (isEnabled(bundle.features, 'catalog.courses')) {
    const courses = await cachedCourses(bundle.tenant.id)
    if (courses.length !== 1) pages.push({ url: `${origin}/courses`, changeFrequency: 'weekly', priority: 0.7 })
    for (const c of courses) pages.push({ url: `${origin}/courses/${c.slug}`, changeFrequency: 'weekly', priority: 0.9 })
  }
  return pages
}
