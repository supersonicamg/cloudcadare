// Adding a batch's videos and study files from a SharePoint folder (plan/20 §5). Pure rules: read the folder link the
// admin pasted, and sort the files into sessions. No network here.

import { isRecording, recordingKey } from './recordings'

export type FolderLink = { siteUrl: string; folder: string } | { shareUrl: string }

/**
 * The address of a SharePoint folder as people copy it from the browser: the plain path, the "AllItems.aspx?id=…" form,
 * or a "Copy link" sharing link. Null for anything else; nothing outside *.sharepoint.com is ever followed.
 */
export function parseFolderLink(raw: string): FolderLink | null {
  let u: URL
  try { u = new URL(raw.trim()) } catch { return null }
  if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.toLowerCase().endsWith('.sharepoint.com')) return null
  if (/^\/:f:\//.test(u.pathname)) return { shareUrl: u.href }

  const given = u.searchParams.get('id') ?? u.searchParams.get('RootFolder')
  let path: string
  try { path = given ?? decodeURIComponent(u.pathname) } catch { return null }
  const parts = path.split('/').filter(Boolean)
  // A site is /sites/x, /teams/x or /personal/x; anything before "Documents" after that is not a folder of ours.
  const site = ['sites', 'teams', 'personal'].includes(parts[0] ?? '') ? parts.slice(0, 2) : []
  let rest = parts.slice(site.length)
  if (!rest.length) return site.length ? { siteUrl: `https://${u.hostname}/${site.join('/')}`, folder: '' } : null
  if (!['shared documents', 'documents'].includes(rest[0]!.toLowerCase())) return null
  rest = rest.slice(1)
  if (rest.some((p) => p === '..' || p === '.')) return null
  const forms = rest.indexOf('Forms')
  if (forms !== -1) rest = rest.slice(0, forms)
  return { siteUrl: `https://${u.hostname}${site.length ? `/${site.join('/')}` : ''}`, folder: rest.join('/') }
}

export interface LibraryFile {
  driveId: string
  itemId: string
  name: string
  mimeType: string | null
  size: number
  createdAt: string
  /** The folder inside the linked one, such as "Videos". Empty at its top. */
  folder: string
}

export type FileKind = 'video' | 'pdf' | 'image' | 'office' | 'file' | 'unsupported'

const ext = (name: string) => /\.([A-Za-z0-9]{1,8})$/.exec(name.trim())?.[1]?.toLowerCase() ?? ''
export const MAX_FILE_BYTES = 200 * 1024 * 1024

export function fileKind(f: Pick<LibraryFile, 'name' | 'mimeType' | 'size'>): FileKind {
  if (isRecording(f)) return 'video'
  if (f.size <= 0 || f.size > MAX_FILE_BYTES) return 'unsupported'
  const e = ext(f.name)
  if (e === 'pdf') return 'pdf'
  if (['png', 'jpg', 'jpeg'].includes(e)) return 'image'
  if (['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'].includes(e)) return 'office'
  if (['zip', 'txt', 'csv', 'md'].includes(e)) return 'file'
  return 'unsupported'
}

/** "Session 7 Azure VM", "Session -1 - …", "Session - 10 - …", "Day 3", "03 - IAM" -> the number. */
export function sessionNumber(name: string): number | null {
  const m = /(?:^|[^a-z])(?:session|class|lecture|day)\s*[-_#:. ]*\s*(\d{1,3})(?!\d)/i.exec(name) ?? /^\s*(\d{1,2})\s*[-_.)]\s+/.exec(name) ?? /^\s*(\d{1,2})\s+-/.exec(name)
  const n = m ? Number(m[1]) : NaN
  return Number.isInteger(n) && n > 0 && n < 400 ? n : null
}

/** The part of a file name worth showing: no extension, no "Session 4 -", no Teams timestamp. */
export function cleanName(name: string): string {
  const t = name
    .replace(/\.[A-Za-z0-9]{1,8}$/, '')
    .replace(/[-_ ]*meeting recording( \d+)?$/i, '')
    .replace(/[-_ ]*\d{8}[_-]\d{6}([A-Z]{2,5})?$/, '')
    .replace(/^\s*(?:session|class|lecture|day)\s*[-_#:. ]*\s*\d{1,3}(?!\d)\s*[-_:.)]*\s*/i, '')
    .replace(/^\s*\d{1,2}\s*[-_.)]+\s+/, '')
    .replace(/_+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–:]+|[\s\-–:]+$/g, '')
  return t.slice(0, 160)
}

/** The class date a Teams recording name carries ("…-20261212_100503-Meeting Recording"), else when it was uploaded. */
export function classDate(f: Pick<LibraryFile, 'name' | 'createdAt'>): string {
  const m = /(20\d{2})(\d{2})(\d{2})[_-](\d{2})(\d{2})(\d{2})/.exec(f.name)
  if (m) {
    const t = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+05:30`)
    if (!Number.isNaN(t)) return new Date(t).toISOString()
  }
  return f.createdAt
}

/** How the session is named for students: "Session 4: Azure fundamentals". */
export function sessionTitle(name: string): string {
  const n = sessionNumber(name), rest = cleanName(name)
  if (n === null) return rest || 'Class recording'
  return rest ? `Session ${n}: ${rest}`.slice(0, 160) : `Session ${n}`
}

// Words too common in this subject to say which session a file belongs to.
const NOISE = new Set(['session', 'class', 'lecture', 'the', 'and', 'for', 'with', 'using', 'into', 'from', 'azure', 'aws', 'cloud', 'basics', 'basic', 'overview', 'introduction', 'intro', 'guide', 'notes', 'slides', 'project', 'setup', 'fundamentals', 'services', 'service', 'recording', 'meeting', 'docx', 'pdf', 'pptx'])
const words = (s: string) => new Set(cleanName(s).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !NOISE.has(w) && !/^\d+$/.test(w)))
const overlap = (a: Set<string>, b: Set<string>) => [...a].filter((w) => b.has(w)).length

/** A session the batch already has. */
export interface ExistingSession {
  lessonId: string
  title: string
  number: number | null
  /** SharePoint keys ("drive:item") and file names already stored under it. */
  keys: string[]
  names: string[]
}

export interface PlannedSession {
  /** "new:<itemId>" or "old:<lessonId>". */
  key: string
  lessonId: string | null
  number: number | null
  title: string
  date: string | null
  video: LibraryFile | null
  files: LibraryFile[]
}

export interface Plan {
  /** Sessions with something to add, in class order. */
  sessions: PlannedSession[]
  /** Study files no rule could place. */
  loose: LibraryFile[]
  /** Files already in the batch. */
  already: LibraryFile[]
  /** Files left out, with why. */
  skipped: { file: LibraryFile; why: 'unsupported' | 'has_pdf' }[]
}

export function planImport(files: LibraryFile[], existing: ExistingSession[]): Plan {
  const taken = new Set(existing.flatMap((s) => s.keys))
  const takenNames = new Set(existing.flatMap((s) => s.names.map((n) => n.toLowerCase())))
  const plan: Plan = { sessions: [], loose: [], already: [], skipped: [] }

  // A Word or PowerPoint file next to a PDF of the same name is the same document twice.
  const pdfs = new Set(files.filter((f) => ext(f.name) === 'pdf').map((f) => f.name.replace(/\.[^.]+$/, '').trim().toLowerCase()))

  const videos: LibraryFile[] = []
  const study: LibraryFile[] = []
  for (const f of files) {
    if (taken.has(recordingKey(f)) || takenNames.has(f.name.toLowerCase())) { plan.already.push(f); continue }
    const kind = fileKind(f)
    if (kind === 'unsupported') { plan.skipped.push({ file: f, why: 'unsupported' }); continue }
    if (kind === 'office' && pdfs.has(f.name.replace(/\.[^.]+$/, '').trim().toLowerCase())) { plan.skipped.push({ file: f, why: 'has_pdf' }); continue }
    ;(kind === 'video' ? videos : study).push(f)
  }

  const order = (a: LibraryFile, b: LibraryFile) =>
    (sessionNumber(a.name) ?? 1e6) - (sessionNumber(b.name) ?? 1e6) || classDate(a).localeCompare(classDate(b)) || a.name.localeCompare(b.name)
  const fresh: PlannedSession[] = videos.sort(order).map((v) => ({
    key: `new:${v.itemId}`, lessonId: null, number: sessionNumber(v.name), title: sessionTitle(v.name), date: classDate(v), video: v, files: [],
  }))
  const old: PlannedSession[] = existing.map((s) => ({ key: `old:${s.lessonId}`, lessonId: s.lessonId, number: s.number, title: s.title, date: null, video: null, files: [] }))
  const all = [...fresh, ...old]

  for (const f of study.sort(order)) {
    const n = sessionNumber(f.name)
    // By number: exactly one session with it (new ones first). Otherwise by shared words, when one clearly leads.
    let match = n === null ? undefined : fresh.find((s) => s.number === n) ?? old.find((s) => s.number === n)
    if (!match && n === null) {
      const mine = words(f.name)
      const scored = all.map((s) => ({ s, score: overlap(mine, words(s.title)) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score)
      if (scored[0] && scored[0].score >= 2 && scored[0].score > (scored[1]?.score ?? 0)) match = scored[0].s
    }
    if (match) match.files.push(f)
    else plan.loose.push(f)
  }

  plan.sessions = [...fresh, ...old.filter((s) => s.files.length)]
    .sort((a, b) => (a.number ?? 1e6) - (b.number ?? 1e6) || (a.date ?? '').localeCompare(b.date ?? ''))
  return plan
}
