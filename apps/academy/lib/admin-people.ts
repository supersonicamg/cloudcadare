import 'server-only'
import { inviteUrl } from '@educore/core/accounts/privileged'
import { INVITE_DAYS } from '@educore/core/accounts/invite-token'
import { daysBetween, dayIn, whatsappLink } from '@educore/core/reports'
import { personStatus, type PersonFacts, type PersonStatus } from '@educore/core/reports/person'
import { isEnabled } from '@educore/features'
import { can, holds, type Access } from '@/lib/dal'
import { loadEnrolments, readAll, type Enrolment } from '@/lib/admin-students'
import { money } from '@/lib/money'
import { tenantOrigin } from '@/lib/outbox'

// Everyone the academy teaches or means to, as one list (plan/20 §6): people with an account and people only invited.
// Each gets one sentence that answers "can they get in?" and one thing to press. Read with the user-scoped client, so
// row-level security decides what each role sees; a fact a role may not read is simply not used.

export interface Invitation {
  id: string; courseId: string; batchId: string | null; course: string; batch: string | null; status: string; expiresAt: string | null
  createdAt: string; phone: string | null; name: string | null
}

export interface Person {
  /** The member id, or "i:<invite id>" for someone without an account. */
  key: string
  memberId: string | null
  name: string
  email: string
  phone: string | null
  memberStatus: string | null
  joinedAt: string
  isStaff: boolean
  invites: Invitation[]
  enrolments: Enrolment[]
  lastActivityAt: string | null
  /** When the invite email was last sent, and whether that try failed. */
  sent: { at: string; failed: boolean } | null
  payment: { id: string; amount: string } | null
  status: PersonStatus
  /** Where the panel for this person lives. */
  query: string
}

export interface BatchRef { id: string; name: string; courseIds: string[]; status: string; startDate: string | null; endDate: string | null; accessUntil: string | null; takesNew: boolean }

export interface People {
  people: Person[]
  batches: BatchRef[]
  courses: { id: string; title: string }[]
  /** Staff may give and take access (two-step code entered). */
  mayGrant: boolean
  /** Staff would be able to after entering the two-step code. */
  locked: boolean
}

const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null
const settingsOf = (v: unknown) => (v ?? {}) as { access_until?: string; takes_new?: string }

export async function loadBatchRefs(a: Access): Promise<BatchRef[]> {
  if (!isEnabled(a.bundle.features, 'cohort.batches')) return []
  const { data, error } = await a.db.from('batches').select('id, name, status, start_date, end_date, settings, batch_courses(course_id)')
    .order('start_date', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error(`batches read failed: ${error.message}`)
  return data.map((b) => ({
    id: b.id, name: b.name, status: b.status, startDate: b.start_date, endDate: b.end_date,
    courseIds: b.batch_courses.map((c) => c.course_id),
    accessUntil: settingsOf(b.settings).access_until ?? null,
    takesNew: settingsOf(b.settings).takes_new === 'true',
  }))
}

/** `only`: one person, for their panel. */
export async function loadPeople(a: Access, now: number, only?: { memberId?: string; inviteId?: string }): Promise<People> {
  const tz = a.bundle.tenant.timezone
  const grantable = isEnabled(a.bundle.features, 'catalog.courses') && holds(a, 'enrollment.manage')
  const mayGrant = grantable && can(a, 'enrollment.manage')

  // An invite may belong to someone who has signed up since: find their account by the address.
  let memberId = only?.memberId ?? null
  let email: string | null = null
  if (only?.inviteId) {
    const row = await a.db.from('access_whitelist').select('email_norm').eq('id', only.inviteId).maybeSingle()
    email = row.data ? String(row.data.email_norm) : null
    if (!email) return { people: [], batches: [], courses: [], mayGrant, locked: grantable && !mayGrant }
    const m = await a.db.from('tenant_members').select('id').eq('email', email).neq('status', 'erased').maybeSingle()
    memberId = m.data?.id ?? null
  } else if (memberId) {
    const m = await a.db.from('tenant_members').select('email').eq('id', memberId).maybeSingle()
    email = m.data?.email ? String(m.data.email).toLowerCase() : null
  }
  const one_ = Boolean(only)

  const [members, staff, enrolments, expired, invited, batches, courses, proofs, sends] = await Promise.all([
    one_ && !memberId ? [] : readAll((from, to) => {
      let q = a.db.from('tenant_members').select('id, display_name, email, phone, joined_at, status').neq('status', 'erased')
        .order('joined_at', { ascending: false }).order('id').range(from, to)
      if (memberId) q = q.eq('id', memberId)
      return q
    }),
    readAll((from, to) => a.db.from('member_roles').select('member_id, roles!inner(kind)').eq('roles.kind', 'staff').order('member_id').range(from, to)),
    one_ && !memberId ? [] : loadEnrolments(a, memberId ?? undefined),
    one_ && !memberId ? [] : readAll((from, to) => {
      let q = a.db.from('enrollments').select('id, member_id, course_id, batch_id, source, status, started_at, expires_at, lessons_completed, lessons_total, total_time_seconds, last_activity_at, order_item_id, courses(title)')
        .in('status', ['expired', 'cancelled']).order('started_at').order('id').range(from, to)
      if (memberId) q = q.eq('member_id', memberId)
      return q
    }),
    grantable ? readAll((from, to) => {
      // `*`: the phone column arrives with migration 41.
      let q = a.db.from('access_whitelist').select('*, courses(title), batches(name)').in('status', ['waiting', 'expired'])
        .order('created_at', { ascending: false }).order('id').range(from, to)
      if (one_) q = q.eq('email_norm', email ?? '')
      return q
    }) : [],
    loadBatchRefs(a),
    a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title'),
    isEnabled(a.bundle.features, 'commerce.checkout') && (holds(a, 'payment.verify') || can(a, 'order.view'))
      ? a.db.from('payment_proofs').select('id, member_id, amount_minor, orders(currency)').eq('state', 'pending_review').limit(500)
      : null,
    can(a, 'report.view') ? (() => {
      let q = a.db.from('message_deliveries').select('recipient, status, created_at').eq('event_key', 'whitelist.invited')
        .order('created_at', { ascending: false }).limit(2000)
      if (one_) q = q.eq('recipient', email ?? '')
      return q
    })() : null,
  ])

  const team = new Set(staff.map((s) => s.member_id))
  const usesBatches = new Set(batches.flatMap((b) => b.courseIds))
  const paid = new Map((proofs?.data ?? []).map((p) => [p.member_id, { id: p.id, amount: money(p.amount_minor, one(p.orders)?.currency ?? 'INR') }]))
  const sent = new Map<string, { at: string; failed: boolean }>()
  for (const d of sends?.data ?? []) {
    const to = d.recipient.toLowerCase()
    if (!sent.has(to)) sent.set(to, { at: d.created_at, failed: d.status === 'failed' || d.status === 'bounced' })
  }

  const byMember = new Map<string, Enrolment[]>()
  const push = (e: Enrolment) => { const list = byMember.get(e.memberId); if (list) list.push(e); else byMember.set(e.memberId, [e]) }
  for (const e of enrolments) push(e)
  // A course that was taken away stays out of sight; one that ran out is what "Access ended" is about.
  for (const e of expired) {
    if (e.status !== 'expired' || byMember.get(e.member_id)?.some((x) => x.courseId === e.course_id)) continue
    push({
      id: e.id, memberId: e.member_id, courseId: e.course_id, batchId: e.batch_id, source: e.source, status: e.status, startedAt: e.started_at,
      expiresAt: e.expires_at ?? e.started_at, done: e.lessons_completed, total: e.lessons_total, seconds: Number(e.total_time_seconds),
      lastActivityAt: e.last_activity_at, orderItemId: e.order_item_id, name: '', email: '', phone: null, courseTitle: one(e.courses)?.title ?? '',
    })
  }

  const invitesOf = new Map<string, Invitation[]>()
  for (const w of invited) {
    const key = String(w.email_norm)
    const row: Invitation = {
      id: w.id, courseId: w.course_id, batchId: w.batch_id, course: one(w.courses)?.title ?? '', batch: one(w.batches)?.name ?? null,
      status: w.status, expiresAt: w.expires_at, createdAt: w.created_at, phone: (w as { phone?: string | null }).phone ?? null, name: w.full_name,
    }
    const list = invitesOf.get(key)
    if (list) list.push(row); else invitesOf.set(key, [row])
  }

  const facts = (p: Omit<Person, 'status' | 'query' | 'lastActivityAt'>, lastActivityAt: string | null): PersonFacts => {
    // Only an invite that could still open something they do not already have.
    const invite = p.invites.find((i) => !p.enrolments.some((e) => e.courseId === i.courseId))
    const sentAt = p.sent?.at ?? invite?.createdAt ?? now
    const sentDaysAgo = Math.max(0, daysBetween(dayIn(sentAt, tz), dayIn(now, tz)))
    return {
      suspended: p.memberStatus === 'suspended',
      hasAccount: p.memberId !== null,
      payment: p.payment,
      invite: invite ? {
        expired: invite.status === 'expired' || (invite.expiresAt !== null && Date.parse(invite.expiresAt) <= now) || sentDaysAgo >= INVITE_DAYS,
        sentDaysAgo, failed: p.sent?.failed ?? false, expiresAt: invite.expiresAt,
      } : null,
      access: p.enrolments.map((e) => ({
        expiresAt: e.expiresAt, hasBatch: e.batchId !== null, courseUsesBatches: usesBatches.has(e.courseId),
      })),
      lastActivityAt,
      joinedAt: p.enrolments.map((e) => e.startedAt).sort()[0] ?? p.joinedAt,
    }
  }
  const finish = (p: Omit<Person, 'status' | 'query' | 'lastActivityAt'>): Person => {
    const lastActivityAt = p.enrolments.reduce<string | null>((max, e) => (e.lastActivityAt && (!max || e.lastActivityAt > max) ? e.lastActivityAt : max), null)
    return { ...p, lastActivityAt, status: personStatus(facts(p, lastActivityAt), now, tz), query: p.memberId ? `s=${p.memberId}` : `i=${p.invites[0]!.id}` }
  }

  const people: Person[] = []
  const addresses = new Set<string>()
  for (const m of members) {
    const address = m.email ? String(m.email).toLowerCase() : ''
    addresses.add(address)
    const mine = byMember.get(m.id) ?? []
    const invites = invitesOf.get(address) ?? []
    // Staff are on the Team page. Someone who is staff and also studying still counts as a student.
    if (team.has(m.id) && !mine.length && !invites.length && !only) continue
    people.push(finish({
      key: m.id, memberId: m.id, name: m.display_name || address || 'Student', email: address, phone: m.phone ?? null,
      memberStatus: m.status, joinedAt: m.joined_at, isStaff: team.has(m.id), invites, enrolments: mine,
      sent: sent.get(address) ?? null, payment: paid.get(m.id) ?? null,
    }))
  }
  for (const [address, invites] of invitesOf) {
    if (addresses.has(address)) continue
    const first = invites[0]!
    people.push(finish({
      key: `i:${first.id}`, memberId: null, name: invites.find((i) => i.name)?.name || address, email: address,
      phone: invites.find((i) => i.phone)?.phone ?? null, memberStatus: null, joinedAt: first.createdAt, isStaff: false,
      invites, enrolments: [], sent: sent.get(address) ?? null, payment: null,
    }))
  }

  return {
    people,
    batches,
    courses: courses.data ?? [],
    mayGrant,
    locked: grantable && !mayGrant,
  }
}

/** The personal link for someone who has not joined, or who has an account without access. */
export function inviteLinkFor(a: Access, p: Person): string | null {
  const row = p.invites.find((i) => i.status === 'waiting')
  return row ? inviteUrl(tenantOrigin(a.bundle.tenant.slug), row.id) : null
}

export const whatsappFor = (academy: string, p: Person, text?: string) =>
  whatsappLink(p.phone, text ?? `Hi ${p.name.split(/[\s@]+/)[0]}, this is ${academy}.`)

export const RANK = { bad: 0, warn: 1, wait: 2, ok: 3 } as const
export const byUrgency = (x: Person, y: Person) => RANK[x.status.tone] - RANK[y.status.tone] || y.joinedAt.localeCompare(x.joinedAt)
