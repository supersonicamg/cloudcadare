import { describe, expect, it, vi } from 'vitest'
import { muxClient } from './mux-api'
import { pickNewRecordings, recordingKey, recordingTitle, recordingsAzure, recordingsConfig, recordingsTarget, type RecordingFile } from './recordings'
import { GraphError, sharePointClient } from './sharepoint'

const full = {
  RECORDINGS_SITE_URL: 'https://contoso.sharepoint.com/sites/Classes', RECORDINGS_ACADEMY: 'acme',
  AZURE_TENANT_ID: 't', AZURE_CLIENT_ID: 'c', AZURE_CLIENT_SECRET: 's', MUX_TOKEN_ID: 'i', MUX_TOKEN_SECRET: 'x',
}

describe('recordingsConfig', () => {
  it('is off without a site or an academy', () => {
    expect(recordingsConfig({})).toBeNull()
    expect(recordingsConfig({ ...full, RECORDINGS_ACADEMY: '' })).toBeNull()
  })
  it('names what is missing and tidies the folder', () => {
    expect(recordingsConfig({ ...full, MUX_TOKEN_SECRET: undefined, RECORDINGS_FOLDER: '/General/Recordings/' }))
      .toMatchObject({ missing: ['MUX_TOKEN_SECRET'], folder: 'General/Recordings' })
  })
})

describe('recordingsAzure', () => {
  it('uses the mail app unless the recordings have their own', () => {
    expect(recordingsAzure(full)).toMatchObject({ tenantId: 't', clientId: 'c', clientSecret: 's', missing: [] })
    expect(recordingsAzure({ ...full, RECORDINGS_AZURE_TENANT_ID: 'rt', RECORDINGS_AZURE_CLIENT_ID: 'rc', RECORDINGS_AZURE_CLIENT_SECRET: 'rs' }))
      .toMatchObject({ tenantId: 'rt', clientId: 'rc', clientSecret: 'rs', missing: [] })
  })
  it('never mixes the two apps', () => {
    expect(recordingsAzure({ ...full, RECORDINGS_AZURE_CLIENT_ID: 'rc' }))
      .toMatchObject({ clientSecret: '', missing: ['RECORDINGS_AZURE_TENANT_ID', 'RECORDINGS_AZURE_CLIENT_SECRET'] })
  })
})

describe('recordingTitle', () => {
  const at = '2026-12-12T04:35:00Z'
  it('drops what Teams adds to the meeting name', () => {
    expect(recordingTitle('Session 7 - Kubernetes-20261212_100503-Meeting Recording.mp4', at)).toBe('Session 7 - Kubernetes')
    expect(recordingTitle('Session_8 Terraform.mp4', at)).toBe('Session 8 Terraform')
  })
  it('falls back to the date', () => {
    expect(recordingTitle('20261212_100503-Meeting Recording.mp4', at)).toBe('Class recording, 12 Dec 2026')
  })
})

const file = (itemId: string, over: Partial<RecordingFile> = {}): RecordingFile => ({
  driveId: 'd', itemId, name: `${itemId}.mp4`, mimeType: 'video/mp4', size: 10,
  createdAt: '2026-12-10T10:00:00Z', modifiedAt: '2026-12-10T11:00:00Z', ...over,
})
const now = Date.parse('2026-12-14T00:00:00Z')

describe('pickNewRecordings', () => {
  it('takes only new, finished videos, oldest first', () => {
    const files = [
      file('b', { createdAt: '2026-12-11T00:00:00Z' }), file('a'), file('known'),
      file('notes', { name: 'notes.docx', mimeType: 'application/msword' }),
      file('uploading', { modifiedAt: '2026-12-13T23:59:00Z' }),
    ]
    const r = pickNewRecordings(files, [{ key: 'd:known', failed: false }], { since: null, now, limit: 5 })
    expect(r.pick.map((f) => f.itemId)).toEqual(['a', 'b'])
  })
  it('skips files from before it was turned on, unless asked for all', () => {
    expect(pickNewRecordings([file('a')], [], { since: '2026-12-12T00:00:00Z', now, limit: 5 }).pick).toEqual([])
    expect(pickNewRecordings([file('a')], [], { since: null, now, limit: 5 }).pick).toHaveLength(1)
  })
  it('tries a failed file again, three times at most', () => {
    const failed = { key: recordingKey(file('a')), failed: true }
    expect(pickNewRecordings([file('a')], [failed, failed], { since: null, now, limit: 5 }).pick).toHaveLength(1)
    expect(pickNewRecordings([file('a')], [failed, failed, failed], { since: null, now, limit: 5 }).pick).toEqual([])
  })
  it('leaves the rest for the next run', () => {
    expect(pickNewRecordings([file('a'), file('b'), file('c')], [], { since: null, now, limit: 2 }).waiting).toBe(1)
  })
})

describe('recordingsTarget', () => {
  it('reads the course setting', () => {
    expect(recordingsTarget({ recordings: { section_id: 's1' } })).toEqual({ sectionId: 's1', since: null, batchId: null })
    expect(recordingsTarget({ sequential: true })).toBeNull()
    expect(recordingsTarget(null)).toBeNull()
  })
})

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('sharePointClient', () => {
  const azure = { tenantId: 't', clientId: 'c', clientSecret: 's' }
  const item = (id: string, extra: object) => ({ id, name: id, createdDateTime: 'c', lastModifiedDateTime: 'm', ...extra })
  it('walks every library and folder, following pages', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('/oauth2/')) return json({ access_token: 'tok' })
      if (url.endsWith('/sites/contoso.sharepoint.com:/sites/Classes')) return json({ id: 'site' })
      if (url.includes('/sites/site/drives')) return json({ value: [{ id: 'd' }] })
      if (url.includes('/drives/d/root/children')) return json({ value: [item('General', { folder: {} })], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/page2' })
      if (url.endsWith('/page2')) return json({ value: [item('top.mp4', { file: { mimeType: 'video/mp4' }, size: 5 })] })
      if (url.includes('/drives/d/items/General/children')) return json({ value: [item('deep.mp4', { file: {}, size: 7 })] })
      return json({}, 404)
    })
    const files = await (await sharePointClient(azure, fetcher as typeof fetch)).listFiles('https://contoso.sharepoint.com/sites/Classes/', '')
    expect(files.map((f) => f.itemId)).toEqual(['top.mp4', 'deep.mp4'])
  })
  it('says when access is refused', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => String(input).includes('/oauth2/') ? json({ access_token: 'tok' }) : json({}, 403))
    const client = await sharePointClient(azure, fetcher as typeof fetch)
    await expect(client.listFiles('https://contoso.sharepoint.com/sites/Classes', '')).rejects.toMatchObject({ status: 403 } satisfies Partial<GraphError>)
  })
})

describe('muxClient', () => {
  it('asks for a signed, basic-quality asset', async () => {
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => json({ data: { id: 'a1', status: 'preparing' } }, 201))
    await muxClient({ id: 'i', secret: 's' }, fetcher as unknown as typeof fetch).createFromUrl({ url: 'https://x/y.mp4', title: 'T', passthrough: 'd:i' })
    expect(JSON.parse(String(fetcher.mock.calls[0]![1]!.body))).toMatchObject({ inputs: [{ url: 'https://x/y.mp4' }], playback_policies: ['signed'], video_quality: 'basic' })
  })
})
