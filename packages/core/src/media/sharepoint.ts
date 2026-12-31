// Read-only Microsoft Graph calls for one SharePoint site. The app registration needs the application permission
// Sites.Selected and "read" on that site; it cannot see any other. Folders are walked one by one because Graph's
// change feed (delta) is not documented for Sites.Selected.

import type { FolderLink, LibraryFile } from './library'
import type { RecordingFile } from './recordings'

export class GraphError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

type Fetch = typeof fetch
interface DriveItem {
  id: string; name: string; size?: number; folder?: unknown; file?: { mimeType?: string }
  createdDateTime: string; lastModifiedDateTime: string
}
interface Page<T> { value: T[]; '@odata.nextLink'?: string }

const GRAPH = 'https://graph.microsoft.com/v1.0'
const SELECT = '$select=id,name,size,folder,file,createdDateTime,lastModifiedDateTime&$top=200'
const MAX_FOLDERS = 500
const MAX_LIBRARY_FILES = 600

export interface Azure { tenantId: string; clientId: string; clientSecret: string }

export async function sharePointClient(azure: Azure, fetcher: Fetch = fetch) {
  const res = await fetcher(`https://login.microsoftonline.com/${encodeURIComponent(azure.tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: azure.clientId, client_secret: azure.clientSecret, scope: 'https://graph.microsoft.com/.default' }),
  })
  const token = ((await res.json().catch(() => ({}))) as { access_token?: string }).access_token
  if (!token) throw new GraphError(401, 'Microsoft sign-in failed')

  async function get<T>(url: string): Promise<T> {
    const r = await fetcher(url.startsWith('http') ? url : `${GRAPH}${url}`, { headers: { authorization: `Bearer ${token}` } })
    if (!r.ok) throw new GraphError(r.status, `Microsoft Graph answered ${r.status}`)
    return (await r.json()) as T
  }

  async function all<T>(url: string): Promise<T[]> {
    const out: T[] = []
    let next: string | undefined = url
    while (next) {
      const page: Page<T> = await get<Page<T>>(next)
      out.push(...page.value)
      next = page['@odata.nextLink']
    }
    return out
  }

  async function walk(driveId: string, start: string): Promise<RecordingFile[]> {
    const files: RecordingFile[] = []
    const queue = [start]
    for (let seen = 0; queue.length && seen < MAX_FOLDERS; seen++) {
      for (const i of await all<DriveItem>(queue.shift()!)) {
        if (i.folder) queue.push(`/drives/${driveId}/items/${i.id}/children?${SELECT}`)
        else if (i.file) files.push({ driveId, itemId: i.id, name: i.name, mimeType: i.file.mimeType ?? null, size: i.size ?? 0, createdAt: i.createdDateTime, modifiedAt: i.lastModifiedDateTime })
      }
    }
    return files
  }

  return {
    async listFiles(siteUrl: string, folder: string): Promise<RecordingFile[]> {
      const u = new URL(siteUrl)
      const path = u.pathname.replace(/\/+$/, '')
      const site = await get<{ id: string }>(`/sites/${u.hostname}${path ? `:${path}` : ''}`)
      if (folder) {
        const drive = await get<{ id: string }>(`/sites/${site.id}/drive`)
        const encoded = folder.split('/').map(encodeURIComponent).join('/')
        return walk(drive.id, `/drives/${drive.id}/root:/${encoded}:/children?${SELECT}`)
      }
      const files: RecordingFile[] = []
      for (const d of await all<{ id: string }>(`/sites/${site.id}/drives?$select=id`)) files.push(...await walk(d.id, `/drives/${d.id}/root/children?${SELECT}`))
      return files
    },
    /** Every file under a folder someone linked to a batch (plan/20 §5), with the sub-folder it is in. */
    async listFolder(link: FolderLink): Promise<{ name: string; files: LibraryFile[] }> {
      let driveId: string, itemId: string, name: string
      if ('shareUrl' in link) {
        const item = await get<{ id: string; name: string; parentReference: { driveId: string } }>(`/shares/u!${Buffer.from(link.shareUrl).toString('base64url')}/driveItem`)
        ;({ id: itemId, name } = item)
        driveId = item.parentReference.driveId
      } else {
        const u = new URL(link.siteUrl)
        const path = u.pathname.replace(/\/+$/, '')
        const site = await get<{ id: string }>(`/sites/${u.hostname}${path ? `:${path}` : ''}`)
        const drive = await get<{ id: string }>(`/sites/${site.id}/drive`)
        const encoded = link.folder.split('/').map(encodeURIComponent).join('/')
        const root = await get<{ id: string; name: string }>(link.folder ? `/drives/${drive.id}/root:/${encoded}` : `/drives/${drive.id}/root`)
        driveId = drive.id
        itemId = root.id
        name = link.folder ? root.name : 'Documents'
      }
      const files: LibraryFile[] = []
      const queue = [{ id: itemId, folder: '' }]
      for (let seen = 0; queue.length && seen < MAX_FOLDERS && files.length < MAX_LIBRARY_FILES; seen++) {
        const at = queue.shift()!
        for (const i of await all<DriveItem>(`/drives/${driveId}/items/${at.id}/children?${SELECT}`)) {
          if (i.folder) queue.push({ id: i.id, folder: at.folder ? `${at.folder}/${i.name}` : i.name })
          else if (i.file) files.push({ driveId, itemId: i.id, name: i.name, mimeType: i.file.mimeType ?? null, size: i.size ?? 0, createdAt: i.createdDateTime, modifiedAt: i.lastModifiedDateTime, folder: at.folder })
        }
      }
      return { name, files }
    },
    /** A file's bytes. Office documents can be asked for as a PDF, so they open on screen. */
    async content(f: { driveId: string; itemId: string }, asPdf: boolean): Promise<ArrayBuffer> {
      const r = await fetcher(`${GRAPH}/drives/${f.driveId}/items/${f.itemId}/content${asPdf ? '?format=pdf' : ''}`, { headers: { authorization: `Bearer ${token}` } })
      if (!r.ok) throw new GraphError(r.status, `Microsoft Graph answered ${r.status}`)
      return r.arrayBuffer()
    },
    /** A link that needs no sign-in and lasts only a short while: hand it to Mux at once. */
    async downloadUrl(f: { driveId: string; itemId: string }): Promise<string> {
      const item = await get<{ '@microsoft.graph.downloadUrl'?: string }>(`/drives/${f.driveId}/items/${f.itemId}`)
      const url = item['@microsoft.graph.downloadUrl']
      if (!url) throw new GraphError(404, 'Microsoft gave no download link')
      return url
    },
  }
}
