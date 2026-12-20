import { timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { finishVideos, importRecordings, recordingsConfig } from '@educore/core/media'
import { isEnabled } from '@educore/features'
import { loadTenantBundle } from '@educore/tenancy/privileged/load-tenant'

// Called by a scheduler every 10 to 15 minutes on the academy's own address. Finishes the videos staff picked from
// SharePoint, and for the academy with an automatic folder brings new class recordings in as hidden topics. Needs
// CRON_SECRET; without it the route does not exist.

export async function GET(request: Request, ctx: RouteContext<'/[tenant]/api/cron/recordings'>) {
  const secret = process.env.CRON_SECRET
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const ok = Boolean(secret) && given.length === secret!.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret!))
  if (!ok) return new Response('Not found', { status: 404 })
  const { tenant } = await ctx.params
  const bundle = await loadTenantBundle(tenant)
  if (!bundle || !isEnabled(bundle.features, 'content.video')) return new Response('Not found', { status: 404 })
  const finished = await finishVideos(bundle.tenant.id)
  const report = recordingsConfig()?.academy === tenant ? await importRecordings({ id: bundle.tenant.id, slug: tenant }) : null
  if (finished.ready || report?.ready) revalidateTag(`tenant:${bundle.tenant.id}:catalog`, { expire: 0 })
  return Response.json({ finished, imported: report }, { headers: { 'Cache-Control': 'no-store' } })
}
