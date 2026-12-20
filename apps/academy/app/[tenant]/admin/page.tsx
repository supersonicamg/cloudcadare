import Link from 'next/link'
import { studied, whatsappLink } from '@educore/core/reports'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess } from '@/lib/dal'
import { dateShort, nowMs } from '@/lib/format'
import { weekdayLong } from '@/lib/live'
import { money } from '@/lib/money'
import { byStudent, expectedAt, came, loadActivity, loadAttendance, loadEnrolments, loadSessions, studentRights, thisWeekFrom } from '@/lib/admin-students'
import { canTeach, paymentPages, studentPages, waitingPayments } from './_components/sections'
import { Nums, PageHeader, Card, Empty, Who, Chip, type Figure } from './_components/ui'
import { Ico, type AdminIcon } from './_components/icons'
import { nudge } from './students/nudge'

export const metadata = { title: 'Home' }

export default async function AdminHome() {
  const a = await requireAccess({ permission: 'member.view' }, '/admin')
  const f = a.bundle.features
  const tz = a.bundle.tenant.timezone
  const now = nowMs()
  const teaches = canTeach(a)
  const rights = studentRights(a)
  const grant = isEnabled(f, 'catalog.courses') && holds(a, 'enrollment.manage')
  const sells = isEnabled(f, 'commerce.checkout') && can(a, 'order.view')
  // The first of this month, midnight in India.
  const monthStart = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' }).format(now)}-01T00:00:00+05:30`).toISOString()

  const seesStudents = rights.progress || rights.attendance || grant
  const [waiting, enrolments, activity, sessions, month, empty, courses, account, oldest] = await Promise.all([
    waitingPayments(a),
    seesStudents ? loadEnrolments(a) : null,
    rights.progress ? loadActivity(a, thisWeekFrom(now, tz)) : null,
    rights.attendance ? loadSessions(a, now) : null,
    sells ? a.db.from('orders').select('total_minor').eq('status', 'paid').gte('paid_at', monthStart).limit(5000) : null,
    // Video topics with nothing to play yet.
    teaches ? a.db.from('lessons').select('id, title, course_id, courses!inner(status, deleted_at)', { count: 'exact' }).in('type', ['video', 'live'])
      .is('media_asset_id', null).is('external_url', null).is('deleted_at', null).neq('courses.status', 'archived').is('courses.deleted_at', null)
      .order('created_at', { ascending: false }).limit(1) : null,
    teaches ? a.db.from('courses').select('id, title, status').is('deleted_at', null).neq('status', 'archived').order('updated_at', { ascending: false }).limit(20) : null,
    sells && holds(a, 'price.manage') ? a.db.from('payment_gateway_accounts').select('mode').eq('is_active', true).eq('is_default', true).maybeSingle() : null,
    a.db.from('payment_proofs').select('submitted_at').eq('state', 'pending_review').order('submitted_at').limit(1).maybeSingle(),
  ])

  const students = enrolments ? byStudent(enrolments, now, tz) : []
  const ids = new Set(students.map((s) => s.memberId))
  const studiedThisWeek = new Set((activity ?? []).filter((d) => ids.has(d.memberId) && studied(d)).map((d) => d.memberId)).size
  const quiet = students.filter((s) => s.status === 'slipping' || s.status === 'inactive').sort((x, y) => (y.daysAway ?? 0) - (x.daysAway ?? 0))

  // The last class held: how many of the people it was for did not join.
  const last = sessions?.find((s) => s.held)
  const marks = last ? await loadAttendance(a, [last.id]) : []
  const missed = last && enrolments ? expectedAt(last, enrolments).filter((e) => !came(marks.find((m) => m.memberId === e.memberId)?.status)).length : 0

  const list = courses?.data ?? []
  const courseHref = list.length === 1 ? `/admin/courses/${list[0]!.id}` : '/admin/courses'
  const payments = paymentPages(a, waiting)
  const received = month?.data ?? []
  const figures = [
    enrolments && { label: 'Students with access', value: students.length, sub: list.length === 1 ? list[0]!.title : undefined },
    activity && { label: 'Studied this week', value: studiedThisWeek, unit: `of ${students.length}`, sub: <Link className="link" style={{ fontSize: 14 }} href="/admin/students">See who</Link> },
    month && { label: 'Received this month', value: money(received.reduce((s, o) => s + o.total_minor, 0)), sub: `${received.length} ${received.length === 1 ? 'payment' : 'payments'}` },
    payments.length > 0 && { label: 'Payments to check', value: waiting, sub: waiting ? <Link className="link" style={{ fontSize: 14 }} href={payments[0]!.href}>Check them</Link> : 'Nobody is waiting' },
  ].filter(Boolean) as Figure[]

  const overdue = oldest.data && now - new Date(oldest.data.submitted_at).getTime() > 24 * 3600_000
  const todo = [
    waiting > 0 && payments.length > 0 && { icon: 'card', title: waiting === 1 ? '1 payment is waiting' : `${waiting} payments are waiting`, text: overdue ? 'The oldest has waited over a day' : 'The course opens when you approve it', href: payments[0]!.href },
    teaches && (empty?.count ?? 0) > 0 && { icon: 'video', title: empty!.count === 1 ? '1 topic has no video' : `${empty!.count} topics have no video`, text: 'Students see “not ready”', href: empty!.count === 1 ? `/admin/courses/${empty!.data![0]!.course_id}/lessons/${empty!.data![0]!.id}` : `/admin/courses/${empty!.data![0]!.course_id}?show=empty` },
    last && missed > 0 && now - new Date(last.endsAt).getTime() < 7 * 86_400_000 && { icon: 'cal', title: `${weekdayLong(last.startsAt)}’s class: ${missed} ${missed === 1 ? 'student' : 'students'} did not join`, text: `${last.title}, ${dateShort(last.startsAt)}. Mark anyone who came another way.`, href: '/admin/students/classes' },
    teaches && can(a, 'course.manage') && !list.some((c) => c.status === 'published') && { icon: 'book', title: 'Publish your course', text: 'Nobody sees it until you do', href: courseHref },
    account && !account.data && { icon: 'card', title: 'Card payments are not set up', text: 'UPI works without them', href: '/admin/payments' },
    can(a, 'tenant.branding.manage') && !a.bundle.branding.tagline && { icon: 'globe', title: 'Add a one-line description', text: 'It shows under your name on the website', href: '/admin/branding' },
  ].filter(Boolean) as { icon: AdminIcon; title: string; text: string; href: string }[]

  const noStudents = Boolean(enrolments) && students.length === 0
  const grantHref = studentPages(a).find((p) => p.href === '/admin/enrolments')?.href
  const lead = noStudents ? 'Your academy is set up. Students appear here as they join.'
    : activity ? `${studiedThisWeek} of your ${students.length} ${students.length === 1 ? 'student' : 'students'} studied this week.${quiet.length ? ` ${quiet.length} ${quiet.length === 1 ? 'has' : 'have'} gone quiet.` : ''}`
    : 'What needs you today.'

  return (
    <>
      <PageHeader title={`Hello, ${a.memberName.split(' ')[0]}`} lead={lead} />
      <div className="stack">
        {figures.length > 0 && <Nums items={figures} />}

        <div className={`cols${rights.progress || noStudents ? ' c2e' : ''}`}>
          {noStudents ? (
            <div className="pn">
              <Empty icon="users" title="No students yet">
                <p>Students appear here when they pay, join free, or you give them access.</p>
                {grantHref && <Link className="btn" style={{ marginTop: 14 }} href={grantHref}>Give a student access</Link>}
              </Empty>
            </div>
          ) : rights.progress && (
            <Card title="Students who have gone quiet" lead="Sorted by days away. A short message often brings them back." aside={quiet.length > 4 ? <Link className="link" href="/admin/students">See all {quiet.length}</Link> : null}>
              {quiet.length ? (
                <div className="rows" style={{ '--cols': 'minmax(0,1fr) auto auto' } as React.CSSProperties}>
                  {quiet.slice(0, 4).map((s) => {
                    const wa = whatsappLink(s.phone, nudge(s.name, s.daysAway))
                    return (
                      <div className="r" key={s.memberId}>
                        <Link className="cover" href={`/admin/students/${s.memberId}`}><Who name={s.name} sub={`${s.done} of ${s.total} topics`} /></Link>
                        <span><Chip tone={s.status === 'inactive' ? 'hot' : 'warn'}>{s.daysAway === null ? 'Away' : `${s.daysAway} days away`}</Chip></span>
                        <span className="end">{wa && <a className="ibtn" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Message ${s.name} on WhatsApp`}><Ico n="wa" /></a>}</span>
                      </div>
                    )
                  })}
                </div>
              ) : <p className="tl-empty">Nobody has been away for a week.</p>}
            </Card>
          )}

          <Card title="To do">
            {todo.length ? (
              <div className="todo">
                {todo.map((t) => (
                  <Link key={t.title} href={t.href}>
                    <span className="ti"><Ico n={t.icon} /></span>
                    <span><b>{t.title}</b><span className="s">{t.text}</span></span>
                    <Ico n="right" className="go" />
                  </Link>
                ))}
              </div>
            ) : <p className="tl-empty">Nothing needs you right now.</p>}
          </Card>
        </div>
      </div>
    </>
  )
}
