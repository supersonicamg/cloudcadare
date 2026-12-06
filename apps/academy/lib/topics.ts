import 'server-only'
import type { Access } from '@/lib/dal'
import { getLearnCourse, type LearnCourse, type LearnLesson, type LearnSection } from '@/lib/learn'
import { countByLesson, getAllNotes, type Note } from '@/lib/notes'
import { contentsLine, getItemSummaries } from '@/lib/topic-items'

// Everything the learner's course screens share (plan/16 §6.2-6.3): the program month by month, with each lesson's state.
// Read with the USER-SCOPED client, so a locked or hidden lesson never reaches the page.

const NEW_DAYS = 7

export interface MaterialLesson extends LearnLesson {
  monthId: string
  /** 0-100, how far the learner got. */
  pct: number
  opened: boolean
  /** Published in the last 7 days and never opened. */
  isNew: boolean
  noteCount: number
  publishedAt: string | null
  /** Class recordings only: an uploaded video plays here, a Teams link opens in Teams, 'none' is still on its way. */
  recording: 'upload' | 'link' | 'none' | null
  /** Drip rule: the lesson opens this many days after the start. Null: open from the start. */
  dripDays: number | null
  /** "2 PDFs · 1 reading": the study material under the topic. */
  contents: string
  /** Lower-cased titles of that material, for search. */
  itemTitles: string
}
export interface MaterialMonth { id: string; label: string | null; title: string; lessons: MaterialLesson[]; done: number }
export interface Material { course: LearnCourse; months: MaterialMonth[]; all: MaterialLesson[]; notes: Note[]; noteCounts: Map<string, number> }

const flatten = (s: LearnSection): LearnLesson[] => [...s.lessons, ...s.children.flatMap(flatten)]

/** The kind of topic as the learner filters it. A topic with study material is still a video topic. Reading-only topics are "reading". */
export type Group = 'video' | 'live' | 'quiz' | 'reading'
export const groupOf = (type: string): Group =>
  type === 'video' || type === 'audio' ? 'video' : type === 'live' ? 'live' : type === 'quiz' || type === 'test' || type === 'assignment' ? 'quiz' : 'reading'

export async function getMaterial(a: Access, slug: string, nowMs: number): Promise<Material | null> {
  const course = await getLearnCourse(a, slug)
  if (!course) return null
  const [meta, progress, notes, summaries] = await Promise.all([
    a.db.from('lessons').select('id, published_at, media_asset_id, external_url, unlock_rule').eq('course_id', course.enrollment.course.id).eq('is_published', true).is('deleted_at', null),
    a.db.from('lesson_progress').select('lesson_id, progress_pct').eq('enrollment_id', course.enrollment.id),
    getAllNotes(a),
    a.db.from('lessons').select('id').eq('course_id', course.enrollment.course.id).eq('is_published', true).is('deleted_at', null).then((r) => getItemSummaries(a, (r.data ?? []).map((x) => x.id))),
  ])
  const extra = new Map((meta.data ?? []).map((l) => [l.id, l]))
  const pct = new Map((progress.data ?? []).map((p) => [p.lesson_id, Number(p.progress_pct)]))
  const noteCounts = countByLesson(notes)
  const fresh = nowMs - NEW_DAYS * 86_400_000

  const months: MaterialMonth[] = course.sections.map((s) => {
    const lessons = flatten(s).map<MaterialLesson>((l) => {
      const x = extra.get(l.id)
      const at = x?.published_at ?? null
      const rule = (x?.unlock_rule ?? {}) as { type?: string; days?: number }
      const opened = pct.has(l.id) || l.done
      return {
        ...l, monthId: s.id, pct: l.done ? 100 : Math.round(pct.get(l.id) ?? 0), opened,
        isNew: Boolean(at) && new Date(at!).getTime() > fresh && !opened, noteCount: noteCounts.get(l.id) ?? 0, publishedAt: at,
        recording: l.type !== 'live' ? null : x?.media_asset_id ? 'upload' : x?.external_url ? 'link' : 'none',
        dripDays: rule.type === 'days_after_enrolment' ? Number(rule.days ?? 0) : null,
        contents: contentsLine(summaries.get(l.id)?.counts), itemTitles: summaries.get(l.id)?.titles ?? '',
      }
    })
    return { id: s.id, label: s.label, title: s.title, lessons, done: lessons.filter((l) => l.done).length }
  })
  return { course, months, all: months.flatMap((m) => m.lessons), notes, noteCounts }
}
