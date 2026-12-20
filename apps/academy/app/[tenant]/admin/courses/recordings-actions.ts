'use server'

import { updateTag } from 'next/cache'
import { z } from 'zod'
import type { Json } from '@educore/db/types'
import { importRecordings, recordingsConfig, recordingsTarget } from '@educore/core/media'
import { ActionDenied, MfaRequired, can, requireActionAccess, type Access } from '@/lib/dal'

export type RecordingsState = { error?: string; message?: string }

const why = (e: unknown) => e instanceof MfaRequired ? 'This needs the two-step check first. Open My security, enter your code, then try again.'
  : e instanceof ActionDenied ? 'You do not have permission to do that.' : 'Something went wrong. Try again.'

const done = (a: Access) => updateTag(`tenant:${a.bundle.tenant.id}:catalog`)

/** Importing adds videos and topics, so it needs both rights. The academy must be the one the settings name. */
async function allowed() {
  const a = await requireActionAccess({ permission: 'course.manage', feature: 'content.video' })
  if (!can(a, 'content.upload') || recordingsConfig()?.academy !== a.bundle.tenant.slug) throw new ActionDenied()
  return a
}

type Settings = { [k: string]: Json }

/** Keeps the `recordings` key on one course only: the one given, or none. */
async function saveTarget(a: Access, target: { courseId: string; sectionId: string; since: string | null; batchId: string | null } | null) {
  const { data, error } = await a.db.from('courses').select('id, settings').is('deleted_at', null)
  if (error) throw new Error(error.message)
  for (const c of data) {
    const { recordings: had, ...rest } = (c.settings ?? {}) as Settings
    const mine = target && c.id === target.courseId
    if (!mine && !had) continue
    const settings = mine ? { ...rest, recordings: { section_id: target.sectionId, since: target.since, batch_id: target.batchId } } : rest
    const saved = await a.db.from('courses').update({ settings }).eq('id', c.id)
    if (saved.error) throw new Error(saved.error.message)
  }
}

export async function saveRecordings(courseId: string, _s: RecordingsState, form: FormData): Promise<RecordingsState> {
  const sectionId = z.uuid().safeParse(form.get('section_id'))
  if (!sectionId.success) return { error: 'Choose a month.' }
  const batchId = z.uuid().nullable().safeParse(form.get('batch_id') || null)
  if (!batchId.success) return { error: 'Choose a batch.' }
  try {
    const a = await allowed()
    const { data: section } = await a.db.from('course_sections').select('id').eq('id', sectionId.data).eq('course_id', courseId).is('deleted_at', null).maybeSingle()
    if (!section) return { error: 'That month was not found.' }
    const { data: course } = await a.db.from('courses').select('settings').eq('id', courseId).maybeSingle()
    const before = recordingsTarget(course?.settings)
    // Changing the month keeps the start date; turning it on starts from now unless the older ones are asked for.
    const since = form.get('include_old') === 'on' ? null : before ? before.since : new Date().toISOString()
    if (batchId.data) {
      const { data: link } = await a.db.from('batch_courses').select('batch_id').eq('course_id', courseId).eq('batch_id', batchId.data).maybeSingle()
      if (!link) return { error: 'That batch is not part of this course.' }
    }
    await saveTarget(a, { courseId, sectionId: sectionId.data, since, batchId: batchId.data })
    done(a)
    return { message: 'Saved.' }
  } catch (e) {
    return { error: why(e) }
  }
}

export async function stopRecordings(_form: FormData): Promise<void> {
  const a = await allowed()
  await saveTarget(a, null)
  done(a)
}

export async function checkRecordings(_s: RecordingsState, _form: FormData): Promise<RecordingsState> {
  try {
    const a = await allowed()
    const r = await importRecordings({ id: a.bundle.tenant.id, slug: a.bundle.tenant.slug })
    done(a)
    const parts = [
      r.imported.length && `${r.imported.length} new: ${r.imported.join(', ')}. Mux needs a few minutes to prepare each one.`,
      r.ready && `${r.ready} ready to check and show.`,
      r.failed && `${r.failed} could not be prepared by Mux; they will be tried again.`,
      r.waiting && `${r.waiting} more waiting. Check again to bring them in.`,
    ].filter(Boolean)
    return { error: r.error, message: parts.length ? parts.join(' ') : r.ok ? 'Nothing new.' : undefined }
  } catch (e) {
    return { error: why(e) }
  }
}

/** Shows a hidden topic to students, or hides it again. A video that Mux is still preparing cannot be shown. */
export async function setTopicShown(courseId: string, lessonId: string, shown: boolean, _form: FormData): Promise<void> {
  const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
  const { data: l } = await a.db.from('lessons').select('media_asset_id, published_at').eq('id', lessonId).eq('course_id', courseId).is('deleted_at', null).maybeSingle()
  if (!l) return
  if (shown && l.media_asset_id) {
    const { data: m } = await a.db.from('media_assets').select('status').eq('id', l.media_asset_id).maybeSingle()
    if (m && m.status !== 'ready') return
  }
  const { error } = await a.db.from('lessons').update({ is_published: shown, ...(shown && !l.published_at ? { published_at: new Date().toISOString() } : {}) }).eq('id', lessonId).eq('course_id', courseId)
  if (error) throw new Error('The topic could not be changed.')
  done(a)
}
