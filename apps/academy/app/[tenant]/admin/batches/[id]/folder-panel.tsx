import { folderError, readBatchFolder, recordingsTarget, sharePointFor, type FolderView } from '@educore/core/media'
import { parseFolderLink, type PlannedSession } from '@educore/core/media/library'
import { can, requireAccess } from '@/lib/dal'
import { Msg } from '../../_components/ui'
import { AutoAddForm, FolderForm, LinkFolderForm, type FolderSession } from './folder-form'

// "Add from SharePoint" (plan/20 §5): the folder is linked once; the app sorts it into sessions; nothing reaches
// students without one press, unless staff switch on automatic adding for the batch.

const toRow = (s: PlannedSession): FolderSession => ({
  key: s.key, number: s.number, title: s.title, isNew: s.lessonId === null,
  video: s.video ? { itemId: s.video.itemId, size: s.video.size } : null, files: s.files.map((f) => f.name),
})

export async function FolderPanel({ batchId, courseId, close }: { batchId: string; courseId: string; close: string }) {
  const a = await requireAccess({ permission: 'course.manage', feature: 'cohort.batches' }, close)
  if (!can(a, 'content.upload')) return <div className="sect"><p>You do not have permission to add files.</p></div>
  const ready = sharePointFor(a.bundle.tenant.slug)
  if (!ready.ready) return <div className="sect"><Msg tone="info">{ready.why}</Msg></div>

  const [batch, sections, course, latest, students] = await Promise.all([
    a.db.from('batches').select('settings').eq('id', batchId).maybeSingle(),
    a.db.from('course_sections').select('id, title, label').eq('course_id', courseId).is('parent_id', null).is('deleted_at', null).order('position'),
    a.db.from('courses').select('settings').eq('id', courseId).maybeSingle(),
    a.db.from('lessons').select('section_id').eq('course_id', courseId).eq('batch_id', batchId).is('deleted_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    a.db.from('enrollments').select('id', { count: 'exact', head: true }).eq('batch_id', batchId).eq('course_id', courseId).eq('status', 'active'),
  ])
  const raw = String((batch.data?.settings as { folder?: unknown } | null)?.folder ?? '')
  const link = raw ? parseFolderLink(raw) : null
  const auto = (batch.data?.settings as { auto?: unknown } | null)?.auto
  const mode = auto === 'show' || auto === 'hidden' ? auto : 'off'
  if (!link) return <div className="sect"><LinkFolderForm batchId={batchId} current={raw} /></div>
  if (!sections.data?.length) return <div className="sect"><p>Add a month to the course first: new sessions go under a month.</p></div>

  let view: FolderView
  try {
    view = await readBatchFolder({ tenant: { id: a.bundle.tenant.id, slug: a.bundle.tenant.slug }, courseId, batchId }, link)
  } catch (e) {
    return <div className="sect"><Msg tone="bad">{folderError(e)}</Msg><LinkFolderForm batchId={batchId} current={raw} /></div>
  }
  const { plan } = view
  const usual = latest.data?.section_id ?? recordingsTarget(course.data?.settings)?.sectionId
  const section = sections.data.find((s) => s.id === usual)?.id ?? sections.data.at(-1)!.id

  return (
    <>
      <div className="sect">
        <p className="small">Folder: <b style={{ fontWeight: 600, color: 'var(--ink)' }}>{view.folderName}</b>
          {plan.already.length > 0 && ` · ${plan.already.length} ${plan.already.length === 1 ? 'file is' : 'files are'} already in the batch`}</p>
        <details className="fold">
          <summary>Change the folder</summary>
          <LinkFolderForm batchId={batchId} current={raw} />
        </details>
        <AutoAddForm batchId={batchId} courseId={courseId} current={mode} />
        {plan.skipped.length > 0 && (
          <details className="fold">
            <summary>{plan.skipped.length} left out</summary>
            <ul className="plain-list">
              {plan.skipped.map((s) => <li key={s.file.itemId}><span>{s.file.name}<small>{s.why === 'has_pdf' ? 'The PDF of the same name is used' : 'This kind of file cannot be added'}</small></span></li>)}
            </ul>
          </details>
        )}
      </div>
      {plan.sessions.length || plan.loose.length ? (
        <FolderForm batchId={batchId} courseId={courseId} close={close}
          sessions={plan.sessions.map(toRow)} loose={plan.loose.map((f) => ({ itemId: f.itemId, name: f.name }))}
          targets={view.sessions.filter((s) => !plan.sessions.some((p) => p.lessonId === s.lessonId)).map((s) => ({ key: `old:${s.lessonId}`, title: s.title }))
            .concat(plan.sessions.filter((p) => p.lessonId).map((p) => ({ key: p.key, title: p.title })))}
          sections={sections.data.map((s) => ({ id: s.id, title: s.label && s.label !== s.title ? `${s.label} · ${s.title}` : s.title }))}
          section={section} students={students.count ?? 0} />
      ) : <div className="sect"><p>Everything in this folder is already in the batch.</p></div>}
    </>
  )
}
