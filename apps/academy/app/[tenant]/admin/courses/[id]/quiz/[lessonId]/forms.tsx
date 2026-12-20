'use client'

import { useState } from 'react'
import { useKeepForm } from '@/lib/use-keep-form'
import { Check, Field, Msg } from '../../../../_components/ui'
import { saveQuestion, updateQuiz } from '../actions'

const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'] as const

export function QuizSettingsForm({ courseId, lessonId, testId, v }: {
  courseId: string; lessonId: string; testId: string
  v: { title: string; instructions: string; passPct: number | null; minutes: number | null; maxAttempts: number | null; shuffleQuestions: boolean; shuffleOptions: boolean }
}) {
  const [s, onSubmit, pending] = useKeepForm(updateQuiz.bind(null, courseId, lessonId, testId))
  return (
    <form onSubmit={onSubmit} className="form">
      <Field id="title" label="Title"><input id="title" name="title" defaultValue={v.title} required className="in-t" /></Field>
      <Field id="instructions" label="Instructions" hint="Shown before the learner starts." optional><textarea id="instructions" name="instructions" rows={3} defaultValue={v.instructions} className="in-t area" /></Field>
      <Field id="pass_pct" label="Pass mark (%)" hint="Blank: finishing it is enough."><input id="pass_pct" name="pass_pct" inputMode="numeric" defaultValue={v.passPct ?? ''} className="in-t" /></Field>
      <Field id="minutes" label="Time limit (minutes)" hint="Blank: no limit."><input id="minutes" name="minutes" inputMode="numeric" defaultValue={v.minutes ?? ''} className="in-t" /></Field>
      <Field id="max_attempts" label="Attempts allowed" hint="Blank: unlimited."><input id="max_attempts" name="max_attempts" inputMode="numeric" defaultValue={v.maxAttempts ?? ''} className="in-t" /></Field>
      <div>
        <Check name="shuffle_questions" defaultChecked={v.shuffleQuestions} title="Shuffle the questions" />
        <Check name="shuffle_options" defaultChecked={v.shuffleOptions} title="Shuffle the options" />
      </div>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">Saved.</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  )
}

export interface QuestionValues { id: string; type: string; text: string; marks: number; explanation: string; options: Record<string, string>; correct: string[] }

export function QuestionForm({ courseId, lessonId, testId, v }: { courseId: string; lessonId: string; testId: string; v: QuestionValues | null }) {
  const [s, onSubmit, pending] = useKeepForm(saveQuestion.bind(null, courseId, lessonId, testId, v?.id ?? null))
  const [type, setType] = useState(v?.type ?? 'mcq_single')
  const multi = type === 'mcq_multi'
  return (
    <form onSubmit={onSubmit} className="form">
      <div className="f2">
        <Field id="type" label="Question type">
          <select id="type" name="type" value={type} onChange={(e) => setType(e.target.value)} className="in-t">
            <option value="mcq_single">One correct answer</option><option value="mcq_multi">Several correct answers</option><option value="true_false">True or false</option>
          </select>
        </Field>
        <Field id="marks" label="Marks"><input id="marks" name="marks" inputMode="decimal" defaultValue={v?.marks ?? 1} className="in-t" /></Field>
      </div>
      <Field id="text" label="Question"><textarea id="text" name="text" rows={3} defaultValue={v?.text ?? ''} required className="in-t area" /></Field>

      {type === 'true_false' ? (
        <fieldset className="acts-row"><legend className="lbl">The statement is</legend>
          <label className="chk"><input type="radio" name="tf" value="true" defaultChecked={v?.correct[0] === 'true'} /> <span>True</span></label>
          <label className="chk"><input type="radio" name="tf" value="false" defaultChecked={v?.correct[0] === 'false'} /> <span>False</span></label>
        </fieldset>
      ) : (
        <fieldset className="stack" style={{ gap: 10 }}>
          <legend className="lbl">Options · tick {multi ? 'every correct one' : 'the correct one'}</legend>
          {LETTERS.map((id, i) => (
            <div key={id} className="opt">
              <input type={multi ? 'checkbox' : 'radio'} name="correct" value={id} defaultChecked={v?.correct.includes(id)} aria-label={`Option ${i + 1} is correct`} />
              <input name={`option_${id}`} defaultValue={v?.options[id] ?? ''} aria-label={`Option ${i + 1}`} placeholder={i < 2 ? 'Required' : 'Optional'} className="in-t sm" autoComplete="off" />
            </div>
          ))}
        </fieldset>
      )}

      <Field id="explanation" label="Explanation" hint="Shown to the learner with the right answer after they submit." optional><textarea id="explanation" name="explanation" rows={2} defaultValue={v?.explanation ?? ''} className="in-t area" /></Field>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">Saved.</Msg>}
      <div><button className="btn btn-line" disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : v ? 'Save question' : 'Add question'}</button></div>
    </form>
  )
}
