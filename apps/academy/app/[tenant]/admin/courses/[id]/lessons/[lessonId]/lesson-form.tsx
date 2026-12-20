'use client'

import type { ReactNode } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Card, Check, Field, Msg, PageHeader } from '../../../../_components/ui'
import { updateLesson } from '../../../actions'

export interface LessonFormValues {
  title: string; summary: string | null; type: string; minutes: number | null; isPreview: boolean
  /** The topic's done rule: 'watch_pct' (watched to 90%), 'view' (opened), 'manual' (the learner presses a button), 'auto'. */
  completion: string
  text: string; externalUrl: string; canAddVideo: boolean
  /** The academy's folder on our video server, or null when no video server is set up. */
  videoFolder: string | null
  dripAvailable: boolean; dripDays: number | null
  /** The content has its own upload (video or file) that saves by itself; Save is then only for the settings. */
  uploadsItself: boolean
}

const F = 'topic-form'

/**
 * The topic editor. The form element itself is empty and every field points at it, so that the study material (which
 * has forms of its own) can sit between the fields. `children` is the video or file with its own uploader.
 */
export function LessonForm({ courseId, lessonId, v, head, material, shown, aside, children }: {
  courseId: string; lessonId: string; v: LessonFormValues
  head: { title: string; crumbs: { label: string; href?: string }[]; lead: ReactNode }
  material: ReactNode; shown: ReactNode; aside: ReactNode; children?: ReactNode
}) {
  const [s, onSubmit, pending] = useKeepForm(updateLesson.bind(null, courseId, lessonId))
  const isVideo = v.type === 'video' || v.type === 'live'
  return (
    <>
      <form id={F} onSubmit={onSubmit} />
      <PageHeader title={head.title} crumbs={head.crumbs} lead={head.lead}>
        <button form={F} className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save topic'}</button>
      </PageHeader>
      <div className="stack">
        {s.error && <Msg tone="bad">{s.error}</Msg>}
        {s.saved && <Msg tone="ok">Saved.</Msg>}
        <div className="cols c2">
          <div className="stack">
            {children}

            {v.type === 'article' && (
              <Card title="The reading">
                <Field id="text" label="Write it here" hint="Start a heading with ##. Wrap words in ** to make them bold. Pictures are not supported yet.">
                  <textarea id="text" form={F} name="text" rows={18} defaultValue={v.text} className="in-t area" />
                </Field>
              </Card>
            )}
            {v.type === 'external_link' && (
              <Card title="The link" lead="Students open it in a new tab.">
                <Field id="external_url" label="Web address" hint="Starts with https://"><input id="external_url" form={F} name="external_url" type="url" defaultValue={v.externalUrl} placeholder="https://" className="in-t" /></Field>
              </Card>
            )}

            {isVideo && v.canAddVideo && (
              <div className="pn">
                <details className="disc">
                  <summary>{v.type === 'video' ? 'Use a YouTube, Mux or other video link instead' : `Use Mux${v.videoFolder ? ', the video server' : ''} or a Microsoft Teams link instead`}</summary>
                  <div className="form" style={{ marginTop: 14 }}>
                    {v.type === 'video' ? (
                      <>
                        <div className="f2">
                          <Field id="video_kind" label="Where is it?">
                            <select id="video_kind" form={F} name="video_kind" className="in-t" defaultValue="youtube">
                              <option value="youtube">YouTube link</option><option value="url">Direct video link</option><option value="mux">Mux playback ID</option>
                              {v.videoFolder && <option value="server">File on the video server</option>}
                            </select>
                          </Field>
                          <Field id="video_value" label="Link, ID or file name"><input id="video_value" form={F} name="video_value" className="in-t" autoComplete="off" /></Field>
                        </div>
                        <label className="chk"><input type="checkbox" form={F} name="mux_signed" defaultChecked /> <span>Mux playback uses a signed policy</span></label>
                        <p className="hint">A direct link must be https and end in .mp4, .webm or .m3u8.{v.videoFolder ? ` A server file must already be in the “${v.videoFolder}” folder.` : ''} Press Save topic to use it.</p>
                      </>
                    ) : (
                      <>
                        <Field id="mux_id" label="Mux playback ID" hint="Plays on your website, with notes and progress. Type the length in minutes under Settings. Saving replaces the video." optional>
                          <input id="mux_id" form={F} name="mux_id" className="in-t" autoComplete="off" />
                        </Field>
                        <label className="chk"><input type="checkbox" form={F} name="mux_signed" defaultChecked /> <span>Mux playback uses a signed policy</span></label>
                        {v.videoFolder && (
                          <Field id="server_path" label="File already on the video server" hint={`The file's name in the “${v.videoFolder}” folder.`} optional>
                            <input id="server_path" form={F} name="server_path" className="in-t" autoComplete="off" placeholder="month-1/class-01.mp4" />
                          </Field>
                        )}
                        <Field id="recording_url" label="Microsoft Teams link" hint="Opens in Teams: no notes or progress. Saving a link replaces the video. Check that students can open it." optional>
                          <input key={v.externalUrl} id="recording_url" form={F} name="recording_url" type="url" defaultValue={v.externalUrl} placeholder="https://teams.microsoft.com/…" className="in-t" />
                        </Field>
                      </>
                    )}
                  </div>
                </details>
              </div>
            )}

            {material}

            <div className="pn">
              <Field id="title" label="Topic name"><input id="title" form={F} name="title" defaultValue={v.title} required className="in-t" /></Field>
              {shown}
            </div>
          </div>

          <div className="stack">
            {aside}
            <Card title="Settings">
              <div className="form">
                {v.type !== 'quiz' && (
                  <Field id="completion" label="The topic is done when" hint="Study material is never required.">
                    <select id="completion" form={F} name="completion" defaultValue={v.completion === 'watch_pct' ? 'watch' : v.completion === 'manual' ? 'manual' : v.completion === 'view' ? 'view' : 'default'} className="in-t">
                      <option value="default">The usual: video watched to 90%, otherwise opened</option>
                      {isVideo && <option value="watch">The video is watched to 90%</option>}
                      <option value="view">It is opened</option>
                      <option value="manual">The student presses “Mark complete”</option>
                    </select>
                  </Field>
                )}
                <Field id="summary" label="Short description" hint="Shown under the name." optional><textarea id="summary" form={F} name="summary" rows={3} defaultValue={v.summary ?? ''} className="in-t area" /></Field>
                <Field id="minutes" label="Length in minutes" hint={isVideo ? 'Filled in automatically when you upload a video.' : undefined} optional>
                  <input key={v.minutes ?? ''} id="minutes" form={F} name="minutes" inputMode="numeric" defaultValue={v.minutes ?? ''} className="in-t" />
                </Field>
                {v.dripAvailable && (
                  <Field id="drip_days" label="Opens this many days after joining" hint="Leave empty to open at once." optional>
                    <input id="drip_days" form={F} name="drip_days" inputMode="numeric" defaultValue={v.dripDays ?? ''} className="in-t" />
                  </Field>
                )}
              </div>
              <div style={{ marginTop: 16 }}>
                <Check form={F} name="is_preview" defaultChecked={v.isPreview} title="Free for everyone" hint="Anyone can open this topic from the course page, without joining." />
              </div>
              {v.uploadsItself && <p className="small">The file or video is saved as soon as it is uploaded. Save topic is for the name and these settings.</p>}
            </Card>
          </div>
        </div>
      </div>
    </>
  )
}
