import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { after } from 'next/server'
import { z } from 'zod'
import { finishVideos, sharePointFor } from '@educore/core/media'
import { dayIn } from '@educore/core/reports'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess } from '@/lib/dal'
import { dateLong, dateShort, nowMs, timeShort } from '@/lib/format'
import { weekday } from '@/lib/live'
import { byUrgency, loadPeople, type Person } from '@/lib/admin-people'
import { PageHeader, Tabs } from '../../_components/ui'
import { Ico } from '../../_components/icons'
import { NewFiles } from '../../_components/new-files'
import { Panel } from '../../_components/panel'
import { Act } from '../../_components/act'
import { ConfirmButton } from '../../_components/confirm'
import { AddStudentsPanel } from '../../students/add-students'
import { PersonPanel, PanelWait } from '../../students/person-panel'
import type { Row } from '../../students/people-list'
import { toRow } from '../../students/rows'
import { deleteBatch, remindBatch, setContent } from '../actions'
import { EditBatchForm } from '../edit-form'
import { PickForm, type Pick } from '../pick-form'
import { ShowButton } from '../recording-controls'
import { AutoRefresh } from './auto-refresh'
import { BatchStudents } from './batch-students'
import { FolderPanel } from './folder-panel'
import { SessionPanel } from './session-panel'
import { loadBatchSessions, type SessionRow } from './sessions'
import { TimesForm } from './times-form'

export const metadata = { title: 'Batch' }

/* One batch, one page (plan/20 §4): its sessions and its students side by side, no tabs to hunt through. */

const FINISHED_SHOWN = 5

function meta(s: SessionRow): string {
  const video = s.video === 'copying' ? 'Copying…' : s.video === 'preparing' ? 'Getting ready…' : s.video === 'failed' ? 'Video failed' : s.video ? 'Recording' : s.type === 'live' ? 'No recording' : null
  return [
    s.class && s.group === 'coming' ? `${timeShort(s.class.startsAt)} · ${s.class.joinUrl ? 'Meeting link set' : 'No meeting link'}` : video,
    s.files ? `${s.files} ${s.files === 1 ? 'file' : 'files'}` : null,
    s.copying ? `${s.copying} copying` : null,
    s.failed ? `${s.failed} failed` : null,
  ].filter(Boolean).join(' · ')
}

export default async function Batch({ params, searchParams }: PageProps<'/[tenant]/admin/batches/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const sp = await searchParams
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' }, `/admin/batches/${id}`)
  const now = nowMs()
  const tz = a.bundle.tenant.timezone

  const batch = await a.db.from('batches').select('id, name, status, start_date, end_date, settings, batch_courses(course_id, courses(title))').eq('id', id).maybeSingle()
  if (!batch.data) notFound()
  const courses = batch.data.batch_courses.flatMap((l) => { const c = Array.isArray(l.courses) ? l.courses[0] : l.courses; return c ? [{ id: l.course_id, title: c.title }] : [] })
  const course = courses.find((c) => c.id === sp.course) ?? courses[0]
  if (!course) notFound()
  const settings = (batch.data.settings ?? {}) as { access_until?: string; takes_new?: string; folder?: string; seen?: string[] }

  const base = `/admin/batches/${id}${courses.length > 1 ? `?course=${course.id}` : ''}`
  const q = courses.length > 1 ? `${base}&` : `${base}?`
  const manage = can(a, 'course.manage')
  const sharePoint = manage && can(a, 'content.upload') && sharePointFor(a.bundle.tenant.slug).ready
  const times = isEnabled(a.bundle.features, 'live.classes') && holds(a, 'live.manage')

  const [sessions, people] = await Promise.all([loadBatchSessions(a, id, course.id, now), loadPeople(a, now)])
  const mine = people.people.filter((p) => p.enrolments.some((e) => e.batchId === id && e.courseId === course.id) || p.invites.some((i) => i.batchId === id && i.courseId === course.id))
  const withAccess = mine.filter((p) => p.enrolments.some((e) => e.batchId === id && e.courseId === course.id))
  const students = withAccess.length
  const notJoined = mine.filter((p) => !p.memberId).length
  const copying = sessions.some((s) => s.video === 'copying' || s.video === 'preparing' || s.copying)
  // The scheduled job does this too; a page someone is watching should not have to wait for it.
  if (copying) after(() => finishVideos(a.bundle.tenant.id).then(() => {}))

  const row = (p: Person): Row => ({
    ...toRow(a, p, people.mayGrant), batchIds: [id], query: courses.length > 1 ? `course=${course.id}&${p.query}` : p.query,
    enrollmentId: p.enrolments.find((e) => e.batchId === id && e.courseId === course.id)?.id ?? null,
    listId: p.invites.find((i) => i.batchId === id && i.courseId === course.id)?.id ?? null,
  })

  // Recordings with no batch are invisible to everyone once a course has batches: say so, and offer to take them in.
  const stray = manage ? await a.db.from('lessons').select('id, title, published_at').eq('course_id', course.id).eq('type', 'live').is('batch_id', null).eq('is_preview', false).is('deleted_at', null).order('published_at').limit(300) : null
  const loose: Pick[] = (stray?.data ?? []).map((l) => ({ value: `l:${l.id}`, label: l.title, note: l.published_at ? dateLong(l.published_at) : undefined }))

  const open = str(sp.session) ? sessions.find((s) => s.key === str(sp.session)) : undefined
  const person = sp.s || sp.i ? people.people.find((p) => (sp.s ? p.memberId === sp.s : p.invites.some((i) => i.id === sp.i))) : undefined

  const date = (day: string) => dateLong(`${day}T12:00:00+05:30`)
  const lead = [
    batch.data.start_date ? `${date(batch.data.start_date)}${batch.data.end_date ? ` to ${date(batch.data.end_date)}` : ''}` : null,
    settings.access_until ? `access ends ${date(settings.access_until)}` : null,
    courses.length > 1 ? null : course.title,
    settings.takes_new === 'true' ? 'new payments join this batch' : null,
  ].filter(Boolean).join(' · ')

  const groups = (g: SessionRow['group']) => sessions.filter((s) => s.group === g)
  const done = groups('shown')
  const hidden = groups('hidden')

  const list = (items: SessionRow[]) => (
    <ul className="sessions">
      {items.map((s) => (
        <li key={s.key}>
          <Link className="open" href={`${q}session=${encodeURIComponent(s.key)}`} scroll={false} aria-label={`Open ${s.title}`} />
          <span className="num-col">{s.at ? <>{dateShort(s.at)}<small>{weekday(s.at)}</small></> : '–'}</span>
          <span className="who-t"><b>{s.title}</b><span>{meta(s)}</span></span>
          {s.group === 'hidden' && manage && s.lessonId && (s.video === 'ready' || s.video === 'link')
            ? <span className="end"><ShowButton courseId={course.id} lessonId={s.lessonId} title={s.title} shown={false} preparing={false} /></span>
            : s.group === 'attention' ? <span className="end"><span className="chip warn">{s.lessonId ? 'Failed' : 'Add recording'}</span></span> : null}
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <PageHeader title={batch.data.name} crumbs={[{ label: 'Batches', href: '/admin/batches' }, { label: batch.data.name }]} lead={lead || undefined}>
        {can(a, 'batch.manage') && <Link className="btn btn-line sm" href={`${q}edit=1`} scroll={false}>Edit batch</Link>}
      </PageHeader>
      <Tabs label="Course" current={base} items={courses.map((c) => ({ href: `/admin/batches/${id}?course=${c.id}`, label: c.title }))} />
      {copying && <AutoRefresh />}

      <div className="stack">
        {(notJoined > 0 || settings.folder || loose.length > 0) && (
          <div className="stack strip" style={{ gap: 8 }}>
            {sharePoint && settings.folder && (
              <Suspense fallback={null}>
                <NewFiles a={a} batchId={id} courseId={course.id} folder={settings.folder} seen={settings.seen ?? []} now={now}>
                  {(n) => (
                    <div className="note-line line">
                      <span><b>{n} new {n === 1 ? 'file' : 'files'}</b> in SharePoint.</span>
                      <Link className="btn btn-line sm" href={`${q}folder=1`} scroll={false}>Review</Link>
                    </div>
                  )}
                </NewFiles>
              </Suspense>
            )}
            {notJoined > 0 && people.mayGrant && (
              <div className="note-line line">
                <span><b>{notJoined} {notJoined === 1 ? 'person has' : 'people have'} not joined</b> yet.</span>
                <Act run={remindBatch.bind(null, id, course.id)} busy="Sending…">Send the invite again</Act>
              </div>
            )}
            {loose.length > 0 && (
              <div className="note-line warn-line" style={{ display: 'block' }}>
                <details className="fold">
                  <summary>{loose.length} class {loose.length === 1 ? 'recording is' : 'recordings are'} in no batch, so nobody sees {loose.length === 1 ? 'it' : 'them'}</summary>
                  <PickForm action={setContent.bind(null, course.id, id, true)} items={loose} button={`Add to ${batch.data.name}`} legend="Recordings in no batch" />
                </details>
              </div>
            )}
          </div>
        )}

        <div className="cols c2">
          <section className="pn" aria-labelledby="sessions-h">
            <div className="pn-h">
              <h2 className="h2" id="sessions-h">Sessions</h2>
              <div className="acts-row">
                {sharePoint && <Link className="btn sm" href={`${q}folder=1`} scroll={false}><Ico n="plus" />Add from SharePoint</Link>}
                {times && <Link className="btn btn-line sm" href={`${q}times=1`} scroll={false}>Set class times</Link>}
              </div>
            </div>
            {!sessions.length && <p className="tl-empty">Nothing yet. Add the recordings and files from SharePoint, or set the class times. In any order.</p>}
            {groups('attention').length > 0 && <><h3 className="group-h">Needs you</h3>{list(groups('attention'))}</>}
            {groups('coming').length > 0 && (
              <><h3 className="group-h">Coming</h3>{list(groups('coming').slice(0, 3))}
                {groups('coming').length > 3 && <details className="fold"><summary>{groups('coming').length - 3} more {groups('coming').length === 4 ? 'class' : 'classes'}</summary>{list(groups('coming').slice(3))}</details>}</>
            )}
            {done.length > 0 && (
              <><h3 className="group-h">Shown to students</h3>
                {done.length > FINISHED_SHOWN && <details className="fold"><summary>{done.length - FINISHED_SHOWN} earlier sessions</summary>{list(done.slice(0, -FINISHED_SHOWN))}</details>}
                {list(done.slice(-FINISHED_SHOWN))}</>
            )}
            {hidden.length > 0 && <details className="fold"><summary>Hidden from students ({hidden.length})</summary>{list(hidden)}</details>}
          </section>

          <section className="pn" aria-labelledby="students-h">
            <div className="pn-h">
              <h2 className="h2" id="students-h">Students {mine.length > 0 && mine.length}</h2>
              {people.mayGrant && <Link className="btn btn-line sm" href={`${q}add=1`} scroll={false}><Ico n="userplus" />Add</Link>}
            </div>
            <BatchStudents rows={[...mine].sort(byUrgency).map(row)} mayGrant={people.mayGrant} courseId={course.id} batchId={id}
              moveTo={people.batches.filter((b) => b.id !== id && b.courseIds.includes(course.id) && b.status !== 'completed' && b.status !== 'cancelled').map((b) => ({ id: b.id, name: b.name }))} />
          </section>
        </div>

        {students > 0 && (
          <section className="pn">
            <details className="fold">
              <summary>How this batch is doing</summary>
              {(() => {
                const all = withAccess.map((p) => p.enrolments.find((e) => e.batchId === id && e.courseId === course.id)!)
                const week = all.filter((e) => e.lastActivityAt && now - Date.parse(e.lastActivityAt) < 7 * 86_400_000).length
                const never = all.filter((e) => !e.lastActivityAt).length
                const pct = Math.round(all.reduce((n, e) => n + (e.total ? e.done / e.total : 0), 0) / all.length * 100)
                return (
                  <dl className="kv">
                    <div><dt>Studied in the last 7 days</dt><dd>{week} of {all.length}</dd></div>
                    <div><dt>Not started</dt><dd>{never}</dd></div>
                    <div><dt>Average finished</dt><dd>{pct}%</dd></div>
                  </dl>
                )
              })()}
              {can(a, 'progress.view') && <p><Link className="link" href="/admin/students/insights">See progress by lesson</Link></p>}
            </details>
          </section>
        )}
      </div>

      {(sp.s || sp.i) && (
        <Panel key={str(sp.s) || str(sp.i)} close={base} title={person?.name ?? 'Student'} sub={person && [person.email, person.phone].filter(Boolean).join(' · ')}>
          <Suspense fallback={<PanelWait />}><PersonPanel memberId={str(sp.s) || null} inviteId={str(sp.i) || null} /></Suspense>
        </Panel>
      )}
      {open && (
        <Panel key={open.key} close={base} title={open.title} sub={open.at ? `${weekday(open.at)} ${dateLong(open.at)}` : undefined}>
          <Suspense fallback={<PanelWait />}>
            <SessionPanel row={open} courseId={course.id} students={students} sharePoint={Boolean(sharePoint)} base={q} now={now}
              people={withAccess.map((p) => ({ memberId: p.memberId!, name: p.name }))} />
          </Suspense>
        </Panel>
      )}
      {sp.folder && manage && (
        <Panel key="folder" close={base} title={`Add to ${batch.data.name}`} wide>
          <Suspense fallback={<div className="sect" aria-busy="true"><p className="small">Reading the SharePoint folder…</p></div>}>
            <FolderPanel batchId={id} courseId={course.id} close={base} />
          </Suspense>
        </Panel>
      )}
      {sp.times && times && (
        <Panel key="times" close={base} title="Set class times">
          <TimesForm batchId={id} courseId={course.id} start={batch.data.start_date ?? ''} today={dayIn(now, tz)} />
        </Panel>
      )}
      {sp.add && people.mayGrant && (
        <Panel key="add" close={base} title={`Add students to ${batch.data.name}`} wide>
          <Suspense fallback={<PanelWait />}><AddStudentsPanel batchId={id} close={base} /></Suspense>
        </Panel>
      )}
      {sp.edit && can(a, 'batch.manage') && (
        <Panel key="edit" close={base} title="Edit batch">
          <div style={{ paddingTop: 20 }}>
            <EditBatchForm id={id} courseId={course.id} name={batch.data.name} status={batch.data.status} start={batch.data.start_date ?? ''} end={batch.data.end_date ?? ''}
              access={settings.access_until ?? ''} takesNew={settings.takes_new === 'true'} />
          </div>
          {!mine.length && !sessions.length && (
            <div className="sect"><ConfirmButton action={deleteBatch.bind(null, id)} label="Delete this batch" yes="Yes, delete it" question="Delete this empty batch?" /></div>
          )}
        </Panel>
      )}
    </>
  )
}
