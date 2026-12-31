'use client'

import { startTransition, useActionState, useState, useTransition, type FormEvent } from 'react'
import Link from 'next/link'
import { humanSize } from '@educore/core/media/files'
import { useKeepForm } from '@/lib/use-keep-form'
import { Field, Msg } from '../../_components/ui'
import { Ico } from '../../_components/icons'
import { importFolder, linkFolder, peekVideo, setAutoAdd, type Imported } from '../actions'

export function LinkFolderForm({ batchId, current }: { batchId: string; current: string }) {
  const [s, onSubmit, pending] = useKeepForm(linkFolder.bind(null, batchId))
  return (
    <form onSubmit={onSubmit} className="form" style={{ gap: 12 }}>
      <Field id="folder" label="SharePoint folder of this batch" hint="Open the folder in SharePoint and copy the address from the browser. You do this once.">
        <input id="folder" name="folder" type="url" defaultValue={current} className="in-t" placeholder="https://….sharepoint.com/sites/…" autoComplete="off" />
      </Field>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      <div><button className="btn sm" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Look in this folder'}</button></div>
    </form>
  )
}

const AUTO = [
  ['off', 'No, I add them here'],
  ['show', 'Yes, and students see them as soon as they are ready'],
  ['hidden', 'Yes, but keep them hidden until I show them'],
] as const

/** The batch's switch for adding new videos by itself. */
export function AutoAddForm({ batchId, courseId, current }: { batchId: string; courseId: string; current: 'off' | 'show' | 'hidden' }) {
  const [s, onSubmit, pending] = useKeepForm(setAutoAdd.bind(null, batchId, courseId))
  return (
    <form onSubmit={onSubmit} className="form" style={{ gap: 8 }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 6 }}>
        <legend className="small" style={{ padding: 0, marginBottom: 6 }}>Add new videos from this folder by itself?</legend>
        {AUTO.map(([value, label]) => (
          <label key={value} className="chk"><input type="radio" name="auto" value={value} defaultChecked={current === value} /> <span>{label}</span></label>
        ))}
      </fieldset>
      <p className="small">Only videos that arrive from now on, with the study files that come with them. Everything else waits for you here.</p>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  )
}

export interface FolderSession {
  key: string; number: number | null; title: string; isNew: boolean
  video: { itemId: string; size: number } | null
  files: string[]
}

/** Watch a video before it goes to students: some old recordings showed private screens. */
function Play({ batchId, courseId, itemId, title }: { batchId: string; courseId: string; itemId: string; title: string }) {
  const [pending, start] = useTransition()
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  if (url) {
    return (
      <div className="stack" style={{ gap: 6, flexBasis: '100%' }}>
        {/* A recording of a class: there are no captions to offer. */}
        <video src={url} controls autoPlay style={{ width: '100%', borderRadius: 12, background: '#000' }} aria-label={title} />
        <div><button type="button" className="link" onClick={() => setUrl('')}>Close the player</button></div>
      </div>
    )
  }
  return (
    <span className="act">
      <button type="button" className="btn btn-line sm" disabled={pending} aria-label={`Play ${title}`} onClick={() => start(async () => {
        const r = await peekVideo(batchId, courseId, itemId)
        setUrl(r.url ?? '')
        setError(r.error ?? '')
      })}><Ico n="play" />{pending ? 'Opening…' : 'Play'}</button>
      {error && <span role="alert" className="said bad">{error}</span>}
    </span>
  )
}

export function FolderForm({ batchId, courseId, close, sessions, loose, targets, sections, section, students }: {
  batchId: string; courseId: string; close: string
  sessions: FolderSession[]
  loose: { itemId: string; name: string }[]
  /** Sessions already in the batch, for a file that fits none of the rules. */
  targets: { key: string; title: string }[]
  sections: { id: string; title: string }[]
  section: string
  students: number
}) {
  const [state, run, pending] = useActionState<Imported, FormData>(importFolder.bind(null, batchId, courseId), {})
  const [ticked, setTicked] = useState(() => new Set(sessions.map((s) => s.key)))
  const [chosen, setChosen] = useState<Record<string, string>>({})

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
    startTransition(() => run(data))
  }

  if (state.done) {
    const { sessions: n, files } = state.done
    return (
      <div className="stack" style={{ gap: 12 }}>
        <Msg tone="ok">{`Adding ${n} ${n === 1 ? 'session' : 'sessions'} and ${files} ${files === 1 ? 'file' : 'files'}. You can close this; each row shows how far it is.`}</Msg>
        <div><Link className="btn sm" href={close} scroll={false}>Back to the batch</Link></div>
      </div>
    )
  }

  const toggle = (key: string) => setTicked((t) => { const next = new Set(t); if (!next.delete(key)) next.add(key); return next })
  const newOnes = sessions.filter((s) => s.isNew && ticked.has(s.key))
  const fileCount = sessions.filter((s) => ticked.has(s.key)).reduce((n, s) => n + s.files.length, 0) + Object.values(chosen).filter(Boolean).length
  const what = newOnes.length ? `${newOnes.length} ${newOnes.length === 1 ? 'session' : 'sessions'}` : `${fileCount} ${fileCount === 1 ? 'file' : 'files'}`
  const nothing = !newOnes.length && !fileCount

  return (
    <form onSubmit={submit} className="stack" style={{ gap: 0 }}>
      {sessions.length > 0 && (
        <ul className="plain-list">
          {sessions.map((s) => (
            <li key={s.key} style={{ justifyContent: 'flex-start' }}>
              <label className="chk" style={{ flex: '1 1 260px', minWidth: 0 }}>
                <input type="checkbox" name="session" value={s.key} checked={ticked.has(s.key)} onChange={() => toggle(s.key)} />
                <span style={{ minWidth: 0 }}>
                  {s.title}
                  <small>
                    {[s.video ? `Video ${humanSize(s.video.size)}` : 'Already in the batch', s.files.length ? `Files: ${s.files.join(', ')}` : 'No files'].join(' · ')}
                  </small>
                </span>
              </label>
              {s.video && <Play batchId={batchId} courseId={courseId} itemId={s.video.itemId} title={s.title} />}
            </li>
          ))}
        </ul>
      )}
      {loose.length > 0 && (
        <div className="sect">
          <h3>Not sure where these go. Left out unless you choose.</h3>
          <ul className="plain-list">
            {loose.map((f) => (
              <li key={f.itemId}>
                <span style={{ flex: '1 1 200px', minWidth: 0, overflowWrap: 'anywhere' }}>{f.name}</span>
                <select name={`loose:${f.itemId}`} className="sel" aria-label={`Where ${f.name} goes`} value={chosen[f.itemId] ?? ''} style={{ maxWidth: '100%' }}
                  onChange={(e) => setChosen((c) => ({ ...c, [f.itemId]: e.target.value }))}>
                  <option value="">Do not add</option>
                  <option value="batch">Batch files (for the whole batch)</option>
                  {sessions.filter((s) => s.isNew && ticked.has(s.key)).map((s) => <option key={s.key} value={s.key}>{s.title}</option>)}
                  {targets.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </div>
      )}
      {sections.length > 1 ? (
        <div className="sect">
          <label className="act"><span className="small">New sessions go under</span>
            <select name="section" className="sel" defaultValue={section}>{sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select>
          </label>
        </div>
      ) : <input type="hidden" name="section" value={section} />}
      {state.error && <Msg tone="bad">{state.error}</Msg>}
      <div className="sticky-acts">
        <button className="btn" name="show" value="1" disabled={pending || nothing} aria-busy={pending}>
          {pending ? 'Adding…' : `Add ${what} and show to ${students} ${students === 1 ? 'student' : 'students'}`}
        </button>
        <button className="btn btn-line sm" name="show" value="0" disabled={pending || nothing}>Add but keep hidden</button>
        <p className="small" style={{ flexBasis: '100%' }}>Videos appear to students by themselves once ready. Files added to a session already shown appear straight away.</p>
      </div>
    </form>
  )
}
