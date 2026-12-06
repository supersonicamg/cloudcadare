import { Icon, type IconName } from '@educore/ui/marks'
import { ConfirmButton } from '../../../../_components/confirm'
import { Menu } from '../../../../_components/menu'
import { Card } from '../../../../_components/ui'
import { SubmitButton } from '@educore/ui/submit-button'
import { moveResource, removeResource } from '../../../resource-actions'
import { AddMaterialForm, EditMaterialForm, PullInForm, ResourceUploader, type TopicChoice } from '../../../material-forms'

export interface MaterialRow {
  id: string; kind: string; title: string; hasFile: boolean; externalUrl: string | null; text: string; allowDownload: boolean
}

const KIND: Record<string, { name: string; icon: IconName }> = {
  pdf: { name: 'PDF', icon: 'doc' }, image: { name: 'Picture', icon: 'doc' }, article: { name: 'Reading', icon: 'note' }, link: { name: 'Web link', icon: 'link' },
  lab: { name: 'Lab', icon: 'doc' }, recording: { name: 'Class recording', icon: 'live' }, download: { name: 'File', icon: 'down' },
}

const item = 'flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left t-label !text-fg hover:bg-muted disabled:pointer-events-none disabled:opacity-40'

/**
 * "Study material" on the Edit topic screen: what sits next to the topic's video. Learners see it under "In this topic", in
 * this order. Nothing here is required to finish the topic. Files are added by drop; readings, links, labs and Teams
 * recordings are typed in; a loose topic that is really study material can be moved in.
 */
export function StudyMaterial({ courseId, topicId, rows, canUpload, loose }: { courseId: string; topicId: string; rows: MaterialRow[]; canUpload: boolean; loose: TopicChoice[] }) {
  return (
    <Card title="Study material" lead="PDFs, pictures, readings, links and labs that go with this topic. Students see them under the video. None of it is required to finish the topic.">
      <div className="grid gap-6">
        {rows.length > 0 ? (
          <ol className="divide-y divide-border rounded-2xl border border-border" aria-label="Study material in this topic">
            {rows.map((r, i) => {
              const k = KIND[r.kind] ?? { name: r.kind, icon: 'doc' as IconName }
              const empty = (['pdf', 'image', 'download'].includes(r.kind) && !r.hasFile) || (r.kind === 'link' && !r.externalUrl)
              return (
                <li key={r.id} className="grid gap-0">
                  <div className="flex items-center gap-3 px-4 py-2.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-primary"><Icon name={k.icon} className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="t-label !text-[16px] !text-fg">{r.title}</p>
                      <p className="mt-0.5 t-small">{k.name}{r.kind === 'download' ? (r.allowDownload ? ' · students may download' : ' · not offered for download') : ''}{empty ? ' · nothing in it yet' : ''}</p>
                    </div>
                    <Menu label={`Options for ${r.title}`}>
                      <div className="grid gap-1">
                        {(['up', 'down'] as const).map((dir) => (
                          <form key={dir} action={moveResource.bind(null, courseId, topicId, r.id, dir)}>
                            <SubmitButton className={item} aria-label={`Move ${r.title} ${dir}`} disabled={dir === 'up' ? i === 0 : i === rows.length - 1}>
                              <Icon name="back" className={`h-5 w-5 text-mute ${dir === 'up' ? 'rotate-90' : '-rotate-90'}`} /> Move {dir}
                            </SubmitButton>
                          </form>
                        ))}
                        <ConfirmButton action={removeResource.bind(null, courseId, topicId, r.id)} label="Remove" name={`Remove ${r.title}`} yes="Yes, remove it" question={`Remove “${r.title}” from this topic? Students will no longer see it.`} />
                      </div>
                    </Menu>
                  </div>
                  <details className="border-t border-border">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 t-small !font-semibold !text-primary">Edit</summary>
                    <EditMaterialForm courseId={courseId} topicId={topicId} r={{ id: r.id, kind: r.kind, title: r.title, text: r.text, externalUrl: r.externalUrl ?? '', allowDownload: r.allowDownload }} />
                  </details>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="rounded-2xl bg-muted px-5 py-6 t-body">No study material yet. Add the class slides, a cheat sheet or a link below.</p>
        )}

        {canUpload && (
          <div className="grid gap-3">
            <h3 className="t-card">Add files</h3>
            <ResourceUploader courseId={courseId} topicId={topicId} />
          </div>
        )}
        <div className="grid gap-3 border-t border-border pt-5">
          <h3 className="t-card">Add a reading, link, lab or recording</h3>
          <AddMaterialForm courseId={courseId} topicId={topicId} />
        </div>
        <div className="grid gap-3 border-t border-border pt-5">
          <h3 className="t-card">Move an existing topic in</h3>
          <PullInForm courseId={courseId} topicId={topicId} loose={loose} />
        </div>
      </div>
    </Card>
  )
}
