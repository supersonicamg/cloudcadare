import type { MetadataRoute } from 'next'
import { notFound } from 'next/navigation'
import { tenantFromHost } from '@/lib/dal'

// Metadata files live at the root of app/ (Next ignores robots and manifest anywhere else), outside the [tenant] root params, so the academy comes from the Host header, the same way the proxy finds it.
const bundleOrNotFound = async () => (await tenantFromHost()) ?? notFound()

// Served at /manifest.webmanifest: the name and icons when someone adds the site to a phone's home screen.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { branding } = await bundleOrNotFound()
  const primary = (branding.tokens as { primary?: unknown } | null)?.primary
  return {
    name: branding.displayName,
    description: branding.tagline ?? undefined,
    start_url: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: typeof primary === 'string' && /^#[0-9a-f]{6}$/i.test(primary) ? primary : '#0057FB',
    icons: [
      { src: '/cloudcadre/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/cloudcadre/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
