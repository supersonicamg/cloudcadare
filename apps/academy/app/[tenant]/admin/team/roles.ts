/** The roles that can open this admin (they all include seeing people). Teaching-only roles cannot yet, so they are not offered. */
export const ROLES = [
  { key: 'owner', label: 'Owner', what: 'Everything, including the team and who the other owners are.' },
  { key: 'admin', label: 'Administrator', what: 'Everything, except changing who the owners are.' },
  { key: 'manager', label: 'Academic coordinator', what: 'Courses, batches, classes, certificates and student access. No money or settings.' },
  { key: 'counsellor', label: 'Counsellor', what: 'Sees students and orders, to answer questions. Changes very little.' },
  { key: 'accountant', label: 'Accountant', what: 'Orders, checking payments and refunds. No course or website changes.' },
] as const
