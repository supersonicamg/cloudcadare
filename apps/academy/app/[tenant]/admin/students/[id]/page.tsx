import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { addDays, average, dayIn, percent, recentWeeks, studied, studyStatus, weekStart, whatsappLink, type StudyStatus } from '@educore/core/reports'
import { can, holds, requireAccess } from '@/lib/dal'
import { dateLong, dateShort, nowMs, timeShort } from '@/lib/format'
import {
  came, expectedAt, loadActivity, loadAttendance, loadEnrolments, loadOutline, loadProgress, loadQuizResults, loadSessions, sees, studentRights,
} from '@/lib/admin-students'
import { Card, Chip, Crumbs, Nums, Tabs, initials, type ChipTone } from '../../_components/ui'
import { Ico, type AdminIcon } from '../../_components/icons'
import { hoursText } from '../hours'
import { nudge } from '../nudge'

export const metadata = { title: 'Student' }

const SOURCE: Record<string, string> = { purchase: 'Paid', admin: 'Given by your team', free: 'Joined free', bundle: 'Bundle', subscription: 'Subscription', import: 'From your email list', coupon: 'Discount code', trial: 'Trial' }
const CHIP: Record<StudyStatus, ChipTone> = { active: 'ok', slipping: 'warn', inactive: 'hot', none: 'quiet' }

interface Event { at: string; icon: AdminIcon; tone?: 'ok' | 'w'; title: string; note?: string }

export default async function OneStudent({ params, searchParams }: PageProps<'/[tenant]/admin/students/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const query = await searchParams
  const a = await requireAccess({ permission: 'progress.view', feature: 'learning.progress' }, `/admin/students/${id}`)
  const rights = studentRights(a)
  const tz = a.bundle.tenant.timezone
  const now = nowMs()
  const today = dayIn(now, tz)

  const [member, enrolments] = await Promise.all([
    a.db.from('tenant_members').select('id, display_name, email, phone, joined_at').eq('id', id).maybeSingle(),
    loadEnrolments(a, id),
  ])
  if (!member.data) notFound()
  const m = member.data
  const course = enrolments.find((e) => e.courseId === query.course) ?? enrolments[0] ?? null
  const mine = course ? [course] : []

  const [activity, sessions, watched, outline, quizzes, order] = await Promise.all([
    loadActivity(a, '2000-01-01', id),
    rights.attendance ? loadSessions(a, now) : null,
    loadProgress(a, { memberId: id }),
    loadOutline(a, mine.map((e) => e.courseId)),
    rights.results ? loadQuizResults(a, id) : null,
    course?.orderItemId && can(a, 'order.view')
      ? a.db.from('order_items').select('order_id, orders(order_no)').eq('id', course.orderItemId).maybeSingle()
      : null,
  ])

  const name = m.display_name || m.email?.toString() || 'Student'
  const lastActivity = enrolments.reduce<string | null>((max, e) => (e.lastActivityAt && (!max || e.lastActivityAt > max) ? e.lastActivityAt : max), null)
  const done = course?.done ?? 0
  const total = course?.total ?? 0
  const seconds = enrolments.reduce((n, e) => n + e.seconds, 0)
  const { status, daysAway } = studyStatus(lastActivity, done > 0 || seconds > 0, now, tz)
  const statusText = status === 'none' ? 'Not started'
    : daysAway === 0 ? 'Active · studied today' : daysAway === 1 ? 'Active · studied yesterday'
    : status === 'active' ? `Active · ${daysAway} days ago`
    : daysAway === null ? 'Inactive' : `${status === 'slipping' ? 'Slipping' : 'Inactive'} · ${daysAway} days away`
  const wa = whatsappLink(m.phone, nudge(name, daysAway))
  const needs = status === 'slipping' || status === 'inactive'

  const held = (sessions ?? []).filter((s) => s.held && expectedAt(s, mine).length)
  const marks = await loadAttendance(a, held.map((s) => s.id), id)
  const markOf = new Map(marks.map((x) => [x.sessionId, x]))
  const attended = held.filter((s) => came(markOf.get(s.id)?.status)).length
  const results = (quizzes ?? []).filter((q) => !q.courseId || q.courseId === course?.courseId)
  const quizAvg = average(results.map((q) => q.pct))

  // Hours each week, from the week they joined.
  const weeks = recentWeeks(today, 9, course ? dayIn(course.startedAt, tz) : null)
  const perWeek = weeks.map((w) => activity.filter((d) => weekStart(d.day) === w).reduce((n, d) => n + d.seconds, 0))
  const most = Math.max(1, ...perWeek)
  const lastDay = activity.filter(studied).at(-1)?.day
  const recent = perWeek.slice(-4).reduce((n, v) => n + v, 0)
  const chartLead = recent > 0 ? `${hoursText(recent)} of video in the last ${Math.min(4, weeks.length)} weeks.`
    : lastDay ? `Nothing watched since ${dateShort(`${lastDay}T12:00:00+05:30`)}.` : 'Nothing watched yet.'

  const topics = course ? outline.topics.filter((t) => sees(course, t)) : []
  const finished = new Set(watched.filter((w) => w.done).map((w) => w.lessonId))
  const months = outline.sections.map((s, i) => {
    const own = topics.filter((t) => t.sectionId === s.id)
    return { id: s.id, no: i + 1, title: s.label && s.label !== s.title ? `${s.label} · ${s.title}` : s.title, of: own.length, done: own.filter((t) => finished.has(t.id)).length }
  })

  const titles = new Map(outline.topics.map((t) => [t.id, t.title]))
  const events: Event[] = [
    ...watched.flatMap((w): Event[] => {
      const title = titles.get(w.lessonId)
      if (!title) return []
      return w.done && w.doneAt
        ? [{ at: w.doneAt, icon: 'check', tone: 'ok', title: `Finished “${title}”` }]
        : [{ at: w.viewedAt, icon: needs ? 'alert' : 'play', tone: needs ? 'w' : undefined, title: `Opened “${title}”`, note: w.pct > 0 ? `Stopped at ${Math.round(w.pct)}%` : undefined }]
    }),
    ...held.map((s): Event => {
      const mark = markOf.get(s.id)
      return came(mark?.status)
        ? { at: mark!.joinedAt ?? s.startsAt, icon: 'cal', title: `Joined “${s.title}”${mark!.status === 'late' ? ' late' : ''}` }
        : { at: s.endsAt, icon: 'alert', tone: 'w', title: `Did not join “${s.title}”` }
    }),
    ...results.filter((q) => q.at).map((q): Event => ({ at: q.at!, icon: 'check', tone: 'ok', title: `Scored ${q.pct}% on ${q.title}` })),
  ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 8)

  const when = (iso: string) => {
    const day = dayIn(iso, tz)
    return day === today ? `Today, ${timeShort(iso)}` : day === addDays(today, -1) ? `Yesterday, ${timeShort(iso)}` : dateShort(iso)
  }
  const orderNo = order?.data ? (Array.isArray(order.data.orders) ? order.data.orders[0] : order.data.orders)?.order_no : null
  const grant = holds(a, 'enrollment.manage')

  return (
    <>
      <Crumbs items={[{ label: 'Students', href: '/admin/students' }, { label: name }]} />
      <div className="pn sp-b">
        <div className="prof">
          <span className="av" aria-hidden="true">{initials(name)}</span>
          <div style={{ minWidth: 0 }}>
            <h1 className="h1">{name}</h1>
            <div className="meta">
              {m.email && <span><Ico n="mail" />{m.email.toString()}</span>}
              {m.phone && <span><Ico n="phone" />{m.phone}</span>}
              <span><Ico n="cal" />Joined {dateLong(course?.startedAt ?? m.joined_at)}</span>
            </div>
            <div style={{ marginTop: 10 }}><Chip tone={CHIP[status]} dot>{statusText}</Chip></div>
          </div>
          <div className="acts">
            {wa
              ? <a className={`btn${needs ? '' : ' btn-line'}`} href={wa} target="_blank" rel="noopener noreferrer"><Ico n="wa" />Message {name.split(/\s+/)[0]} on WhatsApp</a>
              : <span className="small">No phone number yet</span>}
          </div>
        </div>
      </div>

      {enrolments.length > 1 && (
        <Tabs label="Course" current={`/admin/students/${id}?course=${course?.courseId}`} items={enrolments.map((e) => ({ href: `/admin/students/${id}?course=${e.courseId}`, label: e.courseTitle }))} />
      )}

      <div className="stack">
        <Nums items={[
          { label: 'Topics done', value: done, unit: `of ${total}` },
          { label: 'Video watched', value: hoursText(seconds) },
          { label: 'Days studied', value: activity.filter(studied).length },
          { label: 'Live classes', value: sessions ? attended : '–', unit: sessions ? `of ${held.length}` : undefined },
          { label: 'Quiz average', value: quizAvg === null ? '–' : `${quizAvg}%` },
        ]} />

        <div className="cols c2">
          <div className="stack">
            <Card title="Video watched each week" lead={chartLead}>
              <div className="vbars" style={{ '--n': weeks.length, height: 170 } as React.CSSProperties} role="img" aria-label={`Video watched each week: ${perWeek.map((s, i) => `week of ${dateShort(weeks[i]!)} ${hoursText(s)}`).join(', ')}`}>
                {perWeek.map((s, i) => (
                  <div key={weeks[i]} className={`b${i === perWeek.length - 1 ? ' now' : ''}${s === 0 ? ' zero' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                    <span>{Math.round(s / 360) / 10} h</span><i style={{ height: `${Math.round((s / most) * 82)}%` }} />
                  </div>
                ))}
              </div>
              <div className="vlab" style={{ '--n': weeks.length } as React.CSSProperties} aria-hidden="true">
                {weeks.map((w, i) => <span key={w} className={i === weeks.length - 1 ? 'now' : undefined}>{i === weeks.length - 1 ? 'This week' : dateShort(w)}</span>)}
              </div>
            </Card>

            {months.length > 0 && (
              <Card title="By month">
                <div className="months">
                  {months.map((mo) => (
                    <div key={mo.id} className={`mo2${mo.of > 0 && mo.done === mo.of ? ' done' : ''}`}>
                      <span className="k">{mo.of > 0 && mo.done === mo.of ? <Ico n="check" style={{ stroke: '#fff', strokeWidth: 2.6 }} /> : mo.no}</span>
                      <b>{mo.title}</b>
                      <span className="v">{mo.of ? `${mo.done} of ${mo.of} topics` : 'No topics yet'}</span>
                      <div className="bar"><i style={{ width: `${percent(mo.done, mo.of)}%` }} /></div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <Card title="Latest activity">
              {events.length ? (
                <ul className="tl">
                  {events.map((e, i) => (
                    <li key={`${e.at}-${i}`}>
                      <span className={`d ${e.tone ?? ''}`}><Ico n={e.icon} /></span>
                      <span>{e.title}{e.note && <small>{e.note}</small>}</span>
                      <time dateTime={e.at}>{when(e.at)}</time>
                    </li>
                  ))}
                </ul>
              ) : <p className="tl-empty">Nothing yet. It appears here once they open a topic.</p>}
            </Card>
          </div>

          <div className="stack">
            {sessions && (
              <Card title="Live classes">
                {held.length ? (
                  <ul className="att">
                    {held.slice(0, 6).map((s) => {
                      const mark = markOf.get(s.id)
                      return (
                        <li key={s.id}>
                          <span><b>{dateShort(s.startsAt)}</b><small>{s.title}</small></span>
                          {mark?.status === 'late' ? <Chip tone="warn">Late</Chip> : came(mark?.status) ? <Chip tone="ok">Joined</Chip> : <Chip tone="quiet">Away</Chip>}
                        </li>
                      )
                    })}
                  </ul>
                ) : <p className="tl-empty">No class has been held yet.</p>}
              </Card>
            )}
            {quizzes && (
              <Card title="Quizzes">
                {results.length ? (
                  <dl className="kv">{results.map((q) => <div key={q.testId}><dt>{q.title}</dt><dd>{q.pct}%</dd></div>)}</dl>
                ) : <p className="tl-empty">No quiz taken yet.</p>}
              </Card>
            )}
            <Card title="Access">
              {course ? (
                <dl className="kv">
                  <div><dt>Course</dt><dd>{course.courseTitle}</dd></div>
                  <div><dt>How they joined</dt><dd>{SOURCE[course.source] ?? course.source}{orderNo && order?.data ? <> · <Link className="link" style={{ fontSize: 15 }} href={`/admin/orders/${order.data.order_id}`}>{orderNo}</Link></> : null}</dd></div>
                  <div><dt>Access until</dt><dd>{course.expiresAt ? dateLong(course.expiresAt) : 'No end date'}</dd></div>
                </dl>
              ) : <p className="tl-empty">No course is open for them now.</p>}
              <p className="small" style={{ marginTop: 12 }}>Their notes and highlights are private. Staff cannot read them.</p>
              {grant && <div className="acts-row" style={{ marginTop: 8 }}><Link className="link" href={`/admin/enrolments${m.email ? `?q=${encodeURIComponent(m.email.toString())}` : ''}`}>Manage access</Link></div>}
            </Card>
          </div>
        </div>
      </div>
    </>
  )
}
