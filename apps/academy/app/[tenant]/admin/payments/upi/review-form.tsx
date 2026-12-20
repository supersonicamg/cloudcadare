'use client'

import { useActionState, useEffect, useState } from 'react'
import { Field, Msg } from '../../_components/ui'
import { approveProof, rejectProof, type ReviewState } from './actions'

const REASONS = [
  ['amount_mismatch', 'Amount does not match'],
  ['not_received', 'Payment not received'],
  ['screenshot_unclear', 'Screenshot unclear'],
  ['wrong_account', 'Paid to a different account'],
  ['duplicate', 'Duplicate'],
] as const

/** The decision. Approve stays disabled until the "I can see the payment" tick is set; that tick is also checked by the database. */
export function ReviewForm(p: {
  proofId: string
  source: 'whatsapp' | 'upload'
  amount: string
  pending: boolean
  canVerify: boolean
  message: string
  chatHref: string | null
  /** The running batches of this course, and the one a new payment joins. Empty when batches are not used. */
  batches: { id: string; name: string }[]
  joins: string
}) {
  const [approve, approveAction, approving] = useActionState<ReviewState, FormData>(approveProof.bind(null, p.proofId), {})
  const [reject, rejectAction, rejecting] = useActionState<ReviewState, FormData>(rejectProof.bind(null, p.proofId), {})
  const [money, setMoney] = useState(false)
  const [seen, setSeen] = useState(false)
  const [copied, setCopied] = useState(false)
  const ready = money && (p.source === 'upload' || seen)

  // Name the open payment in the address. The list reloads after a decision, and without this the panel moves on to the
  // next payment before the result and the message for the student can be seen.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (!p.pending || url.searchParams.get('p') === p.proofId) return
    url.searchParams.set('p', p.proofId)
    window.history.replaceState(null, '', url)
  }, [p.pending, p.proofId])
  const result = approve.message ? approve : reject.message ? reject : null
  const error = approve.error ?? reject.error

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(p.message)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard blocked: the text is shown below so it can be selected */ }
  }

  return (
    <div className="form" style={{ gap: 14 }}>
      {p.pending && p.canVerify && (
        <>
          <form action={approveAction} className="form" style={{ gap: 10 }}>
            <label className="chk">
              <input type="checkbox" name="money_seen" checked={money} onChange={(e) => setMoney(e.target.checked)} />
              <span>I can see this payment of {p.amount} in my bank or UPI app</span>
            </label>
            {p.source === 'whatsapp' && (
              <label className="chk">
                <input type="checkbox" name="whatsapp_seen" checked={seen} onChange={(e) => setSeen(e.target.checked)} />
                <span>I saw the screenshot they sent on WhatsApp</span>
              </label>
            )}
            {p.batches.length > 0 && (
              <Field id="join-batch" label="They join">
                <select id="join-batch" name="batch_id" defaultValue={p.joins} className="in-t sm">
                  {p.batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </Field>
            )}
            <button disabled={!ready || approving} aria-busy={approving} className="btn">{approving ? 'Approving…' : 'Approve payment'}</button>
          </form>
          <details className="disc">
            <summary>Send back</summary>
            <form action={rejectAction} className="form pn-nest" style={{ gap: 12 }}>
              <Field id="rj-reason" label="Reason">
                <select id="rj-reason" name="reason" required defaultValue="" className="in-t sm">
                  <option value="" disabled>Choose a reason</option>
                  {REASONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              </Field>
              <Field id="rj-note" label="Note to the student" optional>
                <textarea id="rj-note" name="note" rows={3} maxLength={500} placeholder="Your screenshot shows ₹40,000. ₹9,999 is still due." className="in-t area" />
              </Field>
              <button disabled={rejecting} aria-busy={rejecting} className="btn btn-line sm">{rejecting ? 'Sending…' : 'Send it back'}</button>
            </form>
          </details>
        </>
      )}

      {error && <Msg tone="bad">{error}</Msg>}
      {result && <Msg tone="ok">{result.message}</Msg>}

      <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--rule)', paddingTop: 14 }}>
        <p className="lbl" style={{ margin: 0 }}>Message for the student</p>
        <p className="small note-line break-words" style={{ whiteSpace: 'pre-line', display: 'block' }}>{p.message}</p>
        <div className="acts-row">
          <button type="button" onClick={copy} className="btn btn-line sm">{copied ? 'Copied' : 'Copy WhatsApp message'}</button>
          {p.chatHref && <a href={p.chatHref} target="_blank" rel="noopener noreferrer" className="btn btn-line sm">Open chat</a>}
        </div>
        <p className="small" aria-live="polite">{copied ? 'Copied to the clipboard.' : 'Email goes out by itself. WhatsApp is sent by hand.'}</p>
      </div>
    </div>
  )
}
