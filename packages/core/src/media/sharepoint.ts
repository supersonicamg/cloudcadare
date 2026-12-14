// Read-only Microsoft Graph calls for one SharePoint site. The app registration needs the application permission
// Sites.Selected and "read" on that site; it cannot see any other. Folders are walked one by one because Graph's
// change feed (delta) is not documented for Sites.Selected.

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
    /** A link that needs no sign-in and lasts only a short while: hand it to Mux at once. */
    async downloadUrl(f: { driveId: string; itemId: string }): Promise<string> {
      const item = await get<{ '@microsoft.graph.downloadUrl'?: string }>(`/drives/${f.driveId}/items/${f.itemId}`)
      const url = item['@microsoft.graph.downloadUrl']
      if (!url) throw new GraphError(404, 'Microsoft gave no download link')
      return url
    },
  }
}
