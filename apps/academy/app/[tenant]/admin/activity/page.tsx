import Link from 'next/link'
import { requireAccess } from '@/lib/dal'
import { dateLong, timeShort } from '@/lib/format'
import { readAll } from '@/lib/admin-students'
import { Empty, PageHeader } from '../_components/ui'
import { describe } from './labels'

export const metadata = { title: 'Activity log' }

export default async function Activity() {
  const a = await requireAccess({ permission: 'audit.view' }, '/admin/activity')
  const [log, staff] = await Promise.all([
    a.db.from('audit_logs').select('id, action, entity_type, entity_id, changes, actor_user_id, actor_member_id, occurred_at')
      .eq('tenant_id', a.bundle.tenant.id).order('occurred_at', { ascending: false }).limit(600),
    readAll((from, to) => a.db.from('member_roles').select('member_id, roles!inner(kind), tenant_members!member_roles_tenant_id_member_id_fkey(user_id, display_name, email)').eq('roles.kind', 'staff').order('member_id').range(from, to)),
  ])
  if (log.error) throw new Error(`activity read failed: ${log.error.message}`)

  const byMember = new Map<string, string>()
  const byUser = new Map<string, string>()
  for (const s of staff) {
    const m = Array.isArray(s.tenant_members) ? s.tenant_members[0] : s.tenant_members
    if (!m) continue
    const name = m.display_name || m.email?.toString() || 'Team member'
    byMember.set(s.member_id, name)
    if (m.user_id) byUser.set(m.user_id, name)
  }
  // Only what the team did: students paying or editing their own profile is not listed here.
  const rows = log.data.flatMap((l) => {
    const who = (l.actor_member_id && byMember.get(l.actor_member_id)) || (l.actor_user_id && byUser.get(l.actor_user_id))
    return who ? [{ id: l.id, who, at: l.occurred_at, ...describe(l.action, l.entity_type, l.entity_id, l.changes as Record<string, unknown> | null) }] : []
  }).slice(0, 150)

  return (
    <>
      <PageHeader back={{ href: '/admin/settings', label: 'Settings' }} title="Activity log" lead="What your team changed, newest first. Nobody can edit or delete these lines." />
      <div className="pn">
        {rows.length ? (
          <div className="rows" style={{ '--cols': 'minmax(0,1.6fr) minmax(0,1fr) 150px' } as React.CSSProperties}>
            <div className="r h" aria-hidden="true"><span>What</span><span>Who</span><span>When</span></div>
            {rows.map((r) => (
              <div key={r.id} className="r">
                <span className="t">
                  {r.href ? <Link className="link" href={r.href}>{r.what}</Link> : <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{r.what}</b>}
                  {r.detail && <span className="small" style={{ display: 'block' }}>{r.detail}</span>}
                </span>
                <span className="t">{r.who}</span>
                <span className="t">{dateLong(r.at)}<span className="small" style={{ display: 'block' }}>{timeShort(r.at)}</span></span>
              </div>
            ))}
          </div>
        ) : <Empty icon="clock" title="Nothing here yet">Changes your team makes appear here.</Empty>}
      </div>
    </>
  )
}
