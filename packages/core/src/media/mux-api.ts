// The few Mux API calls the recordings import needs. The access token stays on the server.

export class MuxError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export interface MuxAsset {
  id: string
  status: 'preparing' | 'ready' | 'errored'
  duration?: number
  playback_ids?: { id: string; policy: string }[]
}

export function muxClient(token: { id: string; secret: string }, fetcher: typeof fetch = fetch) {
  const authorization = `Basic ${Buffer.from(`${token.id}:${token.secret}`).toString('base64')}`
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const r = await fetcher(`https://api.mux.com/video/v1${path}`, { ...init, headers: { authorization, 'content-type': 'application/json' } })
    const body = (await r.json().catch(() => ({}))) as { data?: T; error?: { messages?: string[] } }
    if (!r.ok || !body.data) throw new MuxError(r.status, body.error?.messages?.join(' ') || `Mux answered ${r.status}`)
    return body.data
  }
  return {
    /** Mux fetches the file from `url` itself. Signed playback: the video plays only with a link this app signs. */
    createFromUrl: (o: { url: string; title: string; passthrough: string }) => call<MuxAsset>('/assets', {
      method: 'POST',
      body: JSON.stringify({ inputs: [{ url: o.url }], playback_policies: ['signed'], video_quality: 'basic', passthrough: o.passthrough.slice(0, 255), meta: { title: o.title.slice(0, 512) } }),
    }),
    get: (assetId: string) => call<MuxAsset>(`/assets/${encodeURIComponent(assetId)}`),
  }
}
