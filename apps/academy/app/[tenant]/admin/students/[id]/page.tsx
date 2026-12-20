import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { addDays, average, dayIn, percent, recentWeeks, studied, studyStatus, weekStart, whatsappLink, type StudyStatus } from '@educore/core/reports'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess } from '@/lib/dal'
import { dateLong, dateShort, nowMs, timeShort } from '@/lib/format'
import { tenantOrigin } from '@/lib/outbox'
import {
  came, expectedAt, loadActivity, loadAttendance, loadEnrolments, loadOutline, loadProgress, loadQuizResults, loadSessions, sees, studentRights,
} from '@/lib/admin-students'
import { Card, Chip, Crumbs, Nums, Tabs, initials, type ChipTone } from '../../_components/ui'
import { Ico, type AdminIcon } from '../../_components/icons'
import { ConfirmButton } from '../../_components/confirm'
import { removeCourse, setStudentSuspended } from '../actions'
import { BatchForm, CopyMessage, DetailsForm, EndDateForm, GiveCourseForm } from './manage'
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
  const a = await requireAccess({ permission: 'member.view' }, `/admin/students/${id}`)
  const rights = studentRights(a)
  const tz = a.bundle.tenant.timezone
  const now = nowMs()
  const today = dayIn(now, tz)

  // Changing courses or people is sensitive: without the two-step code the forms are replaced by a link to enter it.
  const mayCourses = isEnabled(a.bundle.features, 'catalog.courses') && holds(a, 'enrollment.manage')
  const mayPeople = holds(a, 'member.manage')
  const locked = (mayCourses && !can(a, 'enrollment.manage')) || (mayPeople && !can(a, 'member.manage'))
  const batched = isEnabled(a.bundle.features, 'cohort.batches')

  const [member, enrolments, staffRoles, allCourses, batches] = await Promise.all([
    a.db.from('tenant_members').select('id, display_name, email, phone, joined_at, status').eq('id', id).neq('status', 'erased').maybeSingle(),
    loadEnrolments(a, id),
    a.db.from('member_roles').select('member_id, roles!inner(kind)').eq('member_id', id).eq('roles.kind', 'staff'),
    mayCourses ? a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title') : null,
    mayCourses && batched ? a.db.from('batches').select('id, name, batch_courses(course_id)').in('status', ['upcoming', 'enrolling', 'ongoing']).order('start_date', { ascending: false }).limit(50) : null,
  ])
  if (!member.data) notFound()
  const m = member.data
  const course = enrolments.find((e) => e.courseId === query.course) ?? enrolments[0] ?? null
  const mine = course ? [course] : []

  const paid = enrolments.map((e) => e.orderItemId).filter((x): x is string => Boolean(x))
  const [activity, sessions, watched, outline, quizzes, orders] = await Promise.all([
    rights.progress ? loadActivity(a, '2000-01-01', id) : [],
    rights.attendance ? loadSessions(a, now) : null,
    rights.progress ? loadProgress(a, { memberId: id }) : [],
    loadOutline(a, rights.progress ? mine.map((e) => e.courseId) : []),
    rights.results ? loadQuizResults(a, id) : null,
    paid.length && can(a, 'order.view') ? a.db.from('order_items').select('id, order_id, orders(order_no)').in('id', paid) : null,
  ])

  const isStaff = Boolean(staffRoles.data?.length)
  const self = m.id === a.memberId
  const suspended = m.status === 'suspended'
  const orderOf = new Map((orders?.data ?? []).map((o) => [o.id, { id: o.order_id, no: (Array.isArray(o.orders) ? o.orders[0] : o.orders)?.order_no }]))
  const has = new Set(enrolments.map((e) => e.courseId))
  const offer = (allCourses?.data ?? []).filter((c) => !has.has(c.id)).map((c) => ({ id: c.id, label: c.title }))
  const batchesFor = (courseId: string) => (batches?.data ?? []).filter((b) => b.batch_courses.some((l) => l.course_id === courseId)).map((b) => ({ id: b.id, label: b.name }))
  const site = tenantOrigin(a.bundle.tenant.slug)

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
  const needs = rights.progress && (status === 'slipping' || status === 'inactive')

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
  const signInHelp = `Hi ${name.split(/\s+/)[0]}, to sign in to ${a.bundle.branding.displayName}:\n1. Open ${site}/login\n2. Use this email: ${m.email?.toString() ?? ''}\n3. Forgot your password? Open ${site}/forgot-password and we email you a code to set a new one.`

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
              <span><Ico n="cal" />Joined {dateLong(m.joined_at)}</span>
            </div>
            <div style={{ marginTop: 10 }}>
              {suspended ? <Chip tone="hot" dot>Suspended</Chip>
                : !course ? <Chip tone="on" dot>No course yet</Chip>
                : rights.progress ? <Chip tone={CHIP[status]} dot>{statusText}</Chip> : <Chip tone="ok" dot>Has a course</Chip>}
              {isStaff && <> <Chip tone="quiet">On your team</Chip></>}
            </div>
          </div>
          <div className="acts">
            {wa
              ? <a className={`btn${needs ? '' : ' btn-line'}`} href={wa} target="_blank" rel="noopener noreferrer"><Ico n="wa" />Message {name.split(/\s+/)[0]} on WhatsApp</a>
              : <span className="small">No phone number yet</span>}
          </div>
        </div>
      </div>

      <div className="cols c2">
        <div className="stack">
          <Card title="Courses" lead={enrolments.length ? undefined : 'No course is open for them.'}>
            <div className="stack" style={{ gap: 20 }}>
              {enrolments.map((e) => {
                const order = e.orderItemId ? orderOf.get(e.orderItemId) : null
                return (
                  <section key={e.id} className="course-row" aria-label={e.courseTitle}>
                    <h3>{e.courseTitle}</h3>
                    <p className="small">
                      {SOURCE[e.source] ?? e.source} on {dateLong(e.startedAt)}
                      {order && <> · <Link className="link" style={{ fontSize: 15 }} href={`/admin/orders/${order.id}`}>Order {order.no}</Link></>}
                      {(!mayCourses || locked) && <> · {e.expiresAt ? `Access until ${dateLong(e.expiresAt)}` : 'No end date'}</>}
                    </p>
                    {mayCourses && !locked && (
                      <>
                        <div className="stack" style={{ gap: 14 }}>
                          <EndDateForm enrollmentId={e.id} course={e.courseTitle} until={e.expiresAt ? dayIn(e.expiresAt, tz) : ''} />
                          {batchesFor(e.courseId).length > 0 && <BatchForm courseId={e.courseId} enrollmentId={e.id} batchId={e.batchId ?? ''} batches={batchesFor(e.courseId)} />}
                        </div>
                        <div>
                          <ConfirmButton action={removeCourse.bind(null, e.id)} label="Remove access" name={`Remove access to ${e.courseTitle}`} yes="Yes, remove"
                            question={`${name} will lose access to ${e.courseTitle} now.`} />
                        </div>
                      </>
                    )}
                  </section>
                )
              })}
              {mayCourses && !locked && !suspended && offer.length > 0 && <GiveCourseForm memberId={id} courses={offer} />}
              {locked && (
                <p className="note-line"><Ico n="shield" /><span>To change anything here, first <Link className="link" style={{ fontSize: 'inherit' }} href={`/admin/mfa?next=${encodeURIComponent(`/admin/students/${id}`)}`}>enter your two-step code</Link>.</span></p>
              )}
            </div>
          </Card>
          {rights.progress && course && (
            <>
              {enrolments.length > 1 && (
                <Tabs label="Show progress for" current={`/admin/students/${id}?course=${course.courseId}`} items={enrolments.map((e) => ({ href: `/admin/students/${id}?course=${e.courseId}`, label: e.courseTitle }))} />
              )}
              <Nums items={[
                { label: 'Topics done', value: done, unit: `of ${total}` },
                { label: 'Video watched', value: hoursText(seconds) },
                { label: 'Days studied', value: activity.filter(studied).length },
                { label: 'Live classes', value: sessions ? attended : '–', unit: sessions ? `of ${held.length}` : undefined },
                { label: 'Quiz average', value: quizAvg === null ? '–' : `${quizAvg}%` },
              ]} />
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
            </>
          )}
        </div>

        <div className="stack">
          <Card title="Help them sign in" lead="Send this on WhatsApp or email. You never see or set their password.">
            <CopyMessage text={signInHelp} />
          </Card>
          {isStaff ? (
            <Card title="On your team">
              <p className="small">Change their role or remove them from the team on the Team page.</p>
              {holds(a, 'role.manage') && <div style={{ marginTop: 8 }}><Link className="link" href="/admin/team">Open Team</Link></div>}
            </Card>
          ) : mayPeople && !locked && (
            <>
              <Card title="Name and phone"><DetailsForm memberId={id} name={m.display_name ?? ''} phone={m.phone ?? ''} email={m.email?.toString() ?? ''} /></Card>
              {!self && (
                <Card title={suspended ? 'Suspended' : 'Suspend this account'} lead={suspended ? 'They cannot open your academy. Their progress is kept.' : 'Stops them opening your academy until you undo it. Their progress and payments are kept.'}>
                  <ConfirmButton action={setStudentSuspended.bind(null, id, !suspended)} label={suspended ? 'Reactivate account' : 'Suspend account'}
                    yes={suspended ? 'Yes, reactivate' : 'Yes, suspend'} question={suspended ? `Let ${name} in again?` : `Stop ${name} from signing in?`} />
                </Card>
              )}
            </>
          )}
          <p className="small">Their notes and highlights are private. Staff cannot read them.</p>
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
        </div>
      </div>
    </>
  )
}
