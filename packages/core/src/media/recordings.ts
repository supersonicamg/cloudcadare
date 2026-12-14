// Class recordings: which SharePoint files to bring into Mux, and what to call them. Pure rules, no network.

export interface RecordingsConfig {
  /** e.g. https://contoso.sharepoint.com/sites/Classes */
  siteUrl: string
  /** The academy (tenant slug) these recordings belong to. */
  academy: string
  /** A folder in the site's "Documents" library. Empty: every library on the site is searched. */
  folder: string
  /** Names of the settings still to be filled in. The import does not run until this is empty. */
  missing: string[]
}

const NEEDED = ['AZURE_TENANT_ID', 'AZURE_CLIENT_ID', 'AZURE_CLIENT_SECRET', 'MUX_TOKEN_ID', 'MUX_TOKEN_SECRET'] as const

/** null: this deployment does not import recordings at all. */
export function recordingsConfig(env: Record<string, string | undefined> = process.env): RecordingsConfig | null {
  const siteUrl = env.RECORDINGS_SITE_URL?.trim()
  const academy = env.RECORDINGS_ACADEMY?.trim()
  if (!siteUrl || !academy) return null
  const folder = (env.RECORDINGS_FOLDER ?? '').trim().replace(/^\/+|\/+$/g, '')
  return { siteUrl, academy, folder, missing: NEEDED.filter((n) => !env[n]?.trim()) }
}

export interface RecordingFile {
  driveId: string
  itemId: string
  name: string
  mimeType: string | null
  size: number
  createdAt: string
  modifiedAt: string
}

export const recordingKey = (f: { driveId: string; itemId: string }) => `${f.driveId}:${f.itemId}`

export const isRecording = (f: { name: string; mimeType: string | null }) =>
  Boolean(f.mimeType?.startsWith('video/')) || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name)

/** "Session 7 - Kubernetes-20261212_100503-Meeting Recording.mp4" -> "Session 7 - Kubernetes". */
export function recordingTitle(name: string, createdAt: string): string {
  const t = name
    .replace(/\.[^.]*$/, '')
    .replace(/[-_ ]*meeting recording( \d+)?$/i, '')
    .replace(/[-_ ]*\d{8}[_-]\d{6}([A-Z]{2,5})?$/, '')
    .replace(/_+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s-]+|[\s-]+$/g, '')
    .slice(0, 160)
  if (t.length >= 2) return t
  const day = new Date(createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
  return `Class recording, ${day}`
}

/** A record of a file already taken: any status blocks a second import, except that a failed one is tried again twice. */
export interface KnownRecording { key: string; failed: boolean }

export const MAX_ATTEMPTS = 3
/** A file changed more recently than this may still be uploading. */
export const SETTLE_MS = 10 * 60_000

/** The files to import now, oldest first so that topics keep the order of the classes. */
export function pickNewRecordings(
  files: RecordingFile[], known: KnownRecording[],
  o: { since: string | null; now: number; limit: number },
): { pick: RecordingFile[]; waiting: number } {
  const taken = new Set<string>()
  const failures = new Map<string, number>()
  for (const k of known) {
    if (!k.failed) taken.add(k.key)
    else failures.set(k.key, (failures.get(k.key) ?? 0) + 1)
  }
  const all = files
    .filter((f) => isRecording(f) && f.size > 0)
    .filter((f) => !taken.has(recordingKey(f)) && (failures.get(recordingKey(f)) ?? 0) < MAX_ATTEMPTS)
    .filter((f) => !o.since || Date.parse(f.createdAt) >= Date.parse(o.since))
    .filter((f) => Date.parse(f.modifiedAt) <= o.now - SETTLE_MS)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  return { pick: all.slice(0, o.limit), waiting: Math.max(0, all.length - o.limit) }
}

/** The course setting that says where new recordings go (courses.settings.recordings). */
export function recordingsTarget(settings: unknown): { sectionId: string; since: string | null } | null {
  const r = (settings as { recordings?: { section_id?: unknown; since?: unknown } } | null)?.recordings
  if (!r || typeof r.section_id !== 'string') return null
  return { sectionId: r.section_id, since: typeof r.since === 'string' ? r.since : null }
}
