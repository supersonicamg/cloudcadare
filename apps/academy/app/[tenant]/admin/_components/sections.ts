import { isEnabled } from '@educore/features'
import { can, holds, type Access } from '@/lib/dal'
import { studentRights } from '@/lib/admin-students'
import type { AdminIcon } from './icons'

// The admin's map: every place in one list, grouped by the job it does. The sidebar, the mobile menu and the search box
// all read it, so a new page is added here once. Each person sees only what they may open (the page checks again).

/** `words` are other things a person might type to find the page. */
export interface NavLink { href: string; label: string; icon: AdminIcon; badge?: number; words?: string }
export interface NavGroup { title?: string; items: NavLink[] }

export const canTeach = (a: Access) => isEnabled(a.bundle.features, 'catalog.courses') && (can(a, 'course.manage') || can(a, 'course.view_all'))

/** What this person may do. `holds` (not `can`) where the page itself asks for the two-step code. */
export function rights(a: Access) {
  const f = a.bundle.features
  const s = studentRights(a)
  const sells = isEnabled(f, 'commerce.checkout')
  const grant = isEnabled(f, 'catalog.courses') && holds(a, 'enrollment.manage')
  return {
    ...s,
    people: can(a, 'member.view'),
    grant,
    batches: grant && isEnabled(f, 'cohort.batches'),
    certificates: isEnabled(f, 'learning.certificates') && can(a, 'certificate.manage'),
    teach: canTeach(a),
    editCourses: isEnabled(f, 'catalog.courses') && can(a, 'course.manage'),
    classes: s.attendance || s.schedule,
    checkPayments: sells && (holds(a, 'payment.verify') || can(a, 'order.view')),
    orders: sells && can(a, 'order.view'),
    coupons: isEnabled(f, 'commerce.coupons') && can(a, 'coupon.manage'),
    paymentSetup: sells && holds(a, 'price.manage'),
    website: isEnabled(f, 'core.branding') && can(a, 'tenant.branding.manage'),
    team: holds(a, 'role.manage'),
    settings: holds(a, 'tenant.settings.manage'),
    activity: holds(a, 'audit.view'),
  }
}

/** Payments waiting to be checked. Row-level security limits the count to people who may see proofs. */
export async function waitingPayments(a: Access): Promise<number> {
  if (!rights(a).checkPayments) return 0
  return (await a.db.from('payment_proofs').select('id', { count: 'exact', head: true }).eq('state', 'pending_review')).count ?? 0
}

export function adminNav(a: Access, { waiting = 0, oneCourse = null as string | null } = {}): NavGroup[] {
  const r = rights(a)
  const groups: { title?: string; items: (NavLink & { show: boolean })[] }[] = [
    { items: [{ href: '/admin', label: 'Home', icon: 'home', words: 'dashboard overview', show: true }] },
    { title: 'Students', items: [
      { href: '/admin/students', label: 'All students', icon: 'users', words: 'people learners members list', show: r.people },
      { href: '/admin/students/add', label: 'Add students', icon: 'userplus', words: 'enrol enroll grant give access invite email whitelist', show: r.grant },
      { href: '/admin/batches', label: 'Batches', icon: 'layers', words: 'cohort group', show: r.batches },
      { href: '/admin/certificates', label: 'Certificates', icon: 'cert', words: 'completion', show: r.certificates },
    ] },
    { title: 'Teaching', items: [
      { href: oneCourse ? `/admin/courses/${oneCourse}` : '/admin/courses', label: oneCourse ? 'Course content' : 'Courses', icon: 'book', words: 'videos upload topics months syllabus price', show: r.teach },
      { href: '/admin/students/classes', label: 'Live classes', icon: 'cal', words: 'schedule attendance teams zoom meeting', show: r.classes },
      { href: '/admin/students/insights', label: 'Progress', icon: 'chart', words: 'insights reports analytics watch', show: r.progress },
    ] },
    { title: 'Money', items: [
      { href: '/admin/payments/upi', label: 'Payments to check', icon: 'inbox', badge: waiting || undefined, words: 'upi approve screenshot verify', show: r.checkPayments },
      { href: '/admin/orders', label: 'Orders', icon: 'receipt', words: 'sales revenue refund invoice', show: r.orders },
      { href: '/admin/coupons', label: 'Discount codes', icon: 'tag', words: 'coupon offer', show: r.coupons },
      { href: '/admin/payments', label: 'Payment setup', icon: 'card', words: 'upi id razorpay qr bank how students pay', show: r.paymentSetup },
    ] },
    { title: 'Website', items: [
      { href: '/admin/branding', label: 'Name and logo', icon: 'globe', words: 'branding colours colors tagline', show: r.website },
      { href: '/admin/contact', label: 'Contact details', icon: 'phone', words: 'whatsapp phone email address support', show: r.website },
    ] },
    { title: 'Settings', items: [
      { href: '/admin/team', label: 'Team', icon: 'team', words: 'staff roles permissions instructor admin invite', show: r.team },
      { href: '/admin/settings', label: 'Sign-up and checkout', icon: 'sliders', words: 'settings preferences options code verification online payments', show: r.settings },
      { href: '/admin/activity', label: 'Activity log', icon: 'clock', words: 'audit history who changed', show: r.activity },
      { href: '/admin/security', label: 'My account', icon: 'shield', words: 'password two step code security profile name', show: true },
    ] },
  ]
  return groups
    .map((g) => ({ title: g.title, items: g.items.filter((i) => i.show).map(({ show: _, ...i }) => i) }))
    .filter((g) => g.items.length)
}

/** Things to do, offered by the search box and the home page. */
export function quickActions(a: Access, oneCourse: string | null = null): NavLink[] {
  const r = rights(a)
  const course = oneCourse ? `/admin/courses/${oneCourse}` : '/admin/courses'
  const list: (NavLink & { show: boolean })[] = [
    { href: '/admin/students/add', label: 'Add students', icon: 'userplus', words: 'give access invite', show: r.grant },
    { href: '/admin/students/classes?add=1', label: 'Schedule a class', icon: 'cal', words: 'add new live class', show: r.schedule },
    { href: oneCourse ? `${course}#add-videos` : course, label: 'Upload videos', icon: 'up', words: 'add lesson topic recording', show: r.editCourses },
    { href: '/admin/coupons#new', label: 'Make a discount code', icon: 'tag', words: 'new coupon offer', show: r.coupons },
    { href: '/admin/team', label: 'Add a team member', icon: 'team', words: 'staff instructor invite', show: r.team },
  ]
  return list.filter((i) => i.show).map(({ show: _, ...i }) => i)
}
