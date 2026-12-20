import { Suspense } from 'react'
import Link from 'next/link'
import { requireAccess } from '@/lib/dal'
import { nowMs } from '@/lib/format'
import { byUrgency, loadPeople } from '@/lib/admin-people'
import { rights } from '../_components/sections'
import { Empty, PageHeader } from '../_components/ui'
import { Ico } from '../_components/icons'
import { Panel } from '../_components/panel'
import { AddStudentsPanel } from './add-students'
import { PersonPanel, PanelWait } from './person-panel'
import { PeopleList } from './people-list'
import { toRow } from './rows'

export const metadata = { title: 'Students' }

/* Everyone the academy teaches, or means to (plan/20 §6). It opens on the people who need something. */
export default async function Students({ searchParams }: PageProps<'/[tenant]/admin/students'>) {
  const sp = await searchParams
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const a = await requireAccess({ permission: 'member.view' }, '/admin/students')
  const r = rights(a)
  const now = nowMs()
  const { people, batches, mayGrant, locked } = await loadPeople(a, now)

  const rows = [...people].sort(byUrgency).map((p) => toRow(a, p, mayGrant))

  const open = str(sp.s) || str(sp.i)
  const person = open ? people.find((p) => (sp.s ? p.memberId === sp.s : p.invites.some((i) => i.id === sp.i))) : undefined
  const show = (['needs', 'all', 'invited'] as const).find((x) => x === sp.show) ?? 'needs'

  return (
    <>
      <PageHeader title="Students">
        {r.certificates && <Link className="btn btn-line" href="/admin/certificates"><Ico n="cert" />Certificates</Link>}
        {r.grant && <Link className="btn" href="/admin/students?add=1" scroll={false}><Ico n="userplus" />Add students</Link>}
      </PageHeader>
      {locked && (
        <p className="note-line" style={{ marginBottom: 16 }}>
          <Ico n="shield" /><span>To see invited people or change access, <Link className="link" style={{ fontSize: 'inherit' }} href="/admin/mfa?next=%2Fadmin%2Fstudents">enter your two-step code</Link>.</span>
        </p>
      )}
      {rows.length === 0 ? (
        <div className="pn"><Empty icon="users" title="No students yet">They appear here when they sign up or pay. You can also add them yourself with Add students.</Empty></div>
      ) : (
        <PeopleList rows={rows} initial={show} batches={batches.map((b) => ({ id: b.id, name: b.name }))} mayGrant={mayGrant} />
      )}

      {open && (
        <Panel key={open} close="/admin/students" title={person?.name ?? 'Student'} sub={person && [person.email, person.phone].filter(Boolean).join(' · ')}>
          <Suspense fallback={<PanelWait />}>
            <PersonPanel memberId={str(sp.s) || null} inviteId={str(sp.i) || null} />
          </Suspense>
        </Panel>
      )}
      {!open && sp.add && r.grant && (
        <Panel close="/admin/students" title="Add students" wide>
          <Suspense fallback={<PanelWait />}><AddStudentsPanel batchId={str(sp.batch) || null} close="/admin/students" /></Suspense>
        </Panel>
      )}
    </>
  )
}
