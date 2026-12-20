'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { checkFile, humanSize, uploadRule, type UploadType } from '@educore/core/media/files'
import { Ico } from './icons'
import { FILE_PROBLEMS, sendFile } from './send-file'

const WORDS: Record<UploadType, { noun: string; drop: string; choose: string; accepts: string }> = {
  pdf: { noun: 'PDF', drop: 'Drop your PDF here', choose: 'Choose a PDF', accepts: 'PDF' },
  download: { noun: 'file', drop: 'Drop your file here', choose: 'Choose a file', accepts: 'PDF, Word, Excel, PowerPoint, images, ZIP, text' },
  recording: { noun: 'video', drop: 'Drop the recording here', choose: 'Choose a video', accepts: 'MP4 or WebM' },
}

type Attempt = { file: File; percent: number; state: 'sending' | 'failed'; error?: string }

/**
 * The file of one lesson. Choosing or dropping a file sends it at once (no second "Upload" press), with a progress bar;
 * a file that is already there shows as a card with Replace and Open.
 */
export function FileDrop({ courseId, lessonId, type, current }: {
  courseId: string; lessonId: string; type: UploadType; current: { name: string; size: number | null } | null
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const abort = useRef<AbortController | null>(null)
  const [at, setAt] = useState<Attempt | null>(null)
  const [over, setOver] = useState(false)
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState(false)
  const rule = uploadRule(type)
  const w = WORDS[type]
  const sending = at?.state === 'sending'

  // Leaving the page would stop the upload, so the browser asks first.
  useEffect(() => {
    if (!sending) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [sending])
  useEffect(() => () => abort.current?.abort(), [])

  async function start(file: File) {
    const controller = new AbortController()
    abort.current = controller
    setDone(false)
    setAt({ file, percent: 0, state: 'sending' })
    const result = await sendFile(courseId, lessonId, type, file, (percent) => setAt((a) => (a ? { ...a, percent } : a)), controller.signal)
    if (result.cancelled) { setAt(null); return }
    if (result.error) { setAt({ file, percent: 0, state: 'failed', error: result.error }); return }
    setAt(null)
    setDone(true)
    router.refresh()
  }

  function choose(list: FileList | null) {
    const file = list?.[0]
    if (input.current) input.current.value = ''
    if (!file || sending) return
    const check = checkFile(type, file.name, file.size)
    if (!check.ok) {
      setProblem(check.reason === 'type' ? FILE_PROBLEMS.type(type, file.name) : check.reason === 'size' ? FILE_PROBLEMS.size(file.name, Math.round(rule.maxBytes / 1024 / 1024)) : FILE_PROBLEMS.empty(file.name))
      return
    }
    setProblem('')
    void start(file)
  }

  const picker = (
    <input ref={input} type="file" accept={rule.exts.map((e) => `.${e}`).join(',')} className="sr-only" tabIndex={-1}
      aria-label={`${w.noun} to upload`} onChange={(e) => choose(e.target.files)} />
  )
  const limits = `${w.accepts}, up to ${Math.round(rule.maxBytes / 1024 / 1024)} MB.`

  return (
    <div className="stack" style={{ gap: 12 }}
      onDragOver={(e) => { e.preventDefault(); if (!sending) setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files) }}>
      {at ? (
        <div className="upload">
          <div className="upload-h">
            <b className="break-all">{at.file.name}</b>
            <span className="small tnum">{at.state === 'failed' ? 'Stopped' : at.percent >= 99 ? 'Almost done…' : `${at.percent}% of ${humanSize(at.file.size)}`}</span>
          </div>
          <div role="progressbar" aria-label={`Uploading ${at.file.name}`} aria-valuenow={at.percent} aria-valuemin={0} aria-valuemax={100} className="bar">
            <i style={{ width: `${at.state === 'failed' ? 100 : at.percent}%`, ...(at.state === 'failed' ? { background: 'var(--warn)' } : null) }} />
          </div>
          {at.error && <p role="alert" className="msg bad">{at.error}</p>}
          <div className="acts-row">
            {at.state === 'failed' && <button type="button" className="btn btn-line sm" onClick={() => void start(at.file)}>Try again</button>}
            <button type="button" className="link" onClick={() => { abort.current?.abort(); setAt(null) }}>{at.state === 'failed' ? 'Cancel' : 'Stop the upload'}</button>
          </div>
        </div>
      ) : current ? (
        <ul className="mat">
          <li>
            <span className="ti"><Ico n={type === 'recording' ? 'video' : 'pdf'} /></span>
            <span><b className="break-all" data-testid="current-file">{current.name}</b><span>{current.size ? `${humanSize(current.size)} · ` : ''}Students can open it now.</span></span>
            <span className="acts-row">
              {type !== 'recording' && <a href={`/api/lesson-file/${lessonId}`} target="_blank" rel="noopener noreferrer" className="link">Open</a>}
              <button type="button" className="btn btn-line sm" onClick={() => input.current?.click()}>Replace</button>
            </span>
          </li>
        </ul>
      ) : (
        <div className={`drop${over ? ' over' : ''}`}>
          <Ico n="up" />
          <span><b>{w.drop}</b> or</span>
          <button type="button" className="btn btn-line sm" onClick={() => input.current?.click()}>{w.choose}</button>
        </div>
      )}
      {picker}
      {problem && <p role="alert" className="msg bad">{problem}</p>}
      {done && !at && <p role="status" className="msg ok">Uploaded. Students can open it now.</p>}
      {!at && <p className="small">{current ? 'To replace it, drop another file here or press Replace. ' : ''}{limits}</p>}
    </div>
  )
}
