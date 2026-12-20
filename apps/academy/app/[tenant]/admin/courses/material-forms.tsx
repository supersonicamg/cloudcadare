'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { checkFile, extOf, humanSize, uploadRule, type UploadType } from '@educore/core/media/files'
import { Field, Msg } from '../_components/ui'
import { Ico } from '../_components/icons'
import { addResource, attachTopic, finishResourceUpload, prepareResourceUpload, pullIntoTopic, saveResource, type FormState } from './resource-actions'

function Status({ s, done = 'Saved.' }: { s: FormState; done?: string }) {
  if (s.error) return <Msg tone="bad">{s.error}</Msg>
  if (s.saved) return <Msg tone="ok">{done}</Msg>
  return null
}

// ---------------------------------------------------------------- typed material

const KINDS = [['article', 'A reading'], ['link', 'A web link'], ['lab', 'A lab'], ['recording', 'A class recording (Teams link)']] as const

/** Add a reading, a link, a lab or a Teams recording link under this topic. */
export function AddMaterialForm({ courseId, topicId }: { courseId: string; topicId: string }) {
  const router = useRouter()
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>('article')
  const [s, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const r = await addResource(courseId, topicId, prev, form)
    if (r.saved) router.refresh()
    return r
  }, {})
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => { if (s.saved) formRef.current?.reset() }, [s])
  const wantsText = kind === 'article' || kind === 'lab'
  const wantsUrl = kind !== 'article'
  return (
    <form ref={formRef} action={action} className="form">
      <div className="f2">
        <Field id="m-kind" label="What is it?">
          <select id="m-kind" name="kind" className="in-t sm" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field id="m-title" label="Name"><input id="m-title" name="title" required minLength={2} maxLength={160} className="in-t sm" autoComplete="off" /></Field>
      </div>
      {wantsText && (
        <Field id="m-text" label={kind === 'lab' ? 'Instructions' : 'The reading'} hint="Start a heading with ##. Wrap words in ** to make them bold." optional={kind === 'lab'}>
          <textarea id="m-text" name="text" rows={kind === 'article' ? 8 : 5} className="in-t area" />
        </Field>
      )}
      {wantsUrl && (
        <Field id="m-url" label={kind === 'recording' ? 'Microsoft Teams link' : 'Web address'} hint="Starts with https://" optional={kind === 'lab'}>
          <input id="m-url" name="external_url" type="url" placeholder="https://" className="in-t sm" />
        </Field>
      )}
      <Status s={s} done="Added to the topic." />
      <div><button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Adding…' : 'Add to the topic'}</button></div>
    </form>
  )
}

/** Edit one item: its name, and what it needs (the text, the link, "students may download"). */
export function EditMaterialForm({ courseId, topicId, r }: {
  courseId: string; topicId: string
  r: { id: string; kind: string; title: string; text: string; externalUrl: string; allowDownload: boolean }
}) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveResource.bind(null, courseId, topicId, r.id), {})
  const hasText = r.kind === 'article' || r.kind === 'lab'
  const hasUrl = r.kind === 'link' || r.kind === 'lab' || (r.kind === 'recording' && r.externalUrl !== '')
  return (
    <form action={action} className="form pn-nest">
      <Field id={`t-${r.id}`} label="Name"><input id={`t-${r.id}`} name="title" defaultValue={r.title} required minLength={2} maxLength={160} className="in-t sm" /></Field>
      {hasText && <Field id={`x-${r.id}`} label="Text"><textarea id={`x-${r.id}`} name="text" rows={8} defaultValue={r.text} className="in-t area" /></Field>}
      {hasUrl && <Field id={`u-${r.id}`} label="Web address" optional={r.kind === 'lab'}><input id={`u-${r.id}`} name="external_url" type="url" defaultValue={r.externalUrl} className="in-t sm" /></Field>}
      {r.kind === 'download' && (
        <label className="chk">
          <input type="checkbox" name="allow_download" defaultChecked={r.allowDownload} /> <span>Students may download this file</span>
        </label>
      )}
      <Status s={s} />
      <div><button className="btn sm" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  )
}

// ------------------------------------------------------------------ files

interface Item { key: number; file: File; percent: number; state: 'waiting' | 'sending' | 'done' | 'failed'; error?: string }
const MAX_FILES = 30
const pickType = (name: string): UploadType => (extOf(name) === 'pdf' ? 'pdf' : 'download')

function send(courseId: string, topicId: string, file: File, onProgress: (p: number) => void): Promise<{ error?: string }> {
  return (async () => {
    try {
      const prep = await prepareResourceUpload(courseId, topicId, { name: file.name, size: file.size })
      if ('error' in prep) return { error: prep.error }
      const sent = await new Promise<boolean>((resolve) => {
        const x = new XMLHttpRequest()
        x.open('PUT', prep.target.signedUrl)
        x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.min(99, Math.floor((e.loaded / e.total) * 100))) }
        x.onload = () => resolve(x.status >= 200 && x.status < 300)
        x.onerror = () => resolve(false)
        const body = new FormData()
        body.append('cacheControl', '3600')
        body.append('', file)
        x.send(body)
      })
      if (!sent) return { error: 'The upload did not go through. Check your internet and try again.' }
      const done = await finishResourceUpload(courseId, topicId, prep.target.path, file.name)
      if (done.error) return { error: done.error }
      onProgress(100)
      return {}
    } catch {
      return { error: 'The upload did not go through. Check your internet and try again.' }
    }
  })()
}

/** Drop or choose PDFs, pictures and other files. Each becomes study material of this topic, one after another. */
export function ResourceUploader({ courseId, topicId }: { courseId: string; topicId: string }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const nextKey = useRef(1)
  const draining = useRef(false)
  const queue = useRef<Item[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [problem, setProblem] = useState('')
  const [over, setOver] = useState(false)
  const busy = items.some((i) => i.state === 'waiting' || i.state === 'sending')
  const patch = (key: number, change: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i)))

  useEffect(() => {
    if (!busy) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [busy])

  async function drain() {
    if (draining.current) return
    draining.current = true
    for (let it = queue.current.shift(); it; it = queue.current.shift()) {
      patch(it.key, { state: 'sending' })
      const r = await send(courseId, topicId, it.file, (percent) => patch(it.key, { percent }))
      patch(it.key, r.error ? { state: 'failed', error: r.error } : { state: 'done', percent: 100 })
    }
    draining.current = false
    router.refresh()
  }

  function choose(list: FileList | null) {
    if (!list?.length) return
    const problems: string[] = []
    const fresh: Item[] = []
    for (const file of Array.from(list).slice(0, MAX_FILES)) {
      const check = checkFile(pickType(file.name), file.name, file.size)
      if (!check.ok) { problems.push(`${file.name}: ${check.reason === 'type' ? 'this kind of file is not allowed' : check.reason === 'size' ? 'too large' : 'empty'}.`); continue }
      fresh.push({ key: nextKey.current++, file, percent: 0, state: 'waiting' })
    }
    if (input.current) input.current.value = ''
    setProblem(problems.join(' '))
    if (!fresh.length) return
    queue.current.push(...fresh)
    setItems((all) => [...all.filter((i) => i.state !== 'done'), ...fresh])
    void drain()
  }

  const pdf = uploadRule('pdf')
  return (
    <div className="stack" style={{ gap: 12 }} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files) }}>
      <div className={`drop${over ? ' over' : ''}`}>
        <Ico n="up" />
        <span><b>Drop PDFs, pictures or files here</b> or</span>
        <button type="button" className="btn btn-line sm" onClick={() => input.current?.click()}>Choose files</button>
      </div>
      <p className="small">PDFs up to {Math.round(pdf.maxBytes / 1024 / 1024)} MB. Pictures (PNG, JPG), Word, Excel, PowerPoint, ZIP and text files are fine too. Up to {MAX_FILES} at a time.</p>
      <input ref={input} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Files to upload" onChange={(e) => choose(e.target.files)} />
      {problem && <Msg tone="bad">{problem}</Msg>}
      {items.length > 0 && (
        <ul className="stack" style={{ gap: 10 }} aria-label="Uploads">
          {items.map((i) => (
            <li key={i.key} className="upload">
              <div className="upload-h"><b className="break-all">{i.file.name}</b><span className="small">{humanSize(i.file.size)}</span></div>
              <div role="progressbar" aria-label={`Uploading ${i.file.name}`} aria-valuenow={i.percent} aria-valuemin={0} aria-valuemax={100} className="bar">
                <i style={{ width: `${i.state === 'failed' ? 100 : i.percent}%`, ...(i.state === 'failed' ? { background: 'var(--warn)' } : null) }} />
              </div>
              <p className="small" style={i.state === 'failed' ? { color: 'var(--warn)' } : undefined} role={i.state === 'failed' ? 'alert' : undefined}>
                {i.state === 'waiting' ? 'Waiting' : i.state === 'sending' ? `${i.percent}%` : i.state === 'done' ? 'Added to the topic' : i.error}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ----------------------------------------------------------- loose topics

export interface TopicChoice { id: string; label: string }

/** On a curriculum row of a loose topic: pick the topic it belongs to, then it moves in as study material. */
export function AttachForm({ courseId, lessonId, topics }: { courseId: string; lessonId: string; topics: TopicChoice[] }) {
  const router = useRouter()
  const [s, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const r = await attachTopic(courseId, lessonId, prev, form)
    if (r.saved) router.refresh()
    return r
  }, {})
  if (!topics.length) return null
  return (
    <form action={action} className="add-row">
      <label className="sr-only" htmlFor={`att-${lessonId}`}>Move this into a topic</label>
      <select id={`att-${lessonId}`} name="topic" required defaultValue="" className="in-t sm" style={{ width: 'auto', maxWidth: 260 }}>
        <option value="" disabled>Move into a topic…</option>
        {topics.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Moving…' : 'Move in'}</button>
      {s.error && <p role="alert" className="small" style={{ width: '100%', color: 'var(--warn)' }}>{s.error}</p>}
    </form>
  )
}

/** On the topic's own page: pick a loose topic and pull it in. */
export function PullInForm({ courseId, topicId, loose }: { courseId: string; topicId: string; loose: TopicChoice[] }) {
  const router = useRouter()
  const [s, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const r = await pullIntoTopic(courseId, topicId, prev, form)
    if (r.saved) router.refresh()
    return r
  }, {})
  if (!loose.length) return <p className="small">There are no other topics that look like study material.</p>
  return (
    <form action={action} className="form" style={{ gap: 12 }}>
      <Field id="pull" label="Move another topic in here" hint="Its file, notes and class link come with it. The other topic disappears from the list.">
        <select id="pull" name="lesson" required defaultValue="" className="in-t sm">
          <option value="" disabled>Choose a topic…</option>
          {loose.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </Field>
      <Status s={s} done="Moved in." />
      <div><button className="btn btn-line sm" disabled={pending} aria-busy={pending}>{pending ? 'Moving…' : 'Move it in'}</button></div>
    </form>
  )
}
