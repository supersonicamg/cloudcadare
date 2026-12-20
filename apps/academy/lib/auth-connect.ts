import 'server-only'
import { cookies, headers } from 'next/headers'
import { createServerDb, getPlane, hasPlaneEnv } from '@educore/auth'
import { domainMapFromEnv, resolveHost } from '@educore/tenancy'
import { loadTenantBundle } from '@educore/tenancy/privileged/load-tenant'

// Signing someone in from a server action. Server actions cannot read root params, so the tenant comes from the Host
// header via the same resolver proxy.ts uses. The client never tells us which academy it is signing in to.

async function currentTenant() {
  const host = (await headers()).get('host')
  const r = await resolveHost(host, {
    baseDomain: process.env.BASE_DOMAIN ?? 'localhost',
    map: domainMapFromEnv(),
    strict: Boolean(process.env.UPSTASH_REDIS_REST_URL),
  })
  if (r.kind !== 'tenant') return null
  return loadTenantBundle(r.slug)
}

export async function connect() {
  if (!hasPlaneEnv()) return { error: 'Sign-in is not configured in this environment yet.' }
  const tenant = await currentTenant()
  if (!tenant) return { error: 'This academy is not available.' }
  // Forward the visitor's browser name so "Where you are logged in" shows their device, not this server.
  const ua = (await headers()).get('user-agent')?.slice(0, 300)
  return { tenantId: tenant.tenant.id, planeId: tenant.tenant.planeId, db: createServerDb(getPlane(tenant.tenant.planeId), await cookies(), ua ? { headers: { 'User-Agent': ua } } : undefined) }
}

export type Connection = Exclude<Awaited<ReturnType<typeof connect>>, { error: string }>

/** First sign-in on this academy creates the membership (public.join_tenant: idempotent, honours closed signup). */
export async function join({ db, tenantId }: Connection, fullName: unknown): Promise<{ memberId: string } | { error: string; closed?: boolean }> {
  const name = typeof fullName === 'string' ? fullName.trim().slice(0, 80) : ''
  const { data, error } = await db.rpc('join_tenant', { p_tenant_id: tenantId, p_display_name: name || undefined })
  if (!error && data) return { memberId: data }
  // An invite is permission to join an invite-only academy, so that caller stays signed in and adds the person itself.
  const closed = Boolean(error?.message.includes('signup_closed'))
  if (!closed) await db.auth.signOut()
  return {
    closed,
    error: closed
      ? 'This academy is invitation-only.'
      : error?.message.includes('member_blocked')
        ? 'This account cannot sign in here. Contact the academy.'
        : 'We could not finish signing you in.',
  }
}
