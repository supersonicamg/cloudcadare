import 'server-only'
import type { ReactNode } from 'react'
import { readBatchFolder } from '@educore/core/media'
import { parseFolderLink } from '@educore/core/media/library'
import type { Access } from '@/lib/dal'

/** How many files arrived in a batch's SharePoint folder since the last import. The listing is kept for five minutes. */
const counted = new Map<string, { at: number; n: number }>()

export async function NewFiles({ a, batchId, courseId, folder, seen, now, children }: {
  a: Access; batchId: string; courseId: string; folder: string; seen: string[]; now: number; children: (n: number) => ReactNode
}) {
  const link = parseFolderLink(folder)
  if (!link) return null
  const key = `${batchId}:${courseId}:${folder}:${seen.length}`
  let entry = counted.get(key)
  if (!entry || now - entry.at > 5 * 60_000) {
    try {
      const view = await readBatchFolder({ tenant: { id: a.bundle.tenant.id, slug: a.bundle.tenant.slug }, courseId, batchId }, link)
      const old = new Set(seen)
      const waiting = [...view.plan.sessions.flatMap((s) => [...(s.video ? [s.video] : []), ...s.files]), ...view.plan.loose]
      entry = { at: now, n: waiting.filter((f) => !old.has(`${f.driveId}:${f.itemId}`)).length }
      counted.set(key, entry)
    } catch (e) {
      console.error('new files:', e instanceof Error ? e.message : e)
      return null
    }
  }
  return entry.n ? children(entry.n) : null
}
