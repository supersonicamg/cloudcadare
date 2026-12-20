import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { studied } from '@educore/core/reports'
import { readUpiSettings } from '@educore/core/commerce/upi'
import { sharePointFor } from '@educore/core/media'
import type { PersonAction } from '@educore/core/reports/person'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess } from '@/lib/dal'
import { dateShort, nowMs, timeShort } from '@/lib/format'
import { weekday, weekdayLong } from '@/lib/live'
import { money } from '@/lib/money'
import { byUrgency, loadPeople, type Person } from '@/lib/admin-people'
import { expectedAt, came, loadActivity, loadAttendance, loadSessions, thisWeekFrom } from '@/lib/admin-students'
import { quickActions, rights, waitingPayments } from './_components/sections'
import { Nums, PageHeader, Card, type Figure } from './_components/ui'
import { Ico, type AdminIcon } from './_components/icons'
import { NewFiles } from './_components/new-files'
import { loadBatchSessions } from './batches/[id]/sessions'
import { RowAction } from './students/people-list'
import { toRow } from './students/rows'

export const metadata = { title: 'Home' }

/** A line that needs someone: what it is, and the button that deals with it. */
interface Todo { key: string; icon: AdminIcon; title: string; text: string; button?: React.ReactNode; href?: string }

/** Problems about people, most urgent first. More than a few of one kind are told as one line. */
const KINDS: { action: PersonAction; icon: AdminIcon; many: (n: number) => string; href: string }[] = [
  { action: 'switch_on', icon: 'lock', many: (n) => `${n} people have an account but their access is off`, href: '/admin/students' },
  { action: 'choose_batch', icon: 'layers', many: (n) => `${n} students are in no batch, so they see no recordings`, href: '/admin/students' },
  { action: 'copy_link', icon: 'mail', many: (n) => `${n} invite emails could not be delivered`, href: '/admin/students' },
  { action: 'resend', icon: 'mail', many: (n) => `${n} people have not joined`, href: '/admin/students?show=invited' },
  { action: 'extend', icon: 'clock', many: (n) => `${n} students are about to lose access`, href: '/admin/students' },
  { action: 'give_access', icon: 'userplus', many: (n) => `${n} people signed up and have no access`, href: '/admin/students' },
  { action: 'whatsapp', icon: 'alert', many: (n) => `${n} students have gone quiet or not started`, href: '/admin/students' },
]
const ONE_LINE_AFTER = 3
const PAYMENTS_SHOWN = 3

/* What needs you, what you can do, and how things are going, in that order. */
export default async function AdminHome({ searchParams }: PageProps<'/[tenant]/admin'>) {
  const a = await requireAccess({ permission: 'member.view' }, '/admin')
  const sp = await searchParams
  // Ask for the two-step code once, on the way in, rather than in the middle of a job.
  if (!sp.later && holds(a, 'enrollment.manage') && !can(a, 'enrollment.manage')) {
    const factors = await a.db.auth.mfa.listFactors()
    if (factors.data?.totp.length) redirect('/admin/mfa?next=%2Fadmin')
  }
  const r = rights(a)
  const tz = a.bundle.tenant.timezone
  const now = nowMs()
  const tid = a.bundle.tenant.id
  const courseProduct = isEnabled(a.bundle.features, 'catalog.courses')
  // The first of this month, midnight in India.
  const monthStart = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' }).format(now)}-01T00:00:00+05:30`).toISOString()

  const [waiting, people, activity, sessions, month, empty, courses, staff, gateway, settings, batchRows] = await Promise.all([
    waitingPayments(a),
    courseProduct && (r.progress || r.attendance || r.grant) ? loadPeople(a, now) : null,
    r.progress ? loadActivity(a, thisWeekFrom(now, tz)) : null,
    r.classes && !r.batches ? loadSessions(a, now) : null,
    r.orders ? a.db.from('orders').select('total_minor').eq('status', 'paid').gte('paid_at', monthStart).limit(5000) : null,
    // Published video topics with nothing to play.
    r.teach ? a.db.from('lessons').select('id, course_id, courses!inner(status, deleted_at)', { count: 'exact' }).in('type', ['video', 'live']).eq('is_published', true)
      .is('media_asset_id', null).is('external_url', null).is('deleted_at', null).neq('courses.status', 'archived').is('courses.deleted_at', null)
      .order('created_at', { ascending: false }).limit(1) : null,
    r.teach ? a.db.from('courses').select('id, title, status').is('deleted_at', null).neq('status', 'archived').order('updated_at', { ascending: false }).limit(20) : null,
    r.team ? a.db.from('member_roles').select('member_id, roles!inner(kind)').eq('roles.kind', 'staff').limit(50) : null,
    r.paymentSetup ? a.db.from('payment_gateway_accounts').select('mode').eq('is_active', true).eq('is_default', true).maybeSingle() : null,
    r.paymentSetup ? a.db.from('tenant_settings').select('commerce').eq('tenant_id', tid).maybeSingle() : null,
    r.batches ? a.db.from('batches').select('id, name, status, settings, batch_courses(course_id)').not('status', 'in', '(completed,cancelled)')
      .order('start_date', { ascending: false, nullsFirst: true }).limit(20) : null,
  ])

  const running = (batchRows?.data ?? []).filter((b) => b.batch_courses.length).slice(0, 6)
  const perBatch = await Promise.all(running.map(async (b) => ({
    batch: b,
    sessions: (await Promise.all(b.batch_courses.map((c) => loadBatchSessions(a, b.id, c.course_id, now)))).flat(),
  })))

  const all = people?.people ?? []
  const mayGrant = people?.mayGrant ?? false
  const hasAccess = (p: Person) => p.enrolments.some((e) => !e.expiresAt || Date.parse(e.expiresAt) > now)
  const students = all.filter(hasAccess)
  const ids = new Set(students.map((s) => s.memberId))
  const studiedThisWeek = new Set((activity ?? []).filter((d) => ids.has(d.memberId) && studied(d)).map((d) => d.memberId)).size

  const personTodo = (p: Person, icon: AdminIcon): Todo => {
    const row = toRow(a, p, mayGrant)
    const href = `/admin/students?${p.query}`
    const acts = mayGrant || row.action === 'check_payment' || row.action === 'whatsapp'
    return { key: p.key, icon, title: p.name, text: p.status.text, ...(acts ? { button: <RowAction row={row} mayGrant={mayGrant} href={href} /> } : { href }) }
  }

  const todo: Todo[] = []

  // 1. Money: someone paid and is waiting.
  const paid = all.filter((p) => p.status.action === 'check_payment').sort(byUrgency).slice(0, PAYMENTS_SHOWN)
  for (const p of paid) todo.push(personTodo(p, 'inbox'))
  if (waiting > paid.length) {
    const more = waiting - paid.length
    todo.push({ key: 'pay', icon: 'inbox', title: `${more} ${paid.length ? 'more ' : ''}${more === 1 ? 'payment' : 'payments'} to check`, text: 'The course opens when you approve it', href: '/admin/payments/upi' })
  }

  // 2. Classes held with nothing to watch, and copies that failed.
  for (const { batch, sessions: list } of perBatch) {
    for (const s of list.filter((x) => x.group === 'attention').slice(0, 3)) {
      const href = `/admin/batches/${batch.id}?session=${encodeURIComponent(s.key)}`
      const failed = Boolean(s.lessonId)
      todo.push({
        key: `${batch.id}:${s.key}`, icon: 'video',
        title: failed ? 'A file or video did not copy' : s.at ? `${weekdayLong(s.at)}’s class has no recording` : 'A class has no recording',
        text: [batch.name, s.title, s.at ? dateShort(s.at) : null].filter(Boolean).join(' · '),
        button: <Link className="btn btn-line sm" href={href} aria-label={`${failed ? 'Open' : 'Add the recording'}: ${s.title}`}>{failed ? 'Open' : 'Add'}</Link>,
      })
    }
  }

  // 3. People who need a hand.
  for (const kind of KINDS) {
    // Access that ended long ago is history, not a job for today.
    const found = all.filter((p) => p.status.needs && p.status.action === kind.action && (kind.action !== 'extend' || hasAccess(p))).sort(byUrgency)
    if (found.length > ONE_LINE_AFTER) todo.push({ key: kind.action, icon: kind.icon, title: kind.many(found.length), text: 'See who, and deal with each', href: kind.href })
    else for (const p of found) todo.push(personTodo(p, kind.icon))
  }

  // 4. Content.
  const emptyCount = empty?.count ?? 0
  if (emptyCount > 0) {
    const first = empty!.data![0]!
    todo.push({
      key: 'empty', icon: 'video', title: emptyCount === 1 ? '1 topic has no video' : `${emptyCount} topics have no video`, text: 'Students see “not ready”',
      href: emptyCount === 1 ? `/admin/courses/${first.course_id}/lessons/${first.id}` : `/admin/courses/${first.course_id}?show=empty`,
    })
  }
  // Without batches: the last class held, and who did not join.
  const last = r.attendance ? sessions?.find((s) => s.held) : undefined
  if (last && now - new Date(last.endsAt).getTime() < 7 * 86_400_000) {
    const marks = await loadAttendance(a, [last.id])
    const missed = expectedAt(last, all.flatMap((p) => p.enrolments)).filter((e) => !came(marks.find((m) => m.memberId === e.memberId)?.status)).length
    if (missed) todo.push({ key: 'missed', icon: 'cal', title: `${missed} ${missed === 1 ? 'student' : 'students'} missed ${weekdayLong(last.startsAt)}’s class`, text: `${last.title}. Mark anyone who came another way.`, href: '/admin/students/classes' })
  }

  // New files are looked up after the page is shown: SharePoint can take a moment.
  const folders = r.teach && can(a, 'content.upload') && sharePointFor(a.bundle.tenant.slug).ready
    ? running.flatMap((b) => {
      const set = (b.settings ?? {}) as { folder?: string; seen?: string[] }
      return set.folder && b.batch_courses[0] ? [{ id: b.id, name: b.name, courseId: b.batch_courses[0].course_id, folder: set.folder, seen: set.seen ?? [] }] : []
    })
    : []

  const list = courses?.data ?? []
  const oneCourse = list.length === 1 ? list[0]!.id : null
  const courseHref = oneCourse ? `/admin/courses/${oneCourse}` : '/admin/courses'
  const actions = quickActions(a, oneCourse)
  const upcoming = (sessions ?? []).filter((s) => !s.held).reverse().slice(0, 4)

  // Things an academy needs before it can take students. Each line is shown only to someone who can do it.
  const upiOn = settings ? readUpiSettings((settings.data?.commerce as { upi?: unknown } | null)?.upi).enabled : false
  const contact = a.bundle.branding.contact
  const setup = [
    r.editCourses && { done: list.some((c) => c.status === 'published'), title: 'Publish a course', text: 'Nobody can see it until you do', href: courseHref },
    r.website && { done: Boolean(contact.whatsapp || contact.phone || contact.email), title: 'Add your contact details', text: 'The WhatsApp button and footer on your website use them', href: '/admin/contact' },
    r.paymentSetup && { done: upiOn || Boolean(gateway?.data), title: 'Set up how students pay', text: 'A UPI ID is enough to start', href: '/admin/payments' },
    r.website && { done: Boolean(a.bundle.branding.tagline), title: 'Add a one-line description', text: 'It shows with your name', href: '/admin/branding' },
    r.team && { done: new Set(staff?.data?.map((s) => s.member_id)).size > 1, title: 'Add a team member', text: 'Optional: someone to help with students or content', href: '/admin/team' },
  ].filter(Boolean) as { done: boolean; title: string; text: string; href: string }[]
  const doneCount = setup.filter((s) => s.done).length

  const received = month?.data ?? []
  const figures = [
    people && { label: 'Students with a course', value: students.length, sub: <Link className="link" style={{ fontSize: 14 }} href="/admin/students">See all students</Link> },
    activity && { label: 'Studied this week', value: studiedThisWeek, unit: `of ${students.length}`, sub: <Link className="link" style={{ fontSize: 14 }} href="/admin/students/insights">See progress</Link> },
    month && { label: 'Received this month', value: money(received.reduce((s, o) => s + o.total_minor, 0)), sub: <Link className="link" style={{ fontSize: 14 }} href="/admin/orders">{received.length} {received.length === 1 ? 'payment' : 'payments'}</Link> },
  ].filter(Boolean) as Figure[]

  return (
    <>
      <PageHeader title={`Hello, ${a.memberName.split(' ')[0]}`} lead={todo.length || folders.length ? undefined : 'Nothing needs you right now.'} />
      <div className="stack">
        {(todo.length > 0 || folders.length > 0) && (
          <Card title="Needs you">
            <div className="todo wait">
              {todo.map((t) => {
                const inner = (
                  <>
                    <span className="ti"><Ico n={t.icon} /></span>
                    <span><b>{t.title}</b><span className="s">{t.text}</span></span>
                  </>
                )
                return t.href
                  ? <Link key={t.key} href={t.href}>{inner}<Ico n="right" className="go" /></Link>
                  : <div key={t.key} className="li">{inner}<span className="todo-a">{t.button}</span></div>
              })}
              {folders.map((f) => (
                <Suspense key={f.id} fallback={null}>
                  <NewFiles a={a} batchId={f.id} courseId={f.courseId} folder={f.folder} seen={f.seen} now={now}>
                    {(n) => (
                      <div className="li">
                        <span className="ti"><Ico n="inbox" /></span>
                        <span><b>{n} new {n === 1 ? 'file' : 'files'} in SharePoint</b><span className="s">{f.name}</span></span>
                        <span className="todo-a"><Link className="btn btn-line sm" href={`/admin/batches/${f.id}?folder=1`} aria-label={`Review new files for ${f.name}`}>Review</Link></span>
                      </div>
                    )}
                  </NewFiles>
                </Suspense>
              ))}
            </div>
          </Card>
        )}

        {actions.length > 0 && (
          <nav aria-label="Common tasks" className="quick">
            {actions.map((q) => <Link key={q.href} href={q.href}><span className="ti"><Ico n={q.icon} /></span>{q.label}</Link>)}
          </nav>
        )}

        {perBatch.length > 0 && (
          <Card title="Running now" aside={<Link className="link" href="/admin/batches">All batches</Link>}>
            <div className="todo">
              {perBatch.map(({ batch, sessions: rows }) => {
                const count = students.filter((p) => p.enrolments.some((e) => e.batchId === batch.id)).length
                const next = rows.find((s) => s.group === 'coming' && s.class)?.class
                return (
                  <Link key={batch.id} href={`/admin/batches/${batch.id}`}>
                    <span className="ti"><Ico n="layers" /></span>
                    <span>
                      <b>{batch.name}</b>
                      <span className="s">{[
                        people ? `${count} ${count === 1 ? 'student' : 'students'}` : null,
                        next ? `next class ${weekday(next.startsAt)} ${dateShort(next.startsAt)}, ${timeShort(next.startsAt)}` : 'no class scheduled',
                      ].filter(Boolean).join(' · ')}</span>
                    </span>
                    <Ico n="right" className="go" />
                  </Link>
                )
              })}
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

        {sessions && (
          <Card title="Coming classes" aside={<Link className="link" href="/admin/students/classes">All classes</Link>}>
            {upcoming.length ? (
              <ul className="att">
                {upcoming.map((s) => <li key={s.id}><span><b>{weekday(s.startsAt)} {dateShort(s.startsAt)}, {timeShort(s.startsAt)}</b><small>{s.title}</small></span></li>)}
              </ul>
            ) : <p className="tl-empty">No class is scheduled.{r.schedule && <> <Link className="link" style={{ fontSize: 'inherit' }} href="/admin/students/classes?add=1">Schedule one</Link></>}</p>}
          </Card>
        )}

        {figures.length > 0 && <Nums items={figures} />}
      </div>
    </>
  )
}
