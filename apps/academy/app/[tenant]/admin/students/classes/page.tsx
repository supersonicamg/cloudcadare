import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { average, dayIn, percent, whatsappLink } from '@educore/core/reports'
import { SubmitButton } from '@educore/ui/submit-button'
import { isEnabled } from '@educore/features'
import { requireAccess } from '@/lib/dal'
import { dateShort, nowMs, timeShort } from '@/lib/format'
import { weekday } from '@/lib/live'
import { came, expectedAt, loadAttendance, loadEnrolments, loadSessions, studentRights } from '@/lib/admin-students'
import { ConfirmButton } from '../../_components/confirm'
import { Card, Empty, Nums, PageHeader, initials } from '../../_components/ui'
import { Ico } from '../../_components/icons'
import { nudge } from '../nudge'
import { ClassForm } from './class-form'
import { cancelClass, markPresent } from './actions'

export const metadata = { title: 'Classes' }

export default async function Classes({ searchParams }: PageProps<'/[tenant]/admin/students/classes'>) {
  const query = await searchParams
  const adding = query.add === '1'
  const editId = z.uuid().safeParse(query.edit).success ? String(query.edit) : null
  const a = await requireAccess({ permission: 'member.view' }, '/admin/students/classes')
  const rights = studentRights(a)
  if (!rights.attendance && !rights.schedule) notFound()
  const now = nowMs()
  const [sessions, enrolments, courses, links] = await Promise.all([
    loadSessions(a, now),
    loadEnrolments(a),
    rights.schedule ? a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title') : null,
    rights.schedule && isEnabled(a.bundle.features, 'cohort.batches') ? a.db.from('batch_courses').select('course_id, batches(id, name)') : null,
  ])
  // What a class needs beyond the lists: the link and the series, for changing or cancelling it.
  const coming = rights.schedule
    ? await a.db.from('live_sessions').select('id, title, course_id, batch_id, starts_at, ends_at, join_url, series_id').neq('status', 'cancelled').gte('ends_at', new Date(now).toISOString()).order('starts_at').limit(100)
    : null
  const series = new Set((coming?.data ?? []).filter((c) => c.series_id).map((c) => c.id))
  const editing = coming?.data?.find((c) => c.id === editId)
  const tz = a.bundle.tenant.timezone
  const edit = editing ? {
    id: editing.id, title: editing.title, course: editing.course_id ?? '', batch: editing.batch_id ?? '', link: editing.join_url ?? '',
    date: dayIn(editing.starts_at, tz), time: new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(editing.starts_at)),
    minutes: Math.round((new Date(editing.ends_at).getTime() - new Date(editing.starts_at).getTime()) / 60_000),
  } : null
  const held = sessions.filter((s) => s.held)
  const upcoming = sessions.filter((s) => !s.held).reverse()
  const marks = rights.attendance ? await loadAttendance(a, held.map((s) => s.id)) : []
  const at = new Map(marks.map((m) => [`${m.sessionId}:${m.memberId}`, m.status]))

  const classes = held.map((s) => {
    const expected = expectedAt(s, enrolments)
    const status = (memberId: string) => at.get(`${s.id}:${memberId}`)
    const late = expected.filter((e) => status(e.memberId) === 'late').length
    const joined = expected.filter((e) => came(status(e.memberId))).length
    return { s, of: expected.length, joined, late, away: expected.filter((e) => !came(status(e.memberId))) }
  })
  const counted = classes.filter((c) => c.of > 0)
  const everyone = new Map<string, boolean>()
  for (const c of counted) for (const e of expectedAt(c.s, enrolments)) everyone.set(e.memberId, (everyone.get(e.memberId) ?? true) && came(at.get(`${c.s.id}:${e.memberId}`)))

  const batches = (links?.data ?? []).flatMap((l) => (Array.isArray(l.batches) ? l.batches : l.batches ? [l.batches] : []).map((b) => ({ ...b, courseId: l.course_id })))
  const when = (iso: string) => <span className="d">{weekday(iso)} {dateShort(iso)}<small>{timeShort(iso)}</small></span>

  return (
    <>
      <PageHeader title="Live classes" lead="Schedule classes and see who joined.">
        {rights.schedule && !adding && !edit && <Link className="btn" href="/admin/students/classes?add=1"><Ico n="plus" />Add a class</Link>}
      </PageHeader>

      <div className="stack">
        {edit && (
          <Card title={`Change “${edit.title}”`} lead={series.has(edit.id) ? 'Only this week is changed.' : undefined}>
            <ClassForm key={edit.id} edit={edit} courses={courses?.data ?? []} batches={batches} today={dayIn(now, tz)} />
          </Card>
        )}
        {rights.schedule && adding && !edit && (
          <Card title="Add a class" lead="It shows on the students’ Live classes page.">
            {courses?.data?.length
              ? <ClassForm courses={courses.data} batches={batches} today={dayIn(now, a.bundle.tenant.timezone)} />
              : <p className="tl-empty">Create a course first.</p>}
          </Card>
        )}

        {upcoming.length > 0 && (
          <Card title="Coming up">
            <ul className="up">
              {upcoming.map((s) => (
                <li key={s.id}>
                  {when(s.startsAt)}
                  <span>{s.title}</span>
                  {rights.schedule && (
                    <span className="acts-row">
                      <Link className="link" href={`/admin/students/classes?edit=${s.id}`} aria-label={`Change ${s.title}, ${dateShort(s.startsAt)}`}>Change</Link>
                      <ConfirmButton action={cancelClass.bind(null, s.id)} label="Cancel class" name={`Cancel ${s.title}, ${dateShort(s.startsAt)}`} yes="Yes, cancel it" question={`Cancel “${s.title}” on ${dateShort(s.startsAt)}? Students will no longer see it.`}>
                        {series.has(s.id) && <label className="tick-line"><input type="checkbox" name="later" />And all the later weeks</label>}
                      </ConfirmButton>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}

        {rights.attendance && counted.length > 0 && (
          <Nums items={[
            { label: 'Classes held', value: held.length },
            { label: 'Average joined', value: `${average(counted.map((c) => percent(c.joined, c.of)))}%` },
            { label: 'Joined every class', value: [...everyone.values()].filter(Boolean).length, sub: 'Students' },
          ]} />
        )}

        {rights.attendance && (classes.length ? (
          <Card title="Held classes" lead="Open a class to see who was away.">
            <div className="cls">
              {classes.map(({ s, of, joined, late, away }, i) => (
                <details key={s.id} open={i === 0}>
                  <summary>
                    {when(s.startsAt)}
                    <span className="ttl">{s.title}</span>
                    <span className="bar"><i style={{ width: `${percent(joined, of)}%` }} /></span>
                    <span className="v">{joined} of {of}</span>
                    <Ico n="down" />
                  </summary>
                  <div className="body">
                    <p className="small">Joined on time {joined - late} · Late {late} · Away {away.length}</p>
                    {away.length > 0 && (
                      <ul className="away">
                        {away.map((e) => {
                          const wa = whatsappLink(e.phone, nudge(e.name, null) + `I did not see you in “${s.title}”. Is everything all right?`)
                          return (
                            <li key={e.memberId}>
                              <Link className="who" href={`/admin/students?s=${e.memberId}`} style={{ textDecoration: 'none' }}><span className="av" aria-hidden="true">{initials(e.name)}</span>{e.name}</Link>
                              <span className="acts-row">
                                {rights.mark && <form action={markPresent.bind(null, s.id, e.memberId)}><SubmitButton className="link" busyLabel="Marking…">Mark present</SubmitButton></form>}
                                {wa && <a className="ibtn" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Message ${e.name} on WhatsApp`}><Ico n="wa" /></a>}
                              </span>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                </details>
              ))}
            </div>
            <div className="note-line" style={{ marginTop: 18 }}><Ico n="info" /><span><b>Joined</b> means the student pressed Join on their class page. Classes run on Teams, so we cannot see how long they stayed.</span></div>
          </Card>
        ) : !upcoming.length && !adding && (
          <div className="pn"><Empty icon="cal" title="No classes yet">Add one and it appears on your students’ Live classes page.</Empty></div>
        ))}
      </div>
    </>
  )
}
