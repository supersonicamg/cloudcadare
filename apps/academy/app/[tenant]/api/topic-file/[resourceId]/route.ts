import { cookies } from 'next/headers'
import { z } from 'zod'
import { createServerDb, getPlane } from '@educore/auth'
import { signedFileUrl } from '@educore/core/media'
import { resolveTenantFromHost } from '@/lib/dal'

// A file that belongs to a topic as study material (PDF, picture, or a file the staff chose to let learners download).
// The bucket is private: this route first proves the person may read the TOPIC (row-level security on lesson_resources
// follows the lesson: enrolled and not expired, a free preview, or staff), then redirects to a link that lasts one minute.

const noStore = { 'Cache-Control': 'private, no-store' }

export async function GET(_request: Request, { params }: RouteContext<'/[tenant]/api/topic-file/[resourceId]'>) {
  const { resourceId } = await params
  if (!z.uuid().safeParse(resourceId).success) return new Response('Not found', { status: 404, headers: noStore })
  const bundle = await resolveTenantFromHost()
  if (!bundle) return new Response('Not found', { status: 404, headers: noStore })
  const tenantId = bundle.tenant.id

  const db = createServerDb(getPlane(bundle.tenant.planeId), await cookies())
  const { data: claims } = await db.auth.getClaims()
  if (!claims?.claims) return new Response('Sign in to open this file', { status: 401, headers: noStore })

  const { data: r } = await db.from('lesson_resources').select('kind, media_asset_id, allow_download, lesson_id')
    .eq('id', resourceId).is('deleted_at', null).maybeSingle()
  if (!r?.media_asset_id) return new Response('Not found', { status: 404, headers: noStore })
  const { data: topic } = await db.from('lessons').select('id').eq('id', r.lesson_id).eq('is_published', true).is('deleted_at', null).maybeSingle()
  if (!topic) return new Response('Not found', { status: 404, headers: noStore })
  // PDFs and pictures are shown in the page. Other files only when staff switched "Download" on for them.
  const inline = r.kind === 'pdf' || r.kind === 'image'
  if (!inline && !r.allow_download) return new Response('Not found', { status: 404, headers: noStore })

  const url = await signedFileUrl(tenantId, r.media_asset_id)
  if (!url) return new Response('Not found', { status: 404, headers: noStore })
  return new Response(null, { status: 302, headers: { Location: url, ...noStore } })
}
