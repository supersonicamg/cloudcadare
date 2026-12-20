'use client'

import { useActionState, useState } from 'react'
import { useKeepForm, type KeepState } from '@/lib/use-keep-form'
import { Field, Msg } from '../_components/ui'
import { addToTeam, changeRole, removeFromTeam } from './actions'
import { ROLES } from './roles'

const Options = ({ owner }: { owner: boolean }) => <>{ROLES.filter((r) => owner || r.key !== 'owner').map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</>

export function AddMemberForm({ isOwner }: { isOwner: boolean }) {
  const [s, onSubmit, pending] = useKeepForm(addToTeam)
  return (
    <form onSubmit={onSubmit} className="form">
      <Field id="email" label="Their email" hint="They need an account on your website already."><input id="email" name="email" type="email" required autoComplete="off" className="in-t" /></Field>
      <Field id="role" label="Role"><select id="role" name="role" defaultValue="manager" className="in-t"><Options owner={isOwner} /></select></Field>
      {s.error && <Msg tone="bad">{s.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
      <div><button className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Adding…' : 'Add to the team'}</button></div>
    </form>
  )
}

export function MemberControls({ memberId, name, role, isOwner }: { memberId: string; name: string; role: string; isOwner: boolean }) {
  const [s, onSubmit, pending] = useKeepForm(changeRole.bind(null, memberId))
  const [gone, remove, removing] = useActionState<KeepState, FormData>(removeFromTeam.bind(null, memberId), {})
  const [asking, setAsking] = useState(false)
  const known = ROLES.some((r) => r.key === role)
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="acts-row">
        <form onSubmit={onSubmit} className="add-row">
          <label className="sr-only" htmlFor={`r-${memberId}`}>Role of {name}</label>
          <select id={`r-${memberId}`} name="role" defaultValue={known ? role : ''} required className="in-t sm">
            {!known && <option value="">Choose a role</option>}
            <Options owner={isOwner} />
          </select>
          <button className="btn btn-line sm" disabled={pending} aria-label={`Save the role of ${name}`}>{pending ? 'Saving…' : 'Save'}</button>
        </form>
        {asking ? (
          <form action={remove} className="confirm">
            <span>Remove {name} from the team? They stay as a student.</span>
            <button className="btn sm warn" disabled={removing}>{removing ? 'Removing…' : 'Yes, remove'}</button>
            <button type="button" autoFocus className="link" onClick={() => setAsking(false)}>No, keep them</button>
          </form>
        ) : <button type="button" className="danger" aria-label={`Remove ${name} from the team`} onClick={() => setAsking(true)}>Remove</button>}
      </div>
      {(s.error || gone.error) && <Msg tone="bad">{s.error || gone.error}</Msg>}
      {s.message && <Msg tone="ok">{s.message}</Msg>}
    </div>
  )
}
