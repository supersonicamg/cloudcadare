import { timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { autoImportFolders, finishVideos, importRecordings, recordingsConfig } from '@educore/core/media'
import { isEnabled } from '@educore/features'
import { loadTenantBundle } from '@educore/tenancy/privileged/load-tenant'

// Called by a scheduler every 10 to 15 minutes on the academy's own address. Finishes the videos picked from SharePoint,
// adds new videos from the folders of batches that have automatic adding on, and for the academy with a recordings
// folder brings new class recordings in as hidden topics. Needs CRON_SECRET; without it the route does not exist.

export async function GET(request: Request, ctx: RouteContext<'/[tenant]/api/cron/recordings'>) {
  const secret = process.env.CRON_SECRET
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const ok = Boolean(secret) && given.length === secret!.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret!))
  if (!ok) return new Response('Not found', { status: 404 })
  const { tenant } = await ctx.params
  const bundle = await loadTenantBundle(tenant)
  if (!bundle || !isEnabled(bundle.features, 'content.video')) return new Response('Not found', { status: 404 })
  const finished = await finishVideos(bundle.tenant.id)
  const folders = await autoImportFolders({ id: bundle.tenant.id, slug: tenant }, {
    documents: isEnabled(bundle.features, 'content.documents'), downloads: isEnabled(bundle.features, 'content.downloads'),
  })
  const report = recordingsConfig()?.academy === tenant ? await importRecordings({ id: bundle.tenant.id, slug: tenant }) : null
  if (finished.ready || report?.ready || folders.some((f) => f.sessions)) revalidateTag(`tenant:${bundle.tenant.id}:catalog`, { expire: 0 })
  return Response.json({ finished, folders, imported: report }, { headers: { 'Cache-Control': 'no-store' } })
}
