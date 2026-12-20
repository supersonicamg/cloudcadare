'use client'

import { useRef, type ReactNode } from 'react'
import { useKeepForm, type KeepState } from '@/lib/use-keep-form'
import { Msg } from '../_components/ui'

/** `after` is a control of the row itself, outside the tick box. */
export interface Pick { value: string; label: string; note?: string; after?: ReactNode }

/** A list to tick, then one button. */
export function PickForm({ action, items, button, quiet, legend }: {
  action: (state: KeepState, form: FormData) => Promise<KeepState>
  items: Pick[]
  button: string
  /** A secondary action gets an outlined button. */
  quiet?: boolean
  legend: string
}) {
  const [s, onSubmit, pending] = useKeepForm(action)
  const form = useRef<HTMLFormElement>(null)
  const tickAll = () => {
    const boxes = [...(form.current?.querySelectorAll<HTMLInputElement>('input[name=pick]') ?? [])]
    const on = boxes.some((b) => !b.checked)
    for (const b of boxes) b.checked = on
  }
  return (
    <form ref={form} onSubmit={onSubmit} className="stack" style={{ gap: 12 }}>
      <fieldset style={{ minWidth: 0 }}>
        <legend className="sr-only">{legend}</legend>
        <ul className="pick">
          {items.map((i) => (
            <li key={i.value}>
              <label>
                <input type="checkbox" name="pick" value={i.value} />
                <span className="break-words" style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', fontWeight: 600, color: 'var(--ink)' }}>{i.label}</b>
                  {i.note && <span className="small" style={{ display: 'block' }}>{i.note}</span>}
                </span>
              </label>
              {i.after}
            </li>
          ))}
        </ul>
      </fieldset>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.saved && <Msg tone="ok">{s.message}</Msg>}
      <div className="acts-row">
        <button className={quiet ? 'btn btn-line sm' : 'btn sm'} disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : button}</button>
        <button type="button" onClick={tickAll} className="link">Tick all</button>
      </div>
    </form>
  )
}
