import Link from 'next/link'
import { whatsappLink, daysBetween, dayIn } from '@educore/core/reports'
import { can, requireAccess } from '@/lib/dal'
import { nowMs } from '@/lib/format'
import { byStudent, loadEnrolments, readAll } from '@/lib/admin-students'
import { rights } from '../_components/sections'
import { Empty, PageHeader } from '../_components/ui'
import { Ico } from '../_components/icons'
import { nudge } from './nudge'
import { PeopleList, type Filter, type Row } from './people-list'

export const metadata = { title: 'All students' }

const FILTERS: Filter[] = ['all', 'attention', 'active', 'none', 'nocourse', 'invited', 'suspended']

/* Everyone the academy teaches, or means to: with a course, signed up without one, invited, or suspended. */
export default async function Students({ searchParams }: PageProps<'/[tenant]/admin/students'>) {
  const { show } = await searchParams
  const a = await requireAccess({ permission: 'member.view' }, '/admin/students')
  const r = rights(a)
  const tz = a.bundle.tenant.timezone
  const now = nowMs()

  const [members, staff, enrolments, invited] = await Promise.all([
    readAll((from, to) => a.db.from('tenant_members').select('id, display_name, email, phone, joined_at, status').neq('status', 'erased').order('joined_at', { ascending: false }).order('id').range(from, to)),
    readAll((from, to) => a.db.from('member_roles').select('member_id, roles!inner(kind)').eq('roles.kind', 'staff').order('member_id').range(from, to)),
    loadEnrolments(a),
    r.grant
      ? readAll((from, to) => a.db.from('access_whitelist').select('id, email_norm, full_name, created_at, courses(title)').eq('status', 'waiting').order('created_at', { ascending: false }).order('id').range(from, to))
      : [],
  ])

  const team = new Set(staff.map((s) => s.member_id))
  const study = new Map(byStudent(enrolments, now, tz).map((s) => [s.memberId, s]))
  const courses = new Map<string, string[]>()
  for (const e of enrolments) courses.set(e.memberId, [...(courses.get(e.memberId) ?? []), e.courseTitle])
  const daysSince = (iso: string) => daysBetween(dayIn(iso, tz), dayIn(now, tz))

  const rows: Row[] = members
    // Staff are on the Team page. Someone who is staff and also studying still counts as a student.
    .filter((m) => !team.has(m.id) || study.has(m.id))
    .map((m) => {
      const s = study.get(m.id)
      const email = m.email?.toString() ?? ''
      const name = m.display_name || email || 'Student'
      const state = m.status === 'suspended' ? 'suspended' : !s ? 'nocourse' : !r.progress ? 'enrolled' : s.status
      return {
        id: m.id, href: `/admin/students/${m.id}`, name, email, courses: courses.get(m.id) ?? [], state,
        done: s?.done ?? 0, total: s?.total ?? 0, daysAway: s?.daysAway ?? null, joinedDays: daysSince(s?.joinedAt ?? m.joined_at),
        whatsapp: whatsappLink(m.phone, nudge(name, s?.daysAway ?? null)), phone: m.phone ?? '',
      }
    })

  // One line per invited person, however many courses they were invited to.
  const have = new Set(members.map((m) => m.email?.toString().toLowerCase()))
  const waiting = new Map<string, Row>()
  for (const w of invited) {
    const email = String(w.email_norm)
    const course = (Array.isArray(w.courses) ? w.courses[0] : w.courses)?.title ?? ''
    const row = waiting.get(email)
    if (row) row.courses.push(course)
    else if (!have.has(email)) {
      waiting.set(email, {
        id: w.id, href: `/admin/students/invites?q=${encodeURIComponent(email)}`, name: w.full_name || email, email, courses: [course], state: 'invited',
        done: 0, total: 0, daysAway: null, joinedDays: daysSince(w.created_at), whatsapp: null, phone: '',
      })
    }
  }

  const all = [...rows, ...waiting.values()]
  const initial = FILTERS.find((f) => f === show) ?? 'all'

  return (
    <>
      <PageHeader title="All students" lead="Everyone with a course, signed up without one, invited or suspended. Choose a name to change their courses or details.">
        {r.grant && <Link className="btn" href="/admin/students/add"><Ico n="userplus" />Add students</Link>}
      </PageHeader>
      {r.grant && !can(a, 'enrollment.manage') && (
        <p className="note-line" style={{ marginBottom: 16 }}>
          <Ico n="shield" /><span>To also see people you invited, <Link className="link" style={{ fontSize: 'inherit' }} href="/admin/mfa?next=%2Fadmin%2Fstudents">enter your two-step code</Link>.</span>
        </p>
      )}
      {all.length === 0 ? (
        <div className="pn"><Empty icon="users" title="No students yet">They appear here when they sign up or pay. You can also add them yourself with Add students.</Empty></div>
      ) : (
        <PeopleList key={initial} rows={all} initial={initial} progress={r.progress} />
      )}
    </>
  )
}
