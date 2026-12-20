import { ConfirmButton } from '../../../../_components/confirm'
import { Menu } from '../../../../_components/menu'
import { Ico, type AdminIcon } from '../../../../_components/icons'
import { Card } from '../../../../_components/ui'
import { SubmitButton } from '@educore/ui/submit-button'
import { moveResource, removeResource } from '../../../resource-actions'
import { AddMaterialForm, EditMaterialForm, PullInForm, ResourceUploader, type TopicChoice } from '../../../material-forms'

export interface MaterialRow {
  id: string; kind: string; title: string; hasFile: boolean; externalUrl: string | null; text: string; allowDownload: boolean
}

const KIND: Record<string, { name: string; icon: AdminIcon }> = {
  pdf: { name: 'PDF', icon: 'pdf' }, image: { name: 'Picture', icon: 'img' }, article: { name: 'Reading', icon: 'book' }, link: { name: 'Web link', icon: 'link' },
  lab: { name: 'Lab', icon: 'note' }, recording: { name: 'Class recording', icon: 'video' }, download: { name: 'File', icon: 'dl' },
}

/**
 * "Study material" on the topic screen: what sits next to the topic's video. Learners see it under "In this topic", in
 * this order. Nothing here is required to finish the topic. Files are added by drop; readings, links, labs and Teams
 * recordings are typed in; a loose topic that is really study material can be moved in.
 */
export function StudyMaterial({ courseId, topicId, rows, canUpload, loose }: { courseId: string; topicId: string; rows: MaterialRow[]; canUpload: boolean; loose: TopicChoice[] }) {
  return (
    <Card title="Study material" lead="Students see these under the video. None of it is required to finish the topic."
      aside={<span className="small">{rows.length === 1 ? '1 item' : `${rows.length} items`}</span>}>
      <div className="stack" style={{ gap: 14 }}>
        {rows.length > 0 ? (
          <ol className="mat" aria-label="Study material in this topic">
            {rows.map((r, i) => {
              const k = KIND[r.kind] ?? { name: r.kind, icon: 'note' as AdminIcon }
              const empty = (['pdf', 'image', 'download'].includes(r.kind) && !r.hasFile) || (r.kind === 'link' && !r.externalUrl)
              return (
                <li key={r.id}>
                  <span className="ti"><Ico n={k.icon} /></span>
                  <span>
                    <b>{r.title}</b>
                    <span>{k.name}{r.kind === 'download' ? (r.allowDownload ? ' · students may download' : ' · not offered for download') : ''}{empty ? ' · nothing in it yet' : ''}</span>
                  </span>
                  <Menu label={`Options for ${r.title}`}>
                    {(['up', 'down'] as const).map((dir) => (
                      <form key={dir} action={moveResource.bind(null, courseId, topicId, r.id, dir)}>
                        <SubmitButton className="item" aria-label={`Move ${r.title} ${dir}`} disabled={dir === 'up' ? i === 0 : i === rows.length - 1}>
                          <Ico n="down" style={dir === 'up' ? { transform: 'rotate(180deg)' } : undefined} /> Move {dir}
                        </SubmitButton>
                      </form>
                    ))}
                    <div style={{ padding: '0 10px' }}>
                      <ConfirmButton action={removeResource.bind(null, courseId, topicId, r.id)} label="Remove" name={`Remove ${r.title}`} yes="Yes, remove it" question={`Remove “${r.title}” from this topic? Students will no longer see it.`} />
                    </div>
                  </Menu>
                  <details className="disc edit">
                    <summary><Ico n="down" />Edit</summary>
                    <EditMaterialForm courseId={courseId} topicId={topicId} r={{ id: r.id, kind: r.kind, title: r.title, text: r.text, externalUrl: r.externalUrl ?? '', allowDownload: r.allowDownload }} />
                  </details>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="tl-empty">No study material yet. Add the class slides, a cheat sheet or a link.</p>
        )}

        {canUpload && <ResourceUploader courseId={courseId} topicId={topicId} />}
        <details className="disc">
          <summary><Ico n="down" />Add a reading, link, lab or recording</summary>
          <div style={{ marginTop: 12 }}><AddMaterialForm courseId={courseId} topicId={topicId} /></div>
        </details>
        <details className="disc">
          <summary><Ico n="down" />Move an existing topic in</summary>
          <div style={{ marginTop: 12 }}><PullInForm courseId={courseId} topicId={topicId} loose={loose} /></div>
        </details>
      </div>
    </Card>
  )
}
