import { requireAccess } from '@/lib/dal'
import { tenantOrigin } from '@/lib/outbox'
import { CopyButton } from '../_components/copy'
import { Card, Chip, PageHeader, Who } from '../_components/ui'
import { AddMemberForm, MemberControls } from './forms'
import { ROLES } from './roles'

export const metadata = { title: 'Team' }

const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function Team() {
  const a = await requireAccess({ permission: 'role.manage' }, '/admin/team')
  const { data, error } = await a.db.from('member_roles')
    .select('member_id, roles!inner(key, name, kind, sort_order), tenant_members!member_roles_tenant_id_member_id_fkey(display_name, email, status)')
    .eq('roles.kind', 'staff').eq('scope_type', 'tenant')
  if (error) throw new Error(`team read failed: ${error.message}`)

  const people = new Map<string, { id: string; name: string; email: string; status: string; roles: { key: string; name: string; order: number }[] }>()
  for (const row of data) {
    const m = one(row.tenant_members)
    const role = one(row.roles)
    if (!m || !role || m.status === 'erased') continue
    const p = people.get(row.member_id) ?? { id: row.member_id, name: m.display_name || m.email?.toString() || 'Team member', email: m.email?.toString() ?? '', status: m.status, roles: [] }
    p.roles.push({ key: role.key, name: role.name, order: role.sort_order })
    people.set(row.member_id, p)
  }
  const list = [...people.values()].map((p) => ({ ...p, roles: p.roles.sort((x, y) => x.order - y.order) })).sort((x, y) => x.roles[0]!.order - y.roles[0]!.order || x.name.localeCompare(y.name))
  const isOwner = people.get(a.memberId)?.roles.some((r) => r.key === 'owner') ?? false
  const signup = `${tenantOrigin(a.bundle.tenant.slug)}/signup`

  return (
    <>
      <PageHeader back={{ href: '/admin/settings', label: 'Settings' }} title="Team" lead="The people who help you run the academy, and what each of them may do." />
      <div className="cols c2">
        <Card title={`On the team (${list.length})`}>
          <ul className="team">
            {list.map((p) => {
              const top = p.roles[0]!
              const self = p.id === a.memberId
              const locked = !isOwner && p.roles.some((r) => r.key === 'owner')
              return (
                <li key={p.id}>
                  <Who name={p.name} sub={p.email} />
                  <span className="acts-row">
                    <Chip tone="on">{p.roles.map((r) => r.name).join(', ')}</Chip>
                    {self && <Chip tone="quiet">You</Chip>}
                    {p.status !== 'active' && <Chip tone="hot">Suspended</Chip>}
                  </span>
                  {!ROLES.some((r) => r.key === top.key) && <p className="small">This role cannot open the admin yet. Choose another role if they need it.</p>}
                  {!self && !locked && <MemberControls key={top.key} memberId={p.id} name={p.name} role={top.key} isOwner={isOwner} />}
                </li>
              )
            })}
          </ul>
        </Card>

        <div className="stack">
          <Card title="Add someone">
            <AddMemberForm isOwner={isOwner} />
            <p className="small" style={{ marginTop: 14 }}>No account yet? Send them the sign-up page: <CopyButton text={signup} label="Copy sign-up link" /></p>
          </Card>
          <Card title="What each role can do">
            <dl className="roles">{ROLES.map((r) => <div key={r.key}><dt>{r.label}</dt><dd>{r.what}</dd></div>)}</dl>
          </Card>
        </div>
      </div>
    </>
  )
}
