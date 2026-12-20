import Link from 'next/link'
import { isEnabled } from '@educore/features'
import { can, type Access } from '@/lib/dal'
import { weakTopic } from '@/lib/admin-students'
import { AddPanel, type Pane } from '../../_components/add-panel'
import { ConfirmButton } from '../../_components/confirm'
import { Fold } from '../../_components/fold'
import { Menu } from '../../_components/menu'
import { deleteLesson, deleteSection, moveLesson, moveSection } from '../actions'
import { AttachForm, type TopicChoice } from '../material-forms'
import { clearNeedsLook } from '../resource-actions'
import { setTopicShown } from '../recordings-actions'
import { AddLessonForm, AddSectionForm, RenameSectionForm } from '../forms'
import { Card, Chip, Empty } from '../../_components/ui'
import { Ico, type AdminIcon } from '../../_components/icons'
import { SubmitButton } from '@educore/ui/submit-button'

export interface SectionRow { id: string; label: string | null; title: string; position: number; is_published: boolean }
export interface LessonRow {
  id: string; section_id: string; title: string; type: string; duration_seconds: number | null; is_preview: boolean
  media_asset_id: string | null; external_url: string | null; written: string | null
  is_published: boolean; needs_look: boolean
  /** Mux is still preparing this topic's video. */
  preparing?: boolean
  /** The batch that sees this class recording; null when the course has no batches. */
  batch?: string | null
  /** "2 PDFs · 1 reading": the study material under the topic. */
  contents: string
}

/** Loose topics: a PDF, picture, reading, link, lab or file that is a topic of its own. Usually study material that belongs under a video. */
export const isLoose = (type: string) => !['video', 'live', 'audio', 'quiz', 'test', 'assignment'].includes(type)

const TYPE: Record<string, { name: string; icon: AdminIcon; none: string }> = {
  video: { name: 'Video', icon: 'video', none: 'No video yet' }, live: { name: 'Class recording', icon: 'video', none: 'No video yet' },
  image: { name: 'Picture', icon: 'img', none: 'No picture yet' }, lab: { name: 'Lab', icon: 'note', none: 'Nothing written yet' },
  article: { name: 'Reading page', icon: 'book', none: 'Nothing written yet' }, pdf: { name: 'PDF', icon: 'pdf', none: 'No PDF yet' },
  download: { name: 'File to download', icon: 'dl', none: 'No file yet' }, external_link: { name: 'Web link', icon: 'link', none: 'No link yet' },
  quiz: { name: 'Quiz', icon: 'check', none: '' },
}

/** A lesson whose content is not in yet: students would see an empty lesson. */
export function lacksContent(l: LessonRow): boolean {
  switch (l.type) {
    case 'video': case 'live': return !l.media_asset_id && !l.external_url
    case 'pdf': case 'download': return !l.media_asset_id
    case 'article': return !l.written
    case 'external_link': return !l.external_url
    default: return false
  }
}

export function minutesText(seconds: number): string {
  const m = Math.round(seconds / 60)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
}

function Act({ action, label, name, icon, turn, disabled }: { action: (f: FormData) => Promise<void>; label: string; name: string; icon: AdminIcon; turn?: number; disabled?: boolean }) {
  return (
    <form action={action}>
      <SubmitButton className="item" aria-label={name} disabled={disabled}><Ico n={icon} style={turn ? { transform: `rotate(${turn}deg)` } : undefined} /> {label}</SubmitButton>
    </form>
  )
}

/** How many of the students who can see a topic have finished it. */
export interface TopicStat { of: number; opened: number; finished: number }

interface Props {
  courseId: string; a: Access; sections: SectionRow[]; lessons: LessonRow[]; manage: boolean; mode: 'empty' | 'look' | null; base: string
  stats: Map<string, TopicStat> | null
}

/** The number learners see ("2.5"): the month's place among published months, the topic's place among the month's published topics. */
function numbering(sections: SectionRow[], lessons: LessonRow[]) {
  const no = new Map<string, string>()
  let m = 0
  for (const s of sections) {
    if (!s.is_published) continue
    m++
    let t = 0
    for (const l of lessons) if (l.section_id === s.id && l.is_published) no.set(l.id, `${m}.${++t}`)
  }
  return no
}

const SHOWN = 5

export function Outline({ courseId, a, sections, lessons, manage, mode, base, stats }: Props) {
  const quizzes = isEnabled(a.bundle.features, 'assess.quizzes') && can(a, 'test.manage')
  const nos = numbering(sections, lessons)
  const look = lessons.filter((l) => l.needs_look)
  const shown = mode === 'empty' ? lessons.filter(lacksContent) : mode === 'look' ? look : lessons
  // Where a loose topic can be moved: every video topic or class recording.
  const parents: TopicChoice[] = lessons.filter((l) => l.type === 'video' || l.type === 'live').map((l) => ({ id: l.id, label: `${nos.get(l.id) ? `${nos.get(l.id)} ` : ''}${l.title}` }))
  const row = (l: LessonRow, more: Partial<RowProps>) => (
    <Row key={l.id} courseId={courseId} l={l} no={nos.get(l.id) ?? null} stat={stats?.get(l.id) ?? null} manage={manage} first={false} last={false} showMenu={false} parents={[]} {...more} />
  )

  if (mode) {
    return (
      <div className="stack">
        <div className="msg info">
          {mode === 'look'
            ? (shown.length ? `Showing the ${shown.length} ${shown.length === 1 ? 'topic' : 'topics'} that need a look.` : 'Nothing needs a look.')
            : (shown.length ? `Showing the ${shown.length} ${shown.length === 1 ? 'topic' : 'topics'} that still need content.` : 'Every topic has its content.')}{' '}
          <Link href={base} className="link">Show all topics</Link>
        </div>
        {sections.filter((s) => shown.some((l) => l.section_id === s.id)).map((s) => (
          <Card key={s.id} title={s.title}>
            <ul>{shown.filter((l) => l.section_id === s.id).map((l) => row(l, { parents: mode === 'look' ? parents : [] }))}</ul>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="stack">
      {!sections.length && <div className="pn"><Empty icon="cal" title="Start by adding a month">A month holds topics. A topic is one video with its study material. Add the first month below, then upload its videos.</Empty></div>}
      {look.length > 0 && (
        <div className="note-line warn-line" role="status">
          <Ico n="alert" />
          <span>
            {look.length === 1 ? '1 topic needs a look.' : `${look.length} topics need a look.`} Some are files that probably belong under a video.{' '}
            <Link href={`${base}?show=look`} className="link">Show them</Link>
          </span>
        </div>
      )}
      {sections.map((s, si) => {
        const rows = lessons.filter((l) => l.section_id === s.id)
        const need = rows.filter(lacksContent).length
        const seconds = rows.reduce((n, l) => n + (l.duration_seconds ?? 0), 0)
        const panes: Pane[] = [
          { key: 'other', label: 'Add a topic by hand', icon: 'plus', content: <AddLessonForm courseId={courseId} sectionId={s.id} quizzes={quizzes} /> },
        ]
        const keep = (l: LessonRow) => lacksContent(l) || l.needs_look || !l.is_published
        const fold = rows.length > 8
        const name = s.label && s.label !== s.title ? `${s.label} · ${s.title}` : s.title
        return (
          <section key={s.id} id={`month-${s.id}`} aria-labelledby={`month-title-${s.id}`} className="pn" style={{ scrollMarginTop: 96 }}>
            <div className="mhead">
              <h2 id={`month-title-${s.id}`} className="h3">{name}</h2>
              <span className="month-meta">
                <span className="small">
                  {!s.is_published && <><Ico n="lock" /> Hidden from students · </>}
                  {rows.length === 1 ? '1 topic' : `${rows.length} topics`}{seconds ? ` · ${minutesText(seconds)}` : ''}
                  {need > 0 && ` · ${need} still need content`}
                </span>
                {manage && (
                  <Menu label={`Options for ${s.title}`} wide>
                    <div style={{ padding: 8 }}><RenameSectionForm courseId={courseId} sectionId={s.id} label={s.label ?? ''} title={s.title} stacked /></div>
                    <hr />
                    <Act action={moveSection.bind(null, courseId, s.id, 'up')} label="Move up" name={`Move ${s.title} up`} icon="down" turn={180} disabled={si === 0} />
                    <Act action={moveSection.bind(null, courseId, s.id, 'down')} label="Move down" name={`Move ${s.title} down`} icon="down" disabled={si === sections.length - 1} />
                    <div style={{ padding: '0 10px' }}>
                      <ConfirmButton action={deleteSection.bind(null, s.id)} label="Delete this month" name={`Delete ${s.title}`} yes="Yes, delete it and its topics"
                        question={`Delete “${s.title}” and its ${rows.length} ${rows.length === 1 ? 'topic' : 'topics'}?`} />
                    </div>
                  </Menu>
                )}
              </span>
            </div>

            {rows.length ? (
              <Fold hidden={fold ? rows.slice(SHOWN).filter((l) => !keep(l)).length : 0} more={`Show all ${rows.length} topics`} className={fold ? undefined : 'all'}>
                {rows.map((l, li) => row(l, { keep: keep(l), first: li === 0, last: li === rows.length - 1, showMenu: manage, parents: manage ? parents : [] }))}
              </Fold>
            ) : (
              <p className="tl-empty" style={{ padding: '8px 0' }}>No topics yet.{manage && ' Upload videos, or add a topic by hand.'}</p>
            )}

            {manage && <div style={{ paddingTop: 14 }}><AddPanel id={`add-${s.id}`} empty={!rows.length} panes={panes} /></div>}
          </section>
        )
      })}

      {manage && (
        <div className="pn">
          <AddSectionForm courseId={courseId} />
        </div>
      )}
    </div>
  )
}

interface RowProps {
  courseId: string; l: LessonRow; no: string | null; stat: TopicStat | null; manage: boolean
  first: boolean; last: boolean; showMenu: boolean; parents: TopicChoice[]; keep?: boolean
}

function Row({ courseId, l, no, stat, manage, first, last, showMenu, parents, keep }: RowProps) {
  const t = TYPE[l.type] ?? { name: l.type, icon: 'note' as AdminIcon, none: 'Empty' }
  const empty = lacksContent(l)
  const href = l.type === 'quiz' ? `/admin/courses/${courseId}/quiz/${l.id}` : `/admin/courses/${courseId}/lessons/${l.id}`
  const loose = isLoose(l.type)
  const options = parents.filter((p) => p.id !== l.id)
  const counted = !empty && !l.preparing && l.is_published && l.type !== 'quiz' && stat && stat.of > 0 ? stat : null
  const weak = counted ? weakTopic(counted) : false
  return (
    <li className={`trow${keep ? ' keep' : ''}`}>
      <span className="k" aria-label={no ? `Topic ${no}` : 'Not shown to students yet'}>{no ?? <Ico n={t.icon} />}</span>
      <span>
        {manage ? <Link href={href} className="cover"><b>{l.title}</b></Link> : <b>{l.title}</b>}
        <span className="m">
          <span><Ico n={t.icon} />{l.type === 'quiz' || !l.duration_seconds ? t.name : minutesText(l.duration_seconds)}</span>
          {l.contents && <span><Ico n="pdf" />{l.contents}</span>}
          {l.is_preview && <span>Free preview</span>}
          {l.batch && <span>{l.batch}</span>}
          {!l.is_published && <span>Hidden from students</span>}
        </span>
      </span>
      <span className="pg">
        {counted ? (
          <>
            <span><b style={weak ? { color: 'var(--warn)' } : undefined}>{counted.finished}</b> of {counted.of} finished</span>
            <div className="bar"><i style={{ width: `${Math.round((counted.finished / counted.of) * 100)}%`, ...(weak ? { background: 'var(--warn)' } : null) }} /></div>
          </>
        ) : empty ? <span>Students have nothing to open yet</span> : null}
      </span>
      <span className="end">
        {l.needs_look && <Chip tone="warn">Needs a look</Chip>}
        {l.preparing ? (
          <Chip tone="quiet">Video being prepared</Chip>
        ) : manage && !l.is_published && !empty ? (
          <form action={setTopicShown.bind(null, courseId, l.id, true)}>
            <SubmitButton className="btn sm" aria-label={`Show ${l.title} to students`} busyLabel="Showing…">Show</SubmitButton>
          </form>
        ) : empty ? (
          <Chip tone="warn">{t.none}</Chip>
        ) : weak && !l.needs_look ? <Chip tone="warn">Low finish</Chip> : null}
        {showMenu && (
          <Menu label={`Options for ${l.title}`}>
            <Link href={href}><Ico n="note" /> Edit this topic</Link>
            <Act action={moveLesson.bind(null, courseId, l.id, 'up')} label="Move up" name={`Move ${l.title} up`} icon="down" turn={180} disabled={first} />
            <Act action={moveLesson.bind(null, courseId, l.id, 'down')} label="Move down" name={`Move ${l.title} down`} icon="down" disabled={last} />
            {l.is_published && <Act action={setTopicShown.bind(null, courseId, l.id, false)} label="Hide from students" name={`Hide ${l.title} from students`} icon="lock" />}
            {l.needs_look && <Act action={clearNeedsLook.bind(null, courseId, l.id)} label="Looks good" name={`Mark ${l.title} as checked`} icon="check" />}
            <div style={{ padding: '0 10px' }}>
              <ConfirmButton action={deleteLesson.bind(null, l.id)} label="Delete this topic" name={`Delete ${l.title}`} yes="Yes, delete the topic" question={`Delete “${l.title}”? Students will no longer see it.`} />
            </div>
          </Menu>
        )}
      </span>
      {manage && loose && l.needs_look && options.length > 0 && (
        <div className="full"><AttachForm courseId={courseId} lessonId={l.id} topics={options} /></div>
      )}
    </li>
  )
}
