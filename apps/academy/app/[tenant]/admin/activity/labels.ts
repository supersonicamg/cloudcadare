type Changes = Record<string, unknown> | null

const value = (c: Changes, key: string) => {
  const v = c?.[key]
  // The database's own entries are [before, after]; ours hold the value itself.
  return Array.isArray(v) ? (v[1] ?? v[0]) : v
}
const PARTS: Record<string, string> = {
  display_name: 'academy name', tagline: 'description', logo_path: 'logo', tokens: 'colours', contact: 'contact details',
  auth: 'sign-up', learning: 'learning', commerce: 'payments', security: 'security', status: 'status',
}
const changed = (c: Changes) => Object.keys(c ?? {}).map((k) => PARTS[k]).filter(Boolean).join(', ')

const LABEL: Record<string, string> = {
  'tenant_branding.update': 'Changed the website', 'tenant_settings.update': 'Changed settings', 'tenant_settings.insert': 'Saved settings',
  'settings.upi_changed': 'Changed UPI payment settings', 'tenant_modules.update': 'Switched a feature', 'tenant_modules.insert': 'Switched a feature',
  'coupons.insert': 'Made a discount code', 'coupons.update': 'Changed a discount code', 'coupons.delete': 'Deleted a discount code',
  'prices.insert': 'Set a course price', 'prices.update': 'Changed a course price', 'prices.delete': 'Removed a course price',
  'payments.insert': 'Recorded a payment', 'payments.update': 'Updated a payment', 'refunds.insert': 'Gave a refund', 'refunds.update': 'Updated a refund',
  'orders.insert': 'Made an order', 'orders.update': 'Updated an order',
  'payment.upi_approved': 'Approved a UPI payment', 'payment.upi_rejected': 'Sent a UPI payment back',
  'payment_gateway_accounts.insert': 'Added card payment keys', 'payment_gateway_accounts.update': 'Changed card payment keys',
  'tests.insert': 'Made a quiz', 'tests.update': 'Changed a quiz', 'tests.delete': 'Deleted a quiz', 'question_keys.insert': 'Set quiz answers', 'question_keys.update': 'Changed quiz answers',
  'member_roles.insert': 'Gave a role', 'member_roles.delete': 'Removed a role', 'tenant_members.insert': 'Added a person', 'tenant_members.update': 'Changed a person’s details',
  'member.details_changed': 'Changed a student’s details', 'member.suspended': 'Suspended an account', 'member.reactivated': 'Reactivated an account',
  'enrollment.end_changed': 'Changed when a course closes', 'team.member_added': 'Added a team member', 'team.role_changed': 'Changed a team member’s role', 'team.member_removed': 'Removed a team member',
  'learner_list.added': 'Invited people', 'learner_list.removed': 'Removed an invite', 'learner_list.extended': 'Extended an invite',
  'batch.opened': 'Opened a batch', 'batch.students_set': 'Put students in a batch',
}

/** One line of the log: what happened, and a detail or a link where there is one. */
export function describe(action: string, entityType: string | null, entityId: string | null, c: Changes): { what: string; detail: string; href: string | null } {
  const what = LABEL[action] ?? action.replace(/[._]/g, ' ').replace(/^\w/, (x) => x.toUpperCase())
  const name = value(c, 'name') ?? value(c, 'code') ?? value(c, 'display_name')
  const detail = action.startsWith('tenant_') && !action.startsWith('tenant_members') ? changed(c)
    : typeof name === 'string' ? [name, typeof value(c, 'role') === 'string' ? `as ${value(c, 'role')}` : ''].filter(Boolean).join(' ') : ''
  const member = entityType === 'tenant_members' ? entityId : typeof value(c, 'member_id') === 'string' ? (value(c, 'member_id') as string) : null
  const href = action.startsWith('team.') ? '/admin/team'
    : entityType === 'orders' && entityId ? `/admin/orders/${entityId}`
    : member ? `/admin/students?s=${member}` : null
  return { what, detail, href }
}
