import 'server-only'
import { inviteLinkFor, whatsappFor, type Person } from '@/lib/admin-people'
import type { Access } from '@/lib/dal'
import type { Row } from './people-list'

/** One person as a line in a list: what to say about them and the one thing to press. */
export function toRow(a: Access, p: Person, mayGrant: boolean): Row {
  return {
    key: p.key, query: p.query, name: p.name, email: p.email, phone: p.phone ?? '',
    batchIds: [...new Set([...p.enrolments.map((e) => e.batchId), ...p.invites.map((i) => i.batchId)].filter((x): x is string => Boolean(x)))],
    text: p.status.text, tone: p.status.tone, needs: p.status.needs, action: p.status.action,
    invited: !p.memberId,
    memberId: p.memberId, inviteId: p.invites[0]?.id ?? null, proofId: p.payment?.id ?? null,
    link: p.status.action === 'copy_link' && mayGrant ? inviteLinkFor(a, p) : null,
    whatsapp: p.status.action === 'whatsapp' ? whatsappFor(a.bundle.branding.displayName, p) : null,
  }
}
