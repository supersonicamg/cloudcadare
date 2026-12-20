import 'server-only'
import { getPlane } from '@educore/auth'
import { createPrivilegedDb } from '@educore/auth/privileged'

// Staff changes to people: a student's details, suspending an account, how long a course stays open, and who is on the
// team. Row-level security gives browsers no write access to these tables, so they run with the service key. THE CALLER
// MUST HAVE CHECKED THE ACTOR'S PERMISSION FIRST; what each function still refuses is written beside it. Every change is
// put in the audit log with the person who made it.

/** Who is doing it, taken from their session. `tenantId` scopes every read and write. */
export interface Actor { tenantId: string; planeId?: string | null; memberId: string; userId: string }

export type MemberResult = 'ok' | 'not_found' | 'staff' | 'self' | 'failed'
export type TeamResult = 'ok' | 'not_found' | 'self' | 'owner_only' | 'last_owner' | 'unverified' | 'no_role' | 'failed'

const db = (actor: Actor) => createPrivilegedDb(getPlane(actor.planeId ?? null))
type Db = ReturnType<typeof db>

async function log(d: Db, actor: Actor, action: string, entityType: string, entityId: string, changes: Record<string, string | number | boolean | null>) {
  const { error } = await d.from('audit_logs').insert({
    tenant_id: actor.tenantId, actor_user_id: actor.userId, actor_member_id: actor.memberId, action, entity_type: entityType, entity_id: entityId, changes,
  })
  if (error) console.error('audit log:', error.message)
}

const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

/** The staff roles a member holds for the whole academy, by key. */
async function staffRoles(d: Db, actor: Actor, memberId: string): Promise<{ id: string; key: string }[]> {
  const { data, error } = await d.from('member_roles').select('id, roles!inner(key, kind)')
    .eq('tenant_id', actor.tenantId).eq('member_id', memberId).eq('scope_type', 'tenant')
  if (error) throw new Error(`roles read failed: ${error.message}`)
  return (data ?? []).flatMap((r) => { const role = one(r.roles); return role && role.kind === 'staff' ? [{ id: r.id, key: role.key }] : [] })
}

async function member(d: Db, actor: Actor, memberId: string) {
  const { data, error } = await d.from('tenant_members').select('id, display_name, phone, status, email_verified_at')
    .eq('tenant_id', actor.tenantId).eq('id', memberId).maybeSingle()
  if (error) throw new Error(`member read failed: ${error.message}`)
  return data && data.status !== 'erased' ? data : null
}

/** A student's name and WhatsApp number. Refuses staff: they keep their own details. */
export async function updateStudent(actor: Actor, memberId: string, v: { name: string; phone: string | null }): Promise<MemberResult> {
  const d = db(actor)
  const m = await member(d, actor, memberId)
  if (!m) return 'not_found'
  if ((await staffRoles(d, actor, memberId)).length) return 'staff'
  const { error } = await d.from('tenant_members').update({ display_name: v.name, phone: v.phone }).eq('tenant_id', actor.tenantId).eq('id', memberId)
  if (error) return 'failed'
  await log(d, actor, 'member.details_changed', 'tenant_members', memberId, { name: v.name, phone: v.phone })
  return 'ok'
}

/** A suspended person cannot open anything in the academy, and cannot join again. Refuses staff and oneself. */
export async function setSuspended(actor: Actor, memberId: string, suspended: boolean): Promise<MemberResult> {
  if (memberId === actor.memberId) return 'self'
  const d = db(actor)
  const m = await member(d, actor, memberId)
  if (!m) return 'not_found'
  if ((await staffRoles(d, actor, memberId)).length) return 'staff'
  const { error } = await d.from('tenant_members').update({ status: suspended ? 'suspended' : 'active' })
    .eq('tenant_id', actor.tenantId).eq('id', memberId).eq('status', suspended ? 'active' : 'suspended')
  if (error) return 'failed'
  await log(d, actor, suspended ? 'member.suspended' : 'member.reactivated', 'tenant_members', memberId, { name: m.display_name })
  return 'ok'
}

/** When a course closes for one student. `null` keeps it open with no end date. */
export async function setAccessEnd(actor: Actor, enrollmentId: string, expiresAt: string | null): Promise<MemberResult> {
  const d = db(actor)
  const { data, error } = await d.from('enrollments').update({ expires_at: expiresAt })
    .eq('tenant_id', actor.tenantId).eq('id', enrollmentId).in('status', ['active', 'paused', 'completed']).select('id, member_id')
  if (error) return 'failed'
  if (!data?.length) return 'not_found'
  await log(d, actor, 'enrollment.end_changed', 'enrollments', enrollmentId, { expires_at: expiresAt, member_id: data[0]!.member_id })
  return 'ok'
}

/**
 * Gives someone a staff role, changes it, or (`roleKey` null) takes them off the team. They keep their student record.
 * Refuses: changing your own role; giving or removing "owner" unless you are an owner; removing the last owner; and,
 * when `needVerified`, adding someone who never confirmed their email (anyone can sign up with any address).
 */
export async function setTeamRole(actor: Actor, memberId: string, roleKey: string | null, needVerified: boolean): Promise<TeamResult> {
  if (memberId === actor.memberId) return 'self'
  const d = db(actor)
  const m = await member(d, actor, memberId)
  if (!m || m.status !== 'active') return 'not_found'

  const had = await staffRoles(d, actor, memberId)
  if (!had.length && roleKey && needVerified && !m.email_verified_at) return 'unverified'

  const touchesOwner = roleKey === 'owner' || had.some((r) => r.key === 'owner')
  if (touchesOwner && !(await staffRoles(d, actor, actor.memberId)).some((r) => r.key === 'owner')) return 'owner_only'

  let roleId: string | null = null
  if (roleKey) {
    const { data } = await d.from('roles').select('id').eq('tenant_id', actor.tenantId).eq('key', roleKey).eq('kind', 'staff').maybeSingle()
    if (!data) return 'no_role'
    roleId = data.id
  }

  if (roleKey !== 'owner' && had.some((r) => r.key === 'owner')) {
    const { data: owners, error } = await d.from('member_roles').select('member_id, roles!inner(key), tenant_members!inner(status)')
      .eq('tenant_id', actor.tenantId).eq('roles.key', 'owner').eq('scope_type', 'tenant').eq('tenant_members.status', 'active')
    if (error) return 'failed'
    if (!(owners ?? []).some((o) => o.member_id !== memberId)) return 'last_owner'
  }

  // Add the new role before removing the old ones, so a failure never leaves someone with none.
  if (roleId && !had.some((r) => r.key === roleKey)) {
    const { error } = await d.from('member_roles').insert({ tenant_id: actor.tenantId, member_id: memberId, role_id: roleId, granted_by: actor.memberId })
    if (error && error.code !== '23505') return 'failed'
  }
  const old = had.filter((r) => r.key !== roleKey).map((r) => r.id)
  if (old.length) {
    const { error } = await d.from('member_roles').delete().eq('tenant_id', actor.tenantId).in('id', old)
    if (error) return 'failed'
  }
  await log(d, actor, roleKey ? (had.length ? 'team.role_changed' : 'team.member_added') : 'team.member_removed', 'tenant_members', memberId,
    { name: m.display_name, role: roleKey, was: had.map((r) => r.key).join(', ') || null })
  return 'ok'
}
