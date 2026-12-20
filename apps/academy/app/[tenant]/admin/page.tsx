import Link from 'next/link'
import { studied } from '@educore/core/reports'
import { readUpiSettings } from '@educore/core/commerce/upi'
import { isEnabled } from '@educore/features'
import { requireAccess } from '@/lib/dal'
import { dateShort, nowMs, timeShort } from '@/lib/format'
import { weekday, weekdayLong } from '@/lib/live'
import { money } from '@/lib/money'
import { byStudent, expectedAt, came, loadActivity, loadAttendance, loadEnrolments, loadSessions, readAll, thisWeekFrom } from '@/lib/admin-students'
import { quickActions, rights, waitingPayments } from './_components/sections'
import { Nums, PageHeader, Card, Chip, Who, type Figure } from './_components/ui'
import { Ico, type AdminIcon } from './_components/icons'

export const metadata = { title: 'Home' }

interface Todo { icon: AdminIcon; title: string; text: string; href: string }

/* What needs you, what you can do, and how things are going, in that order. */
export default async function AdminHome() {
  const a = await requireAccess({ permission: 'member.view' }, '/admin')
  const r = rights(a)
  const tz = a.bundle.tenant.timezone
  const now = nowMs()
  const tid = a.bundle.tenant.id
  const courseProduct = isEnabled(a.bundle.features, 'catalog.courses')
  // The first of this month, midnight in India.
  const monthStart = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' }).format(now)}-01T00:00:00+05:30`).toISOString()

  const seesStudents = courseProduct && (r.progress || r.attendance || r.grant)
  const [waiting, enrolments, activity, sessions, month, recentPaid, empty, courses, members, staff, gateway, settings, oldest] = await Promise.all([
    waitingPayments(a),
    seesStudents ? loadEnrolments(a) : null,
    r.progress ? loadActivity(a, thisWeekFrom(now, tz)) : null,
    r.classes ? loadSessions(a, now) : null,
    r.orders ? a.db.from('orders').select('total_minor').eq('status', 'paid').gte('paid_at', monthStart).limit(5000) : null,
    r.orders ? a.db.from('orders').select('id, total_minor, currency, paid_at, tenant_members(display_name, email), order_items(title_snapshot)').eq('status', 'paid').order('paid_at', { ascending: false }).limit(5) : null,
    // Video topics with nothing to play yet.
    r.teach ? a.db.from('lessons').select('id, course_id, courses!inner(status, deleted_at)', { count: 'exact' }).in('type', ['video', 'live'])
      .is('media_asset_id', null).is('external_url', null).is('deleted_at', null).neq('courses.status', 'archived').is('courses.deleted_at', null)
      .order('created_at', { ascending: false }).limit(1) : null,
    r.teach ? a.db.from('courses').select('id, title, status').is('deleted_at', null).neq('status', 'archived').order('updated_at', { ascending: false }).limit(20) : null,
    readAll((from, to) => a.db.from('tenant_members').select('id, display_name, email, joined_at').eq('status', 'active').order('joined_at', { ascending: false }).order('id').range(from, to)),
    readAll((from, to) => a.db.from('member_roles').select('member_id, roles!inner(kind)').eq('roles.kind', 'staff').order('member_id').range(from, to)),
    r.paymentSetup ? a.db.from('payment_gateway_accounts').select('mode').eq('is_active', true).eq('is_default', true).maybeSingle() : null,
    r.paymentSetup ? a.db.from('tenant_settings').select('commerce').eq('tenant_id', tid).maybeSingle() : null,
    r.checkPayments ? a.db.from('payment_proofs').select('submitted_at').eq('state', 'pending_review').order('submitted_at').limit(1).maybeSingle() : null,
  ])

  const students = enrolments ? byStudent(enrolments, now, tz) : []
  const ids = new Set(students.map((s) => s.memberId))
  const studiedThisWeek = new Set((activity ?? []).filter((d) => ids.has(d.memberId) && studied(d)).map((d) => d.memberId)).size
  const quiet = students.filter((s) => s.status === 'slipping' || s.status === 'inactive').length
  const team = new Set(staff.map((s) => s.member_id))
  const noCourse = enrolments ? members.filter((m) => !team.has(m.id) && !ids.has(m.id)) : []
  const newest = members.filter((m) => !team.has(m.id)).slice(0, 5)

  // The last class held: how many of the people it was for did not join.
  const last = r.attendance ? sessions?.find((s) => s.held) : undefined
  const marks = last ? await loadAttendance(a, [last.id]) : []
  const missed = last && enrolments ? expectedAt(last, enrolments).filter((e) => !came(marks.find((m) => m.memberId === e.memberId)?.status)).length : 0
  const upcoming = (sessions ?? []).filter((s) => !s.held).reverse().slice(0, 4)

  const list = courses?.data ?? []
  const oneCourse = list.length === 1 ? list[0]!.id : null
  const courseHref = oneCourse ? `/admin/courses/${oneCourse}` : '/admin/courses'
  const actions = quickActions(a, oneCourse)
  const overdue = oldest?.data && now - new Date(oldest.data.submitted_at).getTime() > 24 * 3600_000
  const emptyCount = empty?.count ?? 0

  const todo = [
    waiting > 0 && { icon: 'inbox', title: waiting === 1 ? '1 payment to check' : `${waiting} payments to check`, text: overdue ? 'The oldest has waited more than a day' : 'The course opens when you approve it', href: '/admin/payments/upi' },
    noCourse.length > 0 && r.grant && { icon: 'userplus', title: noCourse.length === 1 ? '1 person signed up and has no course' : `${noCourse.length} people signed up and have no course`, text: 'Give them a course, or leave them if they have not paid', href: '/admin/students?show=nocourse' },
    emptyCount > 0 && { icon: 'video', title: emptyCount === 1 ? '1 topic has no video' : `${emptyCount} topics have no video`, text: 'Students see “not ready”', href: emptyCount === 1 ? `/admin/courses/${empty!.data![0]!.course_id}/lessons/${empty!.data![0]!.id}` : `/admin/courses/${empty!.data![0]!.course_id}?show=empty` },
    last && missed > 0 && now - new Date(last.endsAt).getTime() < 7 * 86_400_000 && { icon: 'cal', title: `${missed} ${missed === 1 ? 'student' : 'students'} missed ${weekdayLong(last.startsAt)}’s class`, text: `${last.title}. Mark anyone who came another way.`, href: '/admin/students/classes' },
    quiet > 0 && r.progress && { icon: 'alert', title: quiet === 1 ? '1 student has gone quiet' : `${quiet} students have gone quiet`, text: 'No study for a week or more. A short message helps.', href: '/admin/students?show=attention' },
  ].filter(Boolean) as Todo[]

  // Things an academy needs before it can take students. Each line is shown only to someone who can do it.
  const upiOn = settings ? readUpiSettings((settings.data?.commerce as { upi?: unknown } | null)?.upi).enabled : false
  const contact = a.bundle.branding.contact
  const setup = [
    r.editCourses && { done: list.some((c) => c.status === 'published'), title: 'Publish a course', text: 'Nobody can see it until you do', href: courseHref },
    r.website && { done: Boolean(contact.whatsapp || contact.phone || contact.email), title: 'Add your contact details', text: 'The WhatsApp button and footer on your website use them', href: '/admin/contact' },
    r.paymentSetup && { done: upiOn || Boolean(gateway?.data), title: 'Set up how students pay', text: 'A UPI ID is enough to start', href: '/admin/payments' },
    r.website && { done: Boolean(a.bundle.branding.tagline), title: 'Add a one-line description', text: 'It shows with your name', href: '/admin/branding' },
    r.team && { done: team.size > 1, title: 'Add a team member', text: 'Optional: someone to help with students or content', href: '/admin/team' },
  ].filter(Boolean) as (Omit<Todo, 'icon'> & { done: boolean })[]
  const doneCount = setup.filter((s) => s.done).length

  const received = month?.data ?? []
  const figures = [
    enrolments && { label: 'Students with a course', value: students.length, sub: <Link className="link" style={{ fontSize: 14 }} href="/admin/students">See all students</Link> },
    activity && { label: 'Studied this week', value: studiedThisWeek, unit: `of ${students.length}`, sub: <Link className="link" style={{ fontSize: 14 }} href="/admin/students/insights">See progress</Link> },
    month && { label: 'Received this month', value: money(received.reduce((s, o) => s + o.total_minor, 0)), sub: <Link className="link" style={{ fontSize: 14 }} href="/admin/orders">{received.length} {received.length === 1 ? 'payment' : 'payments'}</Link> },
    r.checkPayments && { label: 'Payments to check', value: waiting, sub: waiting ? <Link className="link" style={{ fontSize: 14 }} href="/admin/payments/upi">Check them</Link> : 'Nobody is waiting' },
  ].filter(Boolean) as Figure[]

  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

  return (
    <>
      <PageHeader title={`Hello, ${a.memberName.split(' ')[0]}`} lead={todo.length ? `${todo.length === 1 ? '1 thing needs' : `${todo.length} things need`} you today.` : 'Nothing needs you right now.'} />
      <div className="stack">
        {actions.length > 0 && (
          <nav aria-label="Common tasks" className="quick">
            {actions.map((q) => <Link key={q.href} href={q.href}><span className="ti"><Ico n={q.icon} /></span>{q.label}</Link>)}
          </nav>
        )}

        {todo.length > 0 && (
          <Card title="Needs you">
            <div className="todo">
              {todo.map((t) => (
                <Link key={t.title} href={t.href}>
                  <span className="ti"><Ico n={t.icon} /></span>
                  <span><b>{t.title}</b><span className="s">{t.text}</span></span>
                  <Ico n="right" className="go" />
                </Link>
              ))}
            </div>
          </Card>
        )}

        {doneCount < setup.length && (
          <Card title="Finish setting up" lead={`${doneCount} of ${setup.length} done`}>
            <ul className="steps">
              {setup.map((s) => (
                <li key={s.title} className={s.done ? 'done' : undefined}>
                  <span className="mark" aria-hidden="true">{s.done && <Ico n="check" />}</span>
                  <span><b>{s.title}</b><small>{s.done ? 'Done' : s.text}</small></span>
                  <Link className={s.done ? 'link' : 'btn btn-line sm'} href={s.href} aria-label={`${s.done ? 'Change' : 'Set up'}: ${s.title}`}>{s.done ? 'Change' : 'Set up'}</Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {figures.length > 0 && <Nums items={figures} />}

        <div className="cols c2e">
          {sessions && (
            <Card title="Coming classes" aside={<Link className="link" href="/admin/students/classes">All classes</Link>}>
              {upcoming.length ? (
                <ul className="att">
                  {upcoming.map((s) => <li key={s.id}><span><b>{weekday(s.startsAt)} {dateShort(s.startsAt)}, {timeShort(s.startsAt)}</b><small>{s.title}</small></span></li>)}
                </ul>
              ) : <p className="tl-empty">No class is scheduled.{r.schedule && <> <Link className="link" style={{ fontSize: 'inherit' }} href="/admin/students/classes?add=1">Schedule one</Link></>}</p>}
            </Card>
          )}

          <Card title="Newest sign-ups" aside={<Link className="link" href="/admin/students">All students</Link>}>
            {newest.length ? (
              <ul className="att">
                {newest.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/students/${m.id}`} style={{ textDecoration: 'none', minWidth: 0 }}><Who name={m.display_name || m.email?.toString() || 'Student'} sub={`Joined ${dateShort(m.joined_at)}`} /></Link>
                    {enrolments && !ids.has(m.id) && <Chip tone="on">No course</Chip>}
                  </li>
                ))}
              </ul>
            ) : <p className="tl-empty">Nobody has signed up yet.</p>}
          </Card>

          {recentPaid && (
            <Card title="Latest payments" aside={<Link className="link" href="/admin/orders">All orders</Link>}>
              {recentPaid.data?.length ? (
                <ul className="att">
                  {recentPaid.data.map((o) => {
                    const m = one(o.tenant_members)
                    return (
                      <li key={o.id}>
                        <Link href={`/admin/orders/${o.id}`} style={{ textDecoration: 'none', minWidth: 0 }}>
                          <b>{m?.display_name || m?.email?.toString() || 'Student'}</b>
                          <small>{o.order_items.map((i) => i.title_snapshot).join(', ')}{o.paid_at ? ` · ${dateShort(o.paid_at)}` : ''}</small>
                        </Link>
                        <b>{money(o.total_minor, o.currency)}</b>
                      </li>
                    )
                  })}
                </ul>
              ) : <p className="tl-empty">No payment yet.</p>}
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
