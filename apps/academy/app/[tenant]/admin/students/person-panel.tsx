import Link from 'next/link'
import { average, dayIn } from '@educore/core/reports'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess, type Access } from '@/lib/dal'
import { dateLong, dateShort, nowMs } from '@/lib/format'
import { money } from '@/lib/money'
import { tenantOrigin } from '@/lib/outbox'
import { came, expectedAt, loadAttendance, loadQuizResults, loadSessions, readAll, studentRights } from '@/lib/admin-students'
import { inviteLinkFor, loadPeople, whatsappFor, type BatchRef, type Person } from '@/lib/admin-people'
import { Act, CopyText } from '../_components/act'
import { ConfirmButton } from '../_components/confirm'
import { Ico } from '../_components/icons'
import { hoursText } from './hours'
import { inviteAgain, removeAccess, removeInvite, resendInvite, restoreAccess, suspend, switchOn } from './actions'
import { BatchPick, DetailsForm, FixEmailForm, GiveForm, UntilPick } from './person-controls'

// One student, everything about them in one place (plan/20 §6). The first thing is a sentence that answers "can they
// get in?" with the one button that fixes it.

export function PanelWait() {
  return <div className="sect" aria-busy="true"><p className="small">Loading…</p></div>
}

const SOURCE: Record<string, string> = { purchase: 'Paid', admin: 'Added by your team', free: 'Joined free', bundle: 'Bundle', subscription: 'Subscription', import: 'From your email list', coupon: 'Discount code', trial: 'Trial' }

interface Seen { title: string; shown: boolean; video: boolean; files: number }

/** What one person can open in a course, given their batch: the same rule the database applies. */
async function canSee(a: Access, courseId: string, batchId: string | null, courseUsesBatches: boolean): Promise<Seen[]> {
  const batched = isEnabled(a.bundle.features, 'cohort.batches')
  const lessons = await readAll((from, to) => a.db.from('lessons').select(`id, title, type, is_published, position${batched ? ', batch_id' : ''}, lesson_resources(id, deleted_at)`)
    .eq('course_id', courseId).is('deleted_at', null).order('position').order('id').range(from, to) as unknown as PromiseLike<{
      data: { id: string; title: string; type: string; is_published: boolean; batch_id?: string | null; lesson_resources: { id: string; deleted_at: string | null }[] }[] | null
      error: { message: string } | null
    }>)
  return lessons
    .filter((l) => (l.batch_id ? l.batch_id === batchId : !(l.type === 'live' && courseUsesBatches)))
    .map((l) => ({
      title: l.title, shown: l.is_published, video: l.type === 'video' || l.type === 'live',
      files: l.lesson_resources.filter((r) => !r.deleted_at).length + (l.type === 'pdf' || l.type === 'download' || l.type === 'image' ? 1 : 0),
    }))
}

function SeeList({ title, items }: { title: string; items: Seen[] }) {
  const shown = items.filter((i) => i.shown)
  const hidden = items.filter((i) => !i.shown)
  const videos = shown.filter((i) => i.video).length
  const files = shown.reduce((n, i) => n + i.files, 0)
  return (
    <details className="fold">
      <summary>{title}: {videos} {videos === 1 ? 'video' : 'videos'} · {files} {files === 1 ? 'file' : 'files'}</summary>
      {items.length === 0 ? <p className="small">Nothing has been added for this batch yet.</p> : (
        <ul className="plain-list">
          {shown.map((i, n) => <li key={`s${n}`}><span>{i.title}</span></li>)}
          {hidden.map((i, n) => <li key={`h${n}`}><span>{i.title}<small>Hidden from students</small></span></li>)}
        </ul>
      )}
    </details>
  )
}

export async function PersonPanel({ memberId, inviteId }: { memberId: string | null; inviteId: string | null }) {
  const a = await requireAccess({ permission: 'member.view' }, '/admin/students')
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  const only = memberId && uuid.test(memberId) ? { memberId } : inviteId && uuid.test(inviteId) ? { inviteId } : null
  if (!only) return <div className="sect"><p className="small">That student was not found.</p></div>
  const now = nowMs()
  const tz = a.bundle.tenant.timezone
  const { people, batches, courses, mayGrant, locked } = await loadPeople(a, now, only)
  const p: Person | undefined = people[0]

  if (!p) {
    const gone = only.inviteId ? await a.db.from('access_whitelist').select('email_norm, status').eq('id', only.inviteId).maybeSingle() : null
    if (gone?.data?.status === 'removed') {
      return (
        <div className="sect">
          <p>The invite for {String(gone.data.email_norm)} was removed.</p>
          {mayGrant && <div><Act run={inviteAgain.bind(null, only.inviteId!)} busy="Inviting…">Invite again</Act></div>}
        </div>
      )
    }
    return <div className="sect"><p className="small">That student was not found.</p></div>
  }

  const rights = studentRights(a)
  const account = p.memberId !== null
  const academy = a.bundle.branding.displayName
  const wa = whatsappFor(academy, p)
  const link = !p.enrolments.length && mayGrant ? inviteLinkFor(a, p) : null
  const batchesFor = (courseId: string): BatchRef[] => batches.filter((b) => b.courseIds.includes(courseId) && b.status !== 'cancelled')
  const usesBatches = (courseId: string) => batches.some((b) => b.courseIds.includes(courseId))
  const pending = p.invites.filter((i) => !p.enrolments.some((e) => e.courseId === i.courseId))
  const has = new Set([...p.enrolments.map((e) => e.courseId), ...pending.map((i) => i.courseId)])
  const offer = courses.filter((c) => !has.has(c.id)).map((c) => ({ id: c.id, label: c.title }))
  const nameOf = (id: string) => courses.find((c) => c.id === id)?.title ?? 'Course'
  const mayPeople = holds(a, 'member.manage') && can(a, 'member.manage')

  const [removed, orders, certificates, sessions, quizzes, seen] = await Promise.all([
    account && mayGrant ? a.db.from('enrollments').select('id, course_id').eq('member_id', p.memberId!).eq('status', 'cancelled') : null,
    account && can(a, 'order.view') ? a.db.from('orders').select('id, order_no, status, total_minor, currency, placed_at').eq('member_id', p.memberId!).order('placed_at', { ascending: false }).limit(10) : null,
    account && isEnabled(a.bundle.features, 'learning.certificates') && can(a, 'certificate.manage')
      ? a.db.from('certificates').select('id, title, serial_no, issued_at, revoked_at').eq('member_id', p.memberId!).order('issued_at', { ascending: false }) : null,
    account && rights.attendance ? loadSessions(a, now) : null,
    account && rights.results ? loadQuizResults(a, p.memberId!) : null,
    Promise.all([
      ...p.enrolments.map((e) => ({ courseId: e.courseId, batchId: e.batchId })),
      ...pending.map((i) => ({ courseId: i.courseId, batchId: i.batchId })),
    ].map(async (x) => ({ ...x, items: await canSee(a, x.courseId, x.batchId, usesBatches(x.courseId)) }))),
  ])

  const held = (sessions ?? []).filter((s) => s.held && expectedAt(s, p.enrolments).length)
  const marks = await loadAttendance(a, held.map((s) => s.id), p.memberId ?? undefined)
  const attended = held.filter((s) => came(marks.find((m) => m.sessionId === s.id)?.status)).length
  const done = p.enrolments.reduce((n, e) => n + e.done, 0)
  const total = p.enrolments.reduce((n, e) => n + e.total, 0)
  const seconds = p.enrolments.reduce((n, e) => n + e.seconds, 0)
  const quizAvg = average((quizzes ?? []).map((q) => q.pct))
  const site = tenantOrigin(a.bundle.tenant.slug)
  const signIn = `Hi ${p.name.split(/[\s@]+/)[0]}, to sign in to ${academy}:\n1. Open ${site}/login\n2. Use this email: ${p.email}\n3. Forgot your password? Open ${site}/forgot-password and we email you a code to set a new one.`
  const since = (iso: string) => dayIn(iso, tz)

  const history = [
    ...p.enrolments.map((e) => ({ at: e.startedAt, text: `${SOURCE[e.source] ?? e.source}: ${e.courseTitle || nameOf(e.courseId)}` })),
    ...p.invites.map((i) => ({ at: i.createdAt, text: `Invited to ${i.course}` })),
    ...(p.sent ? [{ at: p.sent.at, text: p.sent.failed ? 'Invite email could not be delivered' : 'Invite email sent' }] : []),
    ...(account ? [{ at: p.joinedAt, text: 'Account created' }] : []),
    ...(p.lastActivityAt ? [{ at: p.lastActivityAt, text: 'Last studied' }] : []),
  ].sort((x, y) => y.at.localeCompare(x.at))

  const action = p.status.action
  const primary = action === 'check_payment' && p.payment ? <Link className="btn sm" href={`/admin/payments/upi?p=${p.payment.id}`}>Check payment</Link>
    : action === 'unsuspend' && mayPeople ? <Act run={suspend.bind(null, p.memberId!, false)} className="btn sm">Let them back in</Act>
    : action === 'resend' && mayGrant ? <Act run={resendInvite.bind(null, p.invites[0]!.id)} className="btn sm" busy="Sending…">Send invite again</Act>
    : action === 'copy_link' && link ? <CopyText text={link} className="btn sm">Copy invite link</CopyText>
    : action === 'switch_on' && mayGrant ? <Act run={switchOn.bind(null, p.invites[0]!.id)} className="btn sm">Switch it on</Act>
    : action === 'whatsapp' && wa ? <a className="btn sm" href={wa} target="_blank" rel="noopener noreferrer"><Ico n="wa" />WhatsApp</a>
    : null

  return (
    <>
      <div className={`say ${p.status.tone}`}>
        <p>{p.status.text}</p>
        <div className="acts-row">
          {primary}
          {link && action !== 'copy_link' && <CopyText text={link}>Copy invite link</CopyText>}
          {wa && action !== 'whatsapp' && <a className="btn btn-line sm" href={wa} target="_blank" rel="noopener noreferrer"><Ico n="wa" />WhatsApp</a>}
        </div>
      </div>

      {!account && mayGrant && pending[0] && (
        // Open when the email bounced: that is the usual reason.
        <details className="fold" open={p.sent?.failed}>
          <summary>Wrong email address?</summary>
          <FixEmailForm inviteId={pending[0].id} email={p.email} />
        </details>
      )}

      <section className="sect" aria-label="Access">
        <h3>Access</h3>
        {locked && <p className="small">To change access, <Link className="link" style={{ fontSize: 'inherit' }} href={`/admin/mfa?next=${encodeURIComponent(`/admin/students?${p.query}`)}`}>enter your two-step code</Link>.</p>}
        {p.enrolments.map((e) => {
          const title = e.courseTitle || nameOf(e.courseId)
          const options = batchesFor(e.courseId).map((b) => ({ id: b.id, label: b.name }))
          return (
            <div key={e.id} className="stack" style={{ gap: 10 }}>
              <div className="line">
                <b>{title}</b>
                {mayGrant && <Act run={removeAccess.bind(null, e.id)} className="danger" busy="Removing…" label={`Remove access to ${title}`}>Remove access</Act>}
              </div>
              {mayGrant ? (
                <div className="acts-row">
                  {options.length > 0 && <BatchPick key={e.batchId ?? 'none'} courseId={e.courseId} enrollmentId={e.id} value={e.batchId ?? ''} options={options} label={`Batch for ${title}`} />}
                  <span className="act"><span className="small">until</span><UntilPick key={e.expiresAt ?? 'none'} enrollmentId={e.id} value={e.expiresAt ? since(e.expiresAt) : ''} label={`Access to ${title} until`} /></span>
                </div>
              ) : (
                <p className="small">{batches.find((b) => b.id === e.batchId)?.name ?? (usesBatches(e.courseId) ? 'No batch' : '')}{e.expiresAt ? ` · until ${dateLong(e.expiresAt)}` : ' · no end date'}</p>
              )}
            </div>
          )
        })}
        {pending.map((i) => {
          const options = batchesFor(i.courseId).map((b) => ({ id: b.id, label: b.name }))
          return (
            <div key={i.id} className="stack" style={{ gap: 10 }}>
              <div className="line">
                <b>Invited to {i.course}</b>
                {mayGrant && i.status === 'waiting' && <Act run={removeInvite.bind(null, i.id)} className="danger" busy="Removing…">Remove invite</Act>}
              </div>
              {mayGrant && options.length > 0 && i.status === 'waiting'
                ? <div><BatchPick key={i.batchId ?? 'none'} courseId={i.courseId} inviteId={i.id} value={i.batchId ?? ''} options={options} label={`Batch for ${i.course}`} /></div>
                : null}
              <p className="small">{[i.batch, i.expiresAt ? `access until ${dateLong(i.expiresAt)}` : 'no end date', account ? 'not switched on yet' : 'opens when they join'].filter(Boolean).join(' · ')}</p>
            </div>
          )
        })}
        {(removed?.data ?? []).filter((r) => !p.enrolments.some((e) => e.courseId === r.course_id)).map((r) => (
          <div key={r.id} className="line">
            <span className="small">Access to {nameOf(r.course_id)} was removed.</span>
            <Act run={restoreAccess.bind(null, r.id)}>Give it back</Act>
          </div>
        ))}
        {!p.enrolments.length && !pending.length && <p className="small">No course is open for them.</p>}
        {account && mayGrant && p.memberStatus !== 'suspended' && offer.length > 0 && (
          <GiveForm memberId={p.memberId!} courses={offer} first={batches.find((b) => b.takesNew)?.id ?? ''}
            batches={batches.filter((b) => b.status !== 'cancelled' && b.status !== 'completed').map((b) => ({ id: b.id, label: b.name, courseIds: b.courseIds, until: b.accessUntil ?? '' }))} />
        )}
      </section>

      {seen.length > 0 && (
        <section className="sect" aria-label="Can see">
          <h3>{p.enrolments.length ? 'Can see' : account ? 'Will see once access is on' : 'Will see after joining'}</h3>
          {seen.map((s) => <SeeList key={`${s.courseId}:${s.batchId}`} title={batches.find((b) => b.id === s.batchId)?.name ?? nameOf(s.courseId)} items={s.items} />)}
        </section>
      )}

      {orders && (
        <section className="sect" aria-label="Payments">
          <h3>Payments</h3>
          {orders.data?.length ? (
            <ul className="plain-list">
              {orders.data.map((o) => (
                <li key={o.id}>
                  <Link className="link" href={`/admin/orders/${o.id}`}>{o.order_no}</Link>
                  <span>{money(o.total_minor, o.currency)} · {o.status.replace(/_/g, ' ')}{o.placed_at ? ` · ${dateShort(o.placed_at)}` : ''}</span>
                </li>
              ))}
            </ul>
          ) : <p className="small">No payments here.</p>}
        </section>
      )}

      {account && rights.progress && p.enrolments.length > 0 && (
        <section className="sect" aria-label="Study">
          <h3>Study</h3>
          <dl className="kv">
            <div><dt>Sessions finished</dt><dd>{done} of {total}</dd></div>
            <div><dt>Video watched</dt><dd>{hoursText(seconds)}</dd></div>
            {sessions && <div><dt>Live classes joined</dt><dd>{attended} of {held.length}</dd></div>}
            {quizAvg !== null && <div><dt>Quiz average</dt><dd>{quizAvg}%</dd></div>}
          </dl>
        </section>
      )}

      {certificates && (
        <section className="sect" aria-label="Certificate">
          <h3>Certificate</h3>
          {certificates.data?.length ? (
            <ul className="plain-list">
              {certificates.data.map((c) => (
                <li key={c.id}>
                  <span>{c.title}<small>{c.revoked_at ? 'Cancelled' : `Given ${dateLong(c.issued_at)}`}</small></span>
                  <Link className="link" href={`/admin/certificates?q=${encodeURIComponent(c.serial_no)}`}>Open</Link>
                </li>
              ))}
            </ul>
          ) : <p className="small">Not earned yet.</p>}
        </section>
      )}

      <section className="sect" aria-label="More">
        {history.length > 0 && (
          <details className="fold">
            <summary>History</summary>
            <ul className="plain-list">{history.map((h, i) => <li key={i}><span>{h.text}</span><span className="small">{dateLong(h.at)}</span></li>)}</ul>
          </details>
        )}
        {account && (
          <details className="fold">
            <summary>Help them sign in</summary>
            <div className="stack" style={{ gap: 10 }}>
              <p className="small" style={{ whiteSpace: 'pre-line' }}>{signIn}</p>
              <div><CopyText text={signIn}><Ico n="copy" />Copy message</CopyText></div>
            </div>
          </details>
        )}
        {account && mayPeople && !p.isStaff && (
          <details className="fold">
            <summary>Name and phone</summary>
            <DetailsForm key={`${p.name}|${p.phone}`} memberId={p.memberId!} name={p.name === p.email ? '' : p.name} phone={p.phone ?? ''} email={p.email} />
          </details>
        )}
        {account && p.isStaff && <p className="small">On your team. Change their role on the Team page.</p>}
        {account && mayPeople && !p.isStaff && p.memberId !== a.memberId && p.memberStatus !== 'suspended' && (
          <div>
            <ConfirmButton action={async () => { 'use server'; await suspend(p.memberId!, true) }} label="Suspend account" yes="Yes, suspend"
              question={`Stop ${p.name} from opening your academy? Progress and payments are kept.`} />
          </div>
        )}
        {account && <p className="small">Their notes and highlights are private. Staff cannot read them.</p>}
      </section>
    </>
  )
}
