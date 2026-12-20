import { notFound, redirect } from 'next/navigation'
import { studied, percent, average, whatsappLink, daysBetween, dayIn } from '@educore/core/reports'
import { requireAccess } from '@/lib/dal'
import { nowMs } from '@/lib/format'
import { byStudent, classCounts, loadActivity, loadAttendance, loadEnrolments, loadSessions, studentRights, thisWeekFrom } from '@/lib/admin-students'
import { StudentsHeader } from '../_components/students-header'
import { studentPages } from '../_components/sections'
import { Empty, Nums } from '../_components/ui'
import { hoursText } from './hours'
import { nudge } from './nudge'
import { ProgressList, type Row } from './progress-list'

export const metadata = { title: 'Students' }

export default async function Progress() {
  const a = await requireAccess({ permission: 'member.view' }, '/admin/students')
  const rights = studentRights(a)
  if (!rights.progress) {
    const first = studentPages(a)[0]
    if (first) redirect(first.href)
    notFound()
  }
  const tz = a.bundle.tenant.timezone
  const now = nowMs()
  const [enrolments, activity, sessions] = await Promise.all([
    loadEnrolments(a),
    loadActivity(a, thisWeekFrom(now, tz)),
    rights.attendance ? loadSessions(a, now) : null,
  ])
  const students = byStudent(enrolments, now, tz)
  const marks = sessions ? await loadAttendance(a, sessions.filter((s) => s.held).map((s) => s.id)) : []
  const classes = sessions ? classCounts(sessions, enrolments, marks) : null

  const ids = new Set(students.map((s) => s.memberId))
  const week = activity.filter((d) => ids.has(d.memberId) && studied(d))
  const studiedCount = new Set(week.map((d) => d.memberId)).size
  const seconds = week.reduce((n, d) => n + d.seconds, 0)
  const avg = average(students.filter((s) => s.total > 0).map((s) => percent(s.done, s.total)))
  const slipping = students.filter((s) => s.status === 'slipping').length
  const inactive = students.filter((s) => s.status === 'inactive').length

  const rows: Row[] = students.map((s) => {
    const c = classes?.get(s.memberId)
    return {
      id: s.memberId, name: s.name, email: s.email, whatsapp: whatsappLink(s.phone, nudge(s.name, s.daysAway)),
      done: s.done, total: s.total, seconds: s.seconds, status: s.status, daysAway: s.daysAway,
      joinedDays: daysBetween(dayIn(s.joinedAt, tz), dayIn(now, tz)),
      came: c?.came ?? 0, held: c?.held ?? 0,
    }
  })

  return (
    <>
      <StudentsHeader a={a} current="/admin/students" />
      {students.length === 0 ? (
        <div className="pn"><Empty icon="users" title="No students yet">Students appear here when they pay, join free, or you give them access.</Empty></div>
      ) : (
        <div className="stack">
          <Nums items={[
            { label: 'Studied this week', value: studiedCount, unit: `of ${students.length}`, sub: 'Watched or finished something' },
            { label: 'Average progress', value: avg === null ? '–' : `${avg}%`, sub: 'Of each student’s topics' },
            { label: 'Gone quiet', value: slipping + inactive, sub: <><b>{inactive}</b> for two weeks or more</> },
            { label: 'Video watched this week', value: hoursText(seconds), sub: studiedCount ? `${hoursText(seconds / studiedCount)} each, on average` : 'Nothing yet' },
          ]} />
          <ProgressList rows={rows} showClasses={Boolean(classes)} />
        </div>
      )}
    </>
  )
}
