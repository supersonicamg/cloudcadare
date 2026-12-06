import { domainMapFromEnv } from '@educore/tenancy'

export const baseDomain = () => process.env.BASE_DOMAIN ?? 'localhost'
export const platformName = () => process.env.PLATFORM_NAME ?? 'EduCore'

/** Redis configured = the domain map is authoritative. */
export const isStrictDomainMap = () => Boolean(process.env.UPSTASH_REDIS_REST_URL)

export const domainMap = () => domainMapFromEnv()

/**
 * The public address of this academy, for share links, the sitemap and canonical tags. One academy per deployment (plan/14),
 * so SITE_URL (e.g. https://www.finopstrainings.com) is the answer; without it, fall back to <slug>.<BASE_DOMAIN>.
 */
export function siteOrigin(slug: string): string {
  const set = process.env.SITE_URL?.trim().replace(/\/+$/, '')
  if (set) return set
  const base = baseDomain()
  if (base === 'localhost') return `http://${slug}.localhost:${process.env.PORT ?? '3000'}`
  return `https://${slug}.${base}`
}

/** The banner shown when a link is shared (WhatsApp, LinkedIn, X). Made by scripts/og-banner/render.mjs. */
export const SHARE_IMAGE = { url: '/cloudcadre/brand/og-image.png', width: 1200, height: 630 }
