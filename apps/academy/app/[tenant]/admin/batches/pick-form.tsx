'use client'

import { useRef } from 'react'
import { useKeepForm, type KeepState } from '@/lib/use-keep-form'
import { buttonOutline, buttonSm } from '@/lib/ui'

export interface Pick { value: string; label: string; note?: string }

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
    <form ref={form} onSubmit={onSubmit} className="grid gap-3">
      <fieldset className="min-w-0">
        <legend className="sr-only">{legend}</legend>
        <ul className="max-h-96 divide-y divide-border overflow-y-auto border-y border-border">
          {items.map((i) => (
            <li key={i.value}>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 py-2.5">
                <input type="checkbox" name="pick" value={i.value} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
                <span className="min-w-0 break-words">
                  <span className="block t-label !text-fg">{i.label}</span>
                  {i.note && <span className="block t-small">{i.note}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {s.error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 t-label !text-danger-ink">{s.error}</p>}
      {s.saved && <p role="status" className="rounded-xl bg-ok-bg px-4 py-3 t-label !text-ok-ink">{s.message}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button className={quiet ? buttonOutline : buttonSm} disabled={pending} aria-busy={pending}>{pending ? 'Saving…' : button}</button>
        <button type="button" onClick={tickAll} className="min-h-11 t-label !text-primary underline underline-offset-4">Tick all</button>
      </div>
    </form>
  )
}
