'use server'

import { updateTag } from 'next/cache'
import { z } from 'zod'
import { checkFile, createUploadTarget, extOf, isTeamsRecordingLink, mimeForExt, removeFile, safeFilename, statUpload, titleFromFileName, uploadRule, type UploadTarget, type UploadType } from '@educore/core/media'
import { isEnabled } from '@educore/features'
import { ActionDenied, MfaRequired, requireActionAccess, type Access } from '@/lib/dal'

// Study material under a topic (plan/18): the PDFs, pictures, readings, links, labs, recordings and files that sit next to
// the topic's video. A topic's own video is still handled by the lesson actions. Row-level security on lesson_resources
// is the real gate (course.manage); these actions add feature switches, file checks and plain-words errors.

export type FormState = { error?: string; saved?: boolean }
export type UploadPrep = { error: string } | { target: UploadTarget }

function message(e: unknown): string {
  if (e instanceof MfaRequired) return 'This needs the two-step check first. Open My security, enter your code, then try again.'
  if (e instanceof ActionDenied) return 'You do not have permission to do that.'
  const m = e instanceof Error ? e.message : String(e)
  if (m.includes('topic_not_found') || m.includes('lesson_not_found')) return 'That topic was not found.'
  if (m.includes('lesson_is_empty')) return 'That topic has nothing in it yet, so there is nothing to move. Add its file first.'
  if (m.includes('not_study_material')) return 'A quiz or a test cannot be study material. Only files, readings, links, labs and recordings can.'
  return 'Something went wrong. Try again.'
}

const done = (a: Access) => updateTag(`tenant:${a.bundle.tenant.id}:catalog`)
const uuid = z.uuid()
const optional = (v: FormDataEntryValue | null) => { const s = String(v ?? '').trim(); return s ? s : null }

async function topicOf(a: Access, courseId: string, topicId: string) {
  const { data } = await a.db.from('lessons').select('id, section_id').eq('id', topicId).eq('course_id', courseId).is('deleted_at', null).maybeSingle()
  return data
}

// ------------------------------------------------------------------ files

const IMAGE_EXTS = ['png', 'jpg', 'jpeg']
/** A PDF is shown in the page; a picture is shown in the page; anything else is a file (offered only if staff allow it). */
const kindOfFile = (name: string): 'pdf' | 'image' | 'download' => {
  const ext = extOf(name)
  return ext === 'pdf' ? 'pdf' : IMAGE_EXTS.includes(ext) ? 'image' : 'download'
}
const ruleType = (kind: 'pdf' | 'image' | 'download'): UploadType => (kind === 'pdf' ? 'pdf' : 'download')

const FILE_ERRORS = {
  type: (t: UploadType) => `That kind of file is not allowed here. Use ${uploadRule(t).label} (${uploadRule(t).exts.join(', ')}).`,
  size: (t: UploadType) => `That file is too large. The limit is ${Math.round(uploadRule(t).maxBytes / 1024 / 1024)} MB.`,
  empty: () => 'That file is empty.',
}

async function uploadContext(courseId: string, topicId: string, fileName: string) {
  await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
  const a = await requireActionAccess({ permission: 'content.upload', feature: 'core.media' })
  if (!uuid.safeParse(courseId).success || !uuid.safeParse(topicId).success) return null
  if (!(await topicOf(a, courseId, topicId))) return null
  const kind = kindOfFile(fileName)
  if (!isEnabled(a.bundle.features, kind === 'pdf' ? 'content.documents' : 'content.downloads')) return null
  return { a, kind }
}

/** Step 1: check the file's name and size and hand the browser a one-time upload address. */
export async function prepareResourceUpload(courseId: string, topicId: string, file: { name: string; size: number }): Promise<UploadPrep> {
  try {
    const ctx = await uploadContext(courseId, topicId, String(file.name))
    if (!ctx) return { error: 'This topic cannot take a file.' }
    const check = checkFile(ruleType(ctx.kind), String(file.name), Number(file.size))
    if (!check.ok) return { error: FILE_ERRORS[check.reason](ruleType(ctx.kind)) }
    return { target: await createUploadTarget(ctx.a.bundle.tenant.id, topicId, check.ext) }
  } catch (e) {
    return { error: message(e) }
  }
}

/** Step 2: look at what really arrived in storage, then attach it to the topic as study material. */
export async function finishResourceUpload(courseId: string, topicId: string, path: string, originalName: string): Promise<FormState> {
  try {
    const ctx = await uploadContext(courseId, topicId, String(originalName))
    if (!ctx) return { error: 'This topic cannot take a file.' }
    const { a, kind } = ctx
    const stat = await statUpload(a.bundle.tenant.id, topicId, String(path))
    if (!stat) return { error: 'The upload did not arrive. Try again.' }
    const check = checkFile(ruleType(kind), String(path), stat.size)
    if (!check.ok) { await removeFile(String(path)); return { error: FILE_ERRORS[check.reason](ruleType(kind)) } }

    const { data: asset, error } = await a.db.from('media_assets').insert({
      tenant_id: a.bundle.tenant.id, kind: 'document', provider: 'supabase', title: safeFilename(String(originalName)), status: 'ready',
      storage_bucket: 'course-media', storage_path: path, mime_type: mimeForExt(check.ext), size_bytes: stat.size, uploaded_by: a.memberId,
    }).select('id').single()
    if (error) { await removeFile(String(path)); return { error: message(error) } }

    const named = titleFromFileName(String(originalName))
    const { data: last } = await a.db.from('lesson_resources').select('position').eq('lesson_id', topicId).is('deleted_at', null).order('position', { ascending: false }).limit(1).maybeSingle()
    const { error: insErr } = await a.db.from('lesson_resources').insert({
      tenant_id: a.bundle.tenant.id, lesson_id: topicId, kind, title: (named === 'New video' ? 'New file' : named).slice(0, 160),
      media_asset_id: asset.id, allow_download: false, position: (last?.position ?? 0) + 1,
    })
    if (insErr) { await removeFile(String(path)); return { error: message(insErr) } }
    done(a)
    return { saved: true }
  } catch (e) {
    return { error: message(e) }
  }
}

// ------------------------------------------------------- typed material

const addSchema = z.object({
  kind: z.enum(['article', 'link', 'lab', 'recording']),
  title: z.string().trim().min(2).max(160),
})

/** A reading, a link, a lab or a Teams recording link, typed in. */
export async function addResource(courseId: string, topicId: string, _s: FormState, form: FormData): Promise<FormState> {
  const p = addSchema.safeParse({ kind: form.get('kind'), title: form.get('title') })
  if (!p.success) return { error: 'Choose what it is and give it a name of at least 2 characters.' }
  const { kind, title } = p.data
  const url = optional(form.get('external_url'))
  const text = String(form.get('text') ?? '').slice(0, 100_000)
  if (kind === 'link' && !url) return { error: 'Enter the link, starting with https://' }
  if (kind === 'recording' && !url) return { error: 'Paste the Microsoft Teams share link.' }
  if (kind === 'article' && !text.trim()) return { error: 'Write the reading first.' }
  if (kind === 'lab' && !text.trim() && !url) return { error: 'A lab needs instructions, a link, or both.' }
  if (url) {
    if (!z.url({ protocol: /^https$/ }).max(2000).safeParse(url).success) return { error: 'Enter a link that starts with https://' }
    if (kind === 'recording' && !isTeamsRecordingLink(url)) return { error: 'Paste the https share link from Microsoft Teams, Stream, SharePoint or OneDrive.' }
  }
  try {
    const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
    if (!uuid.safeParse(courseId).success || !uuid.safeParse(topicId).success || !(await topicOf(a, courseId, topicId))) return { error: 'That topic was not found.' }
    const { data: last } = await a.db.from('lesson_resources').select('position').eq('lesson_id', topicId).is('deleted_at', null).order('position', { ascending: false }).limit(1).maybeSingle()
    const { error } = await a.db.from('lesson_resources').insert({
      tenant_id: a.bundle.tenant.id, lesson_id: topicId, kind, title, position: (last?.position ?? 0) + 1,
      external_url: kind === 'article' ? null : url, body: kind === 'article' || kind === 'lab' ? (text.trim() ? { format: 'markdown', text } : null) : null,
    })
    if (error) return { error: message(error) }
    done(a)
    return { saved: true }
  } catch (e) {
    return { error: message(e) }
  }
}

const saveSchema = z.object({ title: z.string().trim().min(2).max(160) })

/** Rename, change the text or the link, switch "students may download" on a file. */
export async function saveResource(courseId: string, topicId: string, resourceId: string, _s: FormState, form: FormData): Promise<FormState> {
  const p = saveSchema.safeParse({ title: form.get('title') })
  if (!p.success) return { error: 'The name needs at least 2 characters.' }
  try {
    const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
    if (![courseId, topicId, resourceId].every((x) => uuid.safeParse(x).success) || !(await topicOf(a, courseId, topicId))) return { error: 'That topic was not found.' }
    const { data: r } = await a.db.from('lesson_resources').select('id, kind, external_url, body').eq('id', resourceId).eq('lesson_id', topicId).is('deleted_at', null).maybeSingle()
    if (!r) return { error: 'That item was not found.' }
    const patch: { title: string; allow_download?: boolean; external_url?: string | null; body?: { format: string; text: string } | null } = { title: p.data.title }
    if (r.kind === 'download') patch.allow_download = form.get('allow_download') === 'on'
    if (r.kind === 'article' || r.kind === 'lab') {
      const text = String(form.get('text') ?? '').slice(0, 100_000)
      patch.body = text.trim() ? { format: 'markdown', text } : null
    }
    if (r.kind === 'link' || r.kind === 'lab' || (r.kind === 'recording' && r.external_url)) {
      const url = optional(form.get('external_url'))
      if (url) {
        if (!z.url({ protocol: /^https$/ }).max(2000).safeParse(url).success) return { error: 'Enter a link that starts with https://' }
        if (r.kind === 'recording' && !isTeamsRecordingLink(url)) return { error: 'Paste the https share link from Microsoft Teams, Stream, SharePoint or OneDrive.' }
      } else if (r.kind === 'link' || r.kind === 'recording') return { error: 'The link cannot be empty.' }
      patch.external_url = url
    }
    const { error } = await a.db.from('lesson_resources').update(patch).eq('id', resourceId)
    if (error) return { error: message(error) }
    done(a)
    return { saved: true }
  } catch (e) {
    return { error: message(e) }
  }
}

export async function removeResource(courseId: string, topicId: string, resourceId: string, _form: FormData): Promise<void> {
  const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
  if (![courseId, topicId, resourceId].every((x) => uuid.safeParse(x).success) || !(await topicOf(a, courseId, topicId))) return
  const { error } = await a.db.from('lesson_resources').update({ deleted_at: new Date().toISOString() }).eq('id', resourceId).eq('lesson_id', topicId)
  if (error) throw new Error(message(error))
  done(a)
}

export async function moveResource(courseId: string, topicId: string, resourceId: string, dir: 'up' | 'down', _form: FormData): Promise<void> {
  const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
  if (![courseId, topicId, resourceId].every((x) => uuid.safeParse(x).success) || !(await topicOf(a, courseId, topicId))) return
  const { data } = await a.db.from('lesson_resources').select('id').eq('lesson_id', topicId).is('deleted_at', null).order('position').order('created_at')
  const ids = (data ?? []).map((r) => r.id)
  const i = ids.indexOf(resourceId)
  const j = dir === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= ids.length) return
  ;[ids[i], ids[j]] = [ids[j]!, ids[i]!]
  for (const [n, id] of ids.entries()) {
    const { error } = await a.db.from('lesson_resources').update({ position: n + 1 }).eq('id', id).eq('lesson_id', topicId)
    if (error) throw new Error(message(error))
  }
  done(a)
}

// ----------------------------------------------------- loose topics

/** Move a topic that is really study material (a loose PDF, a class recording) into another topic. Notes and "opened" marks follow it. */
export async function attachTopic(courseId: string, lessonId: string, _s: FormState, form: FormData): Promise<FormState> {
  const target = String(form.get('topic') ?? '')
  if (![courseId, lessonId, target].every((x) => uuid.safeParse(x).success)) return { error: 'Choose the topic to move it into.' }
  try {
    const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
    const { error } = await a.db.rpc('attach_lesson_to_topic', { p_lesson: lessonId, p_topic: target })
    if (error) return { error: message(error) }
    done(a)
    return { saved: true }
  } catch (e) {
    return { error: message(e) }
  }
}

/** From the topic's side: pick a loose topic and move it in as study material. */
export async function pullIntoTopic(courseId: string, topicId: string, _s: FormState, form: FormData): Promise<FormState> {
  const lesson = String(form.get('lesson') ?? '')
  if (![courseId, topicId, lesson].every((x) => uuid.safeParse(x).success)) return { error: 'Choose the topic to move in.' }
  try {
    const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
    const { error } = await a.db.rpc('attach_lesson_to_topic', { p_lesson: lesson, p_topic: topicId })
    if (error) return { error: message(error) }
    done(a)
    return { saved: true }
  } catch (e) {
    return { error: message(e) }
  }
}

/** "Looks good": clears the "needs a look" flag. */
export async function clearNeedsLook(courseId: string, lessonId: string, _form: FormData): Promise<void> {
  const a = await requireActionAccess({ permission: 'course.manage', feature: 'catalog.courses' })
  if (![courseId, lessonId].every((x) => uuid.safeParse(x).success)) return
  const { error } = await a.db.from('lessons').update({ needs_look: false }).eq('id', lessonId).eq('course_id', courseId)
  if (error) throw new Error(message(error))
  done(a)
}
