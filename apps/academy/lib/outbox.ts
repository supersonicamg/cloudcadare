import 'server-only'
import { after } from 'next/server'
import { processOutbox } from '@educore/core/notifications'
import { siteOrigin } from '@/lib/env'

/**
 * Where an academy's pages live, for links inside emails, certificate verify links and the UPI page. One academy per
 * deployment, so SITE_URL (the public address, e.g. https://finopstrainings.com) wins; without it <slug>.<BASE_DOMAIN>.
 * Dev: http://<slug>.localhost:3000.
 */
export function tenantOrigin(slug: string): string {
  return siteOrigin(slug)
}

/** Send what the last action queued (receipts, certificates) once the response is on its way. Never throws into the action. */
export function kickOutbox() {
  after(async () => {
    try { await processOutbox({ origin: tenantOrigin }) } catch (e) { console.error('outbox:', e instanceof Error ? e.message : e) }
  })
}
