import 'server-only'
import type { Access } from '@/lib/dal'
import { getLearnCourse, getMyEnrollments } from '@/lib/learn'
import { getAllNotes, type Note, type NoteKind } from '@/lib/notes'

// "My notes" (plan/16 B7): every note, grouped by topic, each with a link that opens the topic (and its study material) at that moment or page.

export interface NoteGroup { lessonId: string; /** Where the topic sits in the course ("2.5"), when the learner can still read it. */ no: string | null; title: string; type: string; /** The month (section) the lesson sits in, when the learner can still read it. */ month: string | null; href: string | null; notes: Note[]; latest: string }

export const KINDS: Array<{ key: NoteKind | 'all'; label: string }> = [
  { key: 'all', label: 'All' }, { key: 'note', label: 'Notes' }, { key: 'bookmark', label: 'Bookmarks' }, { key: 'highlight', label: 'Highlights' },
]

/** The link that opens a note where it was taken. */
export const noteHref = (base: string, n: Note) => {
  const q = new URLSearchParams()
  if (n.resourceId) q.set('item', n.resourceId)
  if (n.positionSeconds !== null) q.set('t', String(n.positionSeconds))
  else if (n.pageNo !== null) q.set('page', String(n.pageNo))
  return q.size ? `${base}?${q}` : base
}

export async function getNoteGroups(a: Access, kind: NoteKind | 'all', q: string) {
  const [all, enrollments] = await Promise.all([getAllNotes(a, 2000), getMyEnrollments(a)])
  const counts = { all: all.length, note: 0, bookmark: 0, highlight: 0 }
  for (const n of all) counts[n.kind]++

  const ids = [...new Set(all.map((n) => n.lessonId))]
  // Row-level security hides lessons the learner can no longer open: their notes stay (and are listed), but cannot be linked.
  const { data: lessons } = ids.length ? await a.db.from('lessons').select('id, title, type, course_id, section_id').in('id', ids) : { data: [] }
  const info = new Map((lessons ?? []).map((l) => [l.id, l]))
  const sectionIds = [...new Set((lessons ?? []).map((l) => l.section_id))]
  const { data: sections } = sectionIds.length ? await a.db.from('course_sections').select('id, label, title').in('id', sectionIds) : { data: [] }
  const monthOf = new Map((sections ?? []).map((s) => [s.id, s.label ?? s.title]))
  const slugOf = new Map(enrollments.map((e) => [e.course.id, e.course.slug]))
  // Which study material a note is about: its title becomes the chip on the note.
  const resIds = [...new Set(all.flatMap((n) => (n.resourceId ? [n.resourceId] : [])))]
  const { data: res } = resIds.length ? await a.db.from('lesson_resources').select('id, title').in('id', resIds) : { data: [] }
  const sourceOf = new Map((res ?? []).map((r) => [r.id, r.title]))
  // Topic numbers ("2.5") come from the course tree of each enrolled course.
  const numbers = new Map<string, string>()
  await Promise.all(enrollments.map(async (e) => {
    const c = await getLearnCourse(a, e.course.slug)
    for (const l of c?.order ?? []) numbers.set(l.id, l.no)
  }))

  const needle = q.trim().toLowerCase()
  const kept = all.filter((n) => (kind === 'all' || n.kind === kind) && (!needle || (n.body ?? '').toLowerCase().includes(needle) || (info.get(n.lessonId)?.title ?? '').toLowerCase().includes(needle)))
  const by = new Map<string, NoteGroup>()
  for (const n of kept) {
    const l = info.get(n.lessonId)
    const slug = l ? slugOf.get(l.course_id) : undefined
    const g = by.get(n.lessonId) ?? { lessonId: n.lessonId, no: numbers.get(n.lessonId) ?? null, title: l?.title ?? 'A topic you can no longer open', type: l?.type ?? 'video', month: (l && monthOf.get(l.section_id)) || null, href: l && slug ? `/learn/${slug}/${n.lessonId}` : null, notes: [], latest: n.createdAt }
    g.notes.push(n)
    if (n.createdAt > g.latest) g.latest = n.createdAt
    by.set(n.lessonId, g)
  }
  const groups = [...by.values()].sort((x, y) => y.latest.localeCompare(x.latest))
  for (const g of groups) g.notes.sort((x, y) => (x.positionSeconds ?? x.pageNo ?? 0) - (y.positionSeconds ?? y.pageNo ?? 0) || x.createdAt.localeCompare(y.createdAt))
  return { groups, counts, lessons: ids.length, shown: kept.length, sourceOf }
}
