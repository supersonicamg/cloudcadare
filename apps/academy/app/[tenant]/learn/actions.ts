'use server'

import { redirect } from 'next/navigation'
import { ActionDenied, requireMemberAction } from '@/lib/dal'

/** "Enrol for free" on a course page. The tenant comes from the Host header; the database decides if it is allowed. */
export async function enrolInCourse(courseId: string, slug: string, _form: FormData): Promise<void> {
  let target = `/learn/${slug}`
  try {
    const a = await requireMemberAction()
    const { error } = await a.db.rpc('enroll_in_course', { p_course_id: courseId })
    // Back to the course page: if enrolment closed meanwhile, its button now says so.
    if (error) target = `/courses/${slug}`
  } catch (e) {
    if (!(e instanceof ActionDenied)) throw e
    target = `/login?next=${encodeURIComponent(`/courses/${slug}`)}`
  }
  redirect(target)
}

/** Marks a piece of study material as opened (a quiet tick in the topic list). It never blocks finishing the topic. */
export async function markItemOpened(resourceId: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(resourceId)) return
  try {
    const a = await requireMemberAction()
    await a.db.rpc('record_resource_view', { p_resource: resourceId })
  } catch {
    // Not enrolled, or signed out: nothing to record.
  }
}
