import Link from 'next/link'
import { isEnabled } from '@educore/features'
import { can, holds, requireAccess } from '@/lib/dal'
import { dateLong, timeShort } from '@/lib/format'
import { weekday } from '@/lib/live'
import { came, loadAttendance, studentRights } from '@/lib/admin-students'
import { Act } from '../../_components/act'
import { ConfirmButton } from '../../_components/confirm'
import { Msg } from '../../_components/ui'
import { ResourceUploader } from '../../courses/material-forms'
import { cancelClass, markPresent } from '../../students/classes/actions'
import { removeFailedCopy } from '../actions'
import { FileRow, RenameForm, ShowSwitch } from './session-controls'
import type { SessionRow } from './sessions'

export interface Attendee { memberId: string; name: string }

const KIND: Record<string, string> = { pdf: 'PDF', image: 'Picture', download: 'File', article: 'Reading', link: 'Link', lab: 'Lab', recording: 'Recording' }
const VIDEO: Record<string, string> = {
  ready: 'The video is ready.', copying: 'Copying from SharePoint…', preparing: 'Getting the video ready. This takes a few minutes.',
  failed: 'The video could not be copied.', link: 'Plays from a Teams link.',
}

export async function SessionPanel({ row, courseId, students, people, sharePoint, base, now }: {
  row: SessionRow; courseId: string; students: number; people: Attendee[]; sharePoint: boolean; base: string; now: number
}) {
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'cohort.batches' }, base)
  const edit = can(a, 'course.manage')
  const upload = edit && can(a, 'content.upload') && isEnabled(a.bundle.features, 'core.media')
  const rights = studentRights(a)
  const [resources, pending] = await Promise.all([
    row.lessonId ? a.db.from('lesson_resources').select('id, title, kind').eq('lesson_id', row.lessonId).is('deleted_at', null).order('position') : null,
    row.lessonId ? a.db.from('media_assets').select('id, title, status, metadata').eq('kind', 'document').in('status', ['uploading', 'failed']).eq('metadata->>lesson', row.lessonId) : null,
  ])
  const held = row.class && Date.parse(row.class.startsAt) <= now ? row.class : null
  const marks = held && rights.attendance ? await loadAttendance(a, [held.id]) : []
  const status = new Map(marks.map((m) => [m.memberId, m.status]))
  const attended = people.filter((p) => came(status.get(p.memberId)))
  const away = people.filter((p) => !came(status.get(p.memberId)))
  const recording = row.type === 'live' || row.type === 'video'
  const editor = row.lessonId ? `/admin/courses/${courseId}/lessons/${row.lessonId}` : null

  return (
    <>
      {row.lessonId && (
        <div className={`say ${row.shown ? 'ok' : row.video === 'failed' ? 'bad' : ''}`}>
          <p>{row.shown ? `Shown to students${students ? ` (${students})` : ''}` : row.video === 'copying' || row.video === 'preparing' ? 'Hidden until the video is ready' : 'Hidden from students'}</p>
          {edit && (row.shown || !recording || row.video === 'ready' || row.video === 'link') && <ShowSwitch courseId={courseId} lessonId={row.lessonId} shown={row.shown} students={students} />}
        </div>
      )}

      {row.lessonId && edit && (
        <section className="sect" aria-label="Name">
          <h3>Name</h3>
          <RenameForm key={row.title} lessonId={row.lessonId} title={row.title} />
        </section>
      )}

      {recording && (
        <section className="sect" aria-label="Recording">
          <h3>Recording</h3>
          {row.video ? (
            <div className="line">
              <span>{VIDEO[row.video]}</span>
              <span className="act">
                {row.video === 'failed' && row.mediaId && edit && <Act run={removeFailedCopy.bind(null, row.mediaId)}>Remove and add again</Act>}
                {editor && edit && row.video !== 'failed' && <Link className="btn btn-line sm" href={editor}>{row.video === 'ready' || row.video === 'link' ? 'Play or replace' : 'Open'}</Link>}
              </span>
            </div>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              <p className="small">No recording yet.</p>
              <div className="acts-row">
                {sharePoint && upload && <Link className="btn sm" href={`${base}folder=1`} scroll={false}>Add from SharePoint</Link>}
                {editor && upload && <Link className="btn btn-line sm" href={editor}>Upload from this computer</Link>}
              </div>
            </div>
          )}
        </section>
      )}

      {row.lessonId && (
        <section className="sect" aria-label="Files">
          <h3>Files</h3>
          {resources?.data?.length ? (
            <ul className="plain-list">
              {resources.data.map((r) => edit
                ? <FileRow key={r.id} id={r.id} title={r.title} note={KIND[r.kind] ?? r.kind} />
                : <li key={r.id}><span>{r.title}<small>{KIND[r.kind] ?? r.kind}</small></span></li>)}
            </ul>
          ) : !pending?.data?.length && <p className="small">No files yet.</p>}
          {(pending?.data?.length ?? 0) > 0 && (
            <ul className="plain-list">
              {pending!.data!.map((p) => (
                <li key={p.id}>
                  <span>{p.title}<small>{p.status === 'failed' ? String((p.metadata as { error?: string }).error ?? 'Could not be copied') : 'Copying…'}</small></span>
                  {p.status === 'failed' && edit && <Act run={removeFailedCopy.bind(null, p.id)}>Remove</Act>}
                </li>
              ))}
            </ul>
          )}
          {upload && <ResourceUploader courseId={courseId} topicId={row.lessonId} />}
        </section>
      )}

      {isEnabled(a.bundle.features, 'live.classes') && (
        <section className="sect" aria-label="Live class">
          <h3>Live class</h3>
          {row.class ? (
            <>
              <div className="line">
                <span><b>{weekday(row.class.startsAt)} {dateLong(row.class.startsAt)}, {timeShort(row.class.startsAt)}</b>
                  <span className="small" style={{ display: 'block' }}>{row.class.joinUrl ? 'Meeting link is set' : 'No meeting link yet'}</span></span>
                {rights.schedule && !held && <Link className="btn btn-line sm" href={`/admin/students/classes?edit=${row.class.id}`}>Change date or link</Link>}
              </div>
              {rights.schedule && !held && (
                <div>
                  <ConfirmButton action={cancelClass.bind(null, row.class.id)} label="Cancel this class" yes="Yes, cancel it" question="Cancel this class? Students will no longer see it.">
                    {row.class.seriesId && <label className="tick-line"><input type="checkbox" name="later" />And the later weeks</label>}
                  </ConfirmButton>
                </div>
              )}
              {held && rights.attendance && (
                <details className="fold">
                  <summary>{attended.length} of {people.length} joined</summary>
                  <ul className="plain-list">
                    {away.map((p) => (
                      <li key={p.memberId}>
                        <span>{p.name}<small>Did not join</small></span>
                        {rights.mark && holds(a, 'attendance.mark') && (
                          <form action={markPresent.bind(null, held.id, p.memberId)}><button className="btn btn-line sm" aria-label={`Mark ${p.name} present`}>Mark present</button></form>
                        )}
                      </li>
                    ))}
                    {attended.map((p) => <li key={p.memberId}><span>{p.name}</span><span className="small">{status.get(p.memberId) === 'late' ? 'Joined late' : 'Joined'}</span></li>)}
                  </ul>
                </details>
              )}
            </>
          ) : <p className="small">No class time for this session.{rights.schedule && <> <Link className="link" style={{ fontSize: 'inherit' }} href={`${base}times=1`} scroll={false}>Set class times</Link></>}</p>}
        </section>
      )}
      {!edit && <Msg tone="info">People who can edit courses add recordings and files.</Msg>}
    </>
  )
}
