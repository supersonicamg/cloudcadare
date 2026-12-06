import type { Metadata } from 'next'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { FeatureProvider } from '@educore/features/react'
import { PLACEHOLDER_SLUG } from '@educore/tenancy'
import { Sprite } from '@educore/ui/marks'
import { tokensToCss } from '@educore/ui/tokens'
import { SHARE_IMAGE, siteOrigin } from '@/lib/env'
import { getTenantBundle } from '@/lib/tenant'
import { NavFeedback } from './_components/nav-feedback'
import '../globals.css'

// The set of academies is unbounded and only known at request time, so the first render of each academy
// waits for its (cached) tenant bundle. After that, `use cache` serves it. Do not move this flag lower.
export const instant = false

// Cache Components requires at least one value for every root param. Real academies render on demand
// and are then cached; this one only lets `next build` prerender the shell.
export function generateStaticParams() {
  return [{ tenant: PLACEHOLDER_SLUG }]
}

export async function generateMetadata(): Promise<Metadata> {
  const b = await getTenantBundle()
  if (!b) return {}
  const name = b.branding.displayName
  const description = b.branding.tagline ?? undefined
  return {
    // Makes every relative URL below (share image, icons) absolute. WhatsApp and the others ignore relative image links.
    metadataBase: new URL(siteOrigin(b.tenant.slug)),
    title: { default: name, template: `%s · ${name}` },
    description,
    applicationName: name,
    // One academy per deployment (plan/14), so the icons are plain files in public/.
    icons: { icon: '/cloudcadre/brand/icon-192.png', apple: '/cloudcadre/brand/apple-icon.png' },
    // The link preview. A page that sets its own openGraph replaces this whole object, so repeat the image there.
    openGraph: {
      type: 'website', siteName: name, title: name, description, locale: 'en_IN',
      images: [{ ...SHARE_IMAGE, alt: description ? `${name}: ${description}` : name }],
    },
    twitter: { card: 'summary_large_image', title: name, description, images: [SHARE_IMAGE.url] },
  }
}

export default async function RootLayout({ children }: LayoutProps<'/[tenant]'>) {
  const bundle = await getTenantBundle()
  if (!bundle) notFound()

  return (
    <html lang={bundle.tenant.defaultLocale.split('-')[0]} className="h-full">
      <head>
        {/* Safe: tokensToCss only emits pattern-validated values. */}
        <style dangerouslySetInnerHTML={{ __html: tokensToCss(bundle.branding.tokens) }} />
      </head>
      <body className="min-h-full">
        {/* useSearchParams has no value while prerendering. */}
        <Suspense fallback={null}><NavFeedback /></Suspense>
        <Sprite />
        <FeatureProvider snapshot={bundle.features}>{children}</FeatureProvider>
      </body>
    </html>
  )
}
