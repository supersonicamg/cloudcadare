import Link from 'next/link'
import { average, dayIn, percent, recentWeeks, studied, weekStart } from '@educore/core/reports'
import { requireAccess } from '@/lib/dal'
import { dateShort, nowMs } from '@/lib/format'
import {
  byStudent, came, expectedAt, loadActivity, loadAttendance, loadEnrolments, loadOutline, loadProgress, loadQuizResults, loadSessions, studentRights, thisWeekFrom, topicCounts, weakTopic,
} from '@/lib/admin-students'
import { Card, Empty, Nums, PageHeader } from '../../_components/ui'
import { Ico } from '../../_components/icons'
import { hoursText } from '../hours'

export const metadata = { title: 'Progress' }

const header = <PageHeader title="Progress" lead="How your students are getting on, and which topics they stop at." />

export default async function Insights() {
  const a = await requireAccess({ permission: 'progress.view', feature: 'learning.progress' }, '/admin/students/insights')
  const rights = studentRights(a)
  const tz = a.bundle.tenant.timezone
  const now = nowMs()
  const today = dayIn(now, tz)

  const enrolments = await loadEnrolments(a)
  const ids = new Set(enrolments.map((e) => e.memberId))
  if (!ids.size) {
    return (
      <>
        {header}
        <div className="pn"><Empty icon="chart" title="Nothing to count yet">These charts fill in once students join and start watching.</Empty></div>
      </>
    )
  }
  const courseIds = [...new Set(enrolments.map((e) => e.courseId))]
  const earliest = enrolments.reduce((min, e) => (e.startedAt < min ? e.startedAt : min), enrolments[0]!.startedAt)
  const weeks = recentWeeks(today, 9, dayIn(earliest, tz))
  const [activity, outline, watched, sessions, quizzes] = await Promise.all([
    loadActivity(a, weeks[0]!),
    loadOutline(a, courseIds),
    loadProgress(a, { courseIds }),
    rights.attendance ? loadSessions(a, now) : null,
    rights.results ? loadQuizResults(a) : null,
  ])

  // The four numbers for the last seven days.
  const students = byStudent(enrolments, now, tz)
  const since = thisWeekFrom(now, tz)
  const recentDays = activity.filter((d) => d.day >= since && ids.has(d.memberId) && studied(d))
  const studiedCount = new Set(recentDays.map((d) => d.memberId)).size
  const seconds = recentDays.reduce((n, d) => n + d.seconds, 0)
  const avg = average(students.filter((x) => x.total > 0).map((x) => percent(x.done, x.total)))
  const inactive = students.filter((x) => x.status === 'inactive').length
  const quiet = inactive + students.filter((x) => x.status === 'slipping').length

  const perWeek = weeks.map((w) => new Set(activity.filter((d) => ids.has(d.memberId) && studied(d) && weekStart(d.day) === w).map((d) => d.memberId)).size)
  const most = Math.max(1, ...perWeek)
  const current = perWeek.at(-1)!
  const first = perWeek[0]!
  const weekLead = `${current} of ${ids.size} studied this week${weeks.length > 1 && first !== current ? `, ${current < first ? 'down' : 'up'} from ${first} in the week of ${dateShort(weeks[0]!)}` : ''}.`

  // Topics people opened but did not finish, worst first.
  const counts = topicCounts(outline.topics, enrolments, watched)
  const stops = outline.topics
    .map((t) => ({ t, c: counts.get(t.id)! }))
    .filter((x) => x.c.opened > 0)
    .sort((x, y) => x.c.finished / x.c.opened - y.c.finished / y.c.opened || y.c.opened - x.c.opened)
    .slice(0, 6)
  const flagged = stops.find((x) => weakTopic(x.c))

  const held = (sessions ?? []).filter((s) => s.held).slice(0, 4)
  const marks = await loadAttendance(a, held.map((s) => s.id))
  const classes = held.map((s) => {
    const expected = expectedAt(s, enrolments)
    const joined = expected.filter((e) => came(marks.find((m) => m.sessionId === s.id && m.memberId === e.memberId)?.status)).length
    return { s, joined, of: expected.length, pct: percent(joined, expected.length) }
  })

  const byTest = new Map<string, { title: string; scores: number[] }>()
  for (const q of quizzes ?? []) {
    if (!ids.has(q.memberId)) continue
    const t = byTest.get(q.testId) ?? { title: q.title, scores: [] }
    t.scores.push(q.pct)
    byTest.set(q.testId, t)
  }

  return (
    <>
      {header}
      <div className="stack">
        <Nums items={[
          { label: 'Studied this week', value: studiedCount, unit: `of ${students.length}`, sub: 'Watched or finished something' },
          { label: 'Average progress', value: avg === null ? '–' : `${avg}%`, sub: 'Of each student’s topics' },
          { label: 'Gone quiet', value: quiet, sub: <Link className="link" style={{ fontSize: 'inherit' }} href="/admin/students?show=attention">{inactive} for two weeks or more</Link> },
          { label: 'Video watched this week', value: hoursText(seconds), sub: studiedCount ? `${hoursText(seconds / studiedCount)} each, on average` : 'Nothing yet' },
        ]} />
        <Card title="Students who studied each week" lead={weekLead}>
          <div className="vbars" style={{ '--n': weeks.length } as React.CSSProperties} role="img" aria-label={perWeek.map((n, i) => `week of ${dateShort(weeks[i]!)}: ${n}`).join(', ')}>
            {perWeek.map((n, i) => (
              <div key={weeks[i]} className={`b${i === perWeek.length - 1 ? ' now' : ''}${n === 0 ? ' zero' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                <span>{n}</span><i style={{ height: `${Math.round((n / most) * 82)}%` }} />
              </div>
            ))}
          </div>
          <div className="vlab" style={{ '--n': weeks.length } as React.CSSProperties} aria-hidden="true">
            {weeks.map((w, i) => <span key={w} className={i === weeks.length - 1 ? 'now' : undefined}>{i === weeks.length - 1 ? 'This week' : dateShort(w)}</span>)}
          </div>
          <div className="legend"><span><i className="l" />Weeks gone</span><span><i />This week</span><span>“Studied” = watched or finished something that week</span></div>
        </Card>

        <div className="cols c2e">
          <Card title="Where students stop" lead="Of the students who opened a topic, how many finished it. Lowest first.">
            {stops.length ? (
              <>
                <div className="hbars">
                  {stops.map(({ t, c }) => {
                    const pct = percent(c.finished, c.opened)
                    const weak = weakTopic(c)
                    return (
                      <div key={t.id} className={`hb${weak ? ' flag' : ''}`}>
                        <div className="nm">
                          <b><Link href={`/admin/courses/${t.courseId}/lessons/${t.id}`} style={{ textDecoration: 'none' }}>{t.title}</Link></b>
                          <span>{c.finished} of {c.opened} finished{t.seconds ? ` · ${Math.round(t.seconds / 60)} min` : ''}{c.watched !== null ? ` · watched ${c.watched}%` : ''}</span>
                        </div>
                        <div className={`bar${weak ? ' low' : ''}`}><i style={{ width: `${pct}%` }} /></div>
                        <span className="v">{pct}%</span>
                      </div>
                    )
                  })}
                </div>
                <div className="legend">
                  <span><i className="w" />Under 60% finished</span>
                  {flagged && <Link className="link" style={{ fontSize: 15 }} href={`/admin/courses/${flagged.t.courseId}/lessons/${flagged.t.id}`}>Open the first one</Link>}
                </div>
              </>
            ) : <p className="tl-empty">Nobody has opened a topic yet.</p>}
          </Card>

          <div className="stack">
            {sessions && (
              <Card title="Live classes" lead="Students who joined, of those the class was for." aside={<Link className="link" href="/admin/students/classes">All classes</Link>}>
                {classes.length ? (
                  <div className="hbars">
                    {classes.map(({ s, joined, of, pct }) => (
                      <div key={s.id} className="hb tight">
                        <div className="nm"><b>{dateShort(s.startsAt)}</b><span>{s.title} · {joined} of {of}</span></div>
                        <div className="bar"><i style={{ width: `${pct}%` }} /></div>
                        <span className="v">{pct}%</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="tl-empty">No class has been held yet.</p>}
              </Card>
            )}
            {quizzes && (
              <Card title="Quizzes" lead="Average of each student’s best score.">
                {byTest.size ? (
                  <div className="hbars">
                    {[...byTest.entries()].map(([testId, t]) => {
                      const avg = average(t.scores)!
                      const under = t.scores.filter((s) => s < 50).length
                      return (
                        <div key={testId} className={`hb tight${avg < 60 ? ' flag' : ''}`}>
                          <div className="nm"><b>{t.title}</b><span>{t.scores.length} took it · {under} under 50%</span></div>
                          <div className={`bar${avg < 60 ? ' low' : ''}`}><i style={{ width: `${avg}%` }} /></div>
                          <span className="v">{avg}%</span>
                        </div>
                      )
                    })}
                  </div>
                ) : <p className="tl-empty">No quiz has been taken yet.</p>}
              </Card>
            )}
          </div>
        </div>

        <div className="pn how">
          <details>
            <summary><Ico n="down" />How these numbers are counted</summary>
            <dl>
              <dt>Studied</dt><dd>The student watched a video, finished a topic or submitted a quiz that week. Opening the dashboard alone does not count.</dd>
              <dt>Topics done</dt><dd>A topic counts when the video is watched to 90%, or it is opened or marked complete, as the topic’s own rule says.</dd>
              <dt>Video watched</dt><dd>Counted while a video plays. Reading a PDF is not timed, so this is a good trend, not an exact clock.</dd>
              <dt>Joined a class</dt><dd>The student pressed Join. Classes run on Teams, so we cannot see how long they stayed. You can mark someone present by hand.</dd>
              <dt>Where students stop</dt><dd>Students who finished the topic, out of the students who opened it. Flagged under 60% once three have opened it.</dd>
            </dl>
          </details>
        </div>
      </div>
    </>
  )
}
