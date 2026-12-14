import { timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { importRecordings, recordingsConfig } from '@educore/core/media'
import { isEnabled } from '@educore/features'
import { loadTenantBundle } from '@educore/tenancy/privileged/load-tenant'

// Called by a scheduler every 10 to 15 minutes on the academy's own address. Brings new class recordings from
// SharePoint into Mux as hidden topics. Needs CRON_SECRET; without it the route does not exist.

export async function GET(request: Request, ctx: RouteContext<'/[tenant]/api/cron/recordings'>) {
  const secret = process.env.CRON_SECRET
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const ok = Boolean(secret) && given.length === secret!.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret!))
  const { tenant } = await ctx.params
  if (!ok || recordingsConfig()?.academy !== tenant) return new Response('Not found', { status: 404 })
  const bundle = await loadTenantBundle(tenant)
  if (!bundle || !isEnabled(bundle.features, 'content.video')) return new Response('Not found', { status: 404 })
  const report = await importRecordings({ id: bundle.tenant.id, slug: tenant })
  if (report.ready) revalidateTag(`tenant:${bundle.tenant.id}:catalog`, { expire: 0 })
  return Response.json(report, { headers: { 'Cache-Control': 'no-store' } })
}
