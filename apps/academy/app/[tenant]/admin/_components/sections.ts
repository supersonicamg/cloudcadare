import { isEnabled } from '@educore/features'
import { can, holds, type Access } from '@/lib/dal'
import { studentRights } from '@/lib/admin-students'
import type { AdminIcon } from './icons'

// The admin's map: every place in one list, grouped by the job it does. The sidebar, the mobile menu and the search box
// all read it, so a new page is added here once. Each person sees only what they may open (the page checks again).

/** `words` are other things a person might type to find the page. `menu: false` pages are reached from their place or by search. */
export interface NavLink { href: string; label: string; icon: AdminIcon; badge?: number; words?: string; menu?: boolean; under?: string[] }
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
  const money = r.checkPayments ? '/admin/payments/upi' : r.orders ? '/admin/orders' : r.coupons ? '/admin/coupons' : null
  const course = oneCourse ? `/admin/courses/${oneCourse}` : '/admin/courses'
  // Six places (plan/20 §3). An academy without batches keeps its classes and progress pages in the menu.
  const main: (NavLink & { show: boolean })[] = [
    { href: '/admin', label: 'Home', icon: 'home', words: 'dashboard overview needs you', show: true },
    { href: '/admin/batches', label: 'Batches', icon: 'layers', words: 'cohort group sessions recordings files sharepoint classes', show: r.batches, under: r.batches ? ['/admin/students/classes', '/admin/students/insights'] : [] },
    { href: '/admin/students', label: 'Students', icon: 'users', words: 'people learners members list', show: r.people, under: ['/admin/certificates'] },
    { href: '/admin/students/classes', label: 'Live classes', icon: 'cal', words: 'schedule attendance teams zoom meeting', show: r.classes && !r.batches },
    { href: '/admin/students/insights', label: 'Progress', icon: 'chart', words: 'insights reports analytics watch', show: r.progress && !r.batches },
    { href: money ?? '/admin/payments', label: 'Payments', icon: 'card', badge: waiting || undefined, words: 'upi approve screenshot verify orders money', show: money !== null, under: ['/admin/orders', '/admin/coupons', '/admin/payments/upi'] },
    { href: course, label: oneCourse ? 'Course' : 'Courses', icon: 'book', words: 'videos upload topics months syllabus price lessons quiz', show: r.teach },
    { href: '/admin/settings', label: 'Settings', icon: 'sliders', words: 'preferences website team account', show: true,
      under: ['/admin/branding', '/admin/contact', '/admin/team', '/admin/activity', '/admin/security', ...(r.paymentSetup ? ['/admin/payments'] : [])] },
  ]
  const more: (NavLink & { show: boolean })[] = [
    { href: '/admin/students?add=1', label: 'Add students', icon: 'userplus', words: 'enrol enroll grant give access invite email whitelist', show: r.grant },
    { href: '/admin/certificates', label: 'Certificates', icon: 'cert', words: 'completion', show: r.certificates },
    { href: '/admin/students/classes', label: 'All live classes', icon: 'cal', words: 'schedule attendance teams zoom meeting', show: r.classes && r.batches },
    { href: '/admin/students/insights', label: 'Progress by lesson', icon: 'chart', words: 'insights reports analytics watch', show: r.progress && r.batches },
    { href: '/admin/payments/upi', label: 'Payments to check', icon: 'inbox', words: 'upi approve screenshot verify', show: r.checkPayments },
    { href: '/admin/orders', label: 'All payments', icon: 'receipt', words: 'orders sales revenue refund invoice', show: r.orders },
    { href: '/admin/coupons', label: 'Discount codes', icon: 'tag', words: 'coupon offer', show: r.coupons },
    { href: '/admin/payments', label: 'How students pay', icon: 'card', words: 'payment setup upi id razorpay qr bank', show: r.paymentSetup },
    { href: '/admin/branding', label: 'Name and logo', icon: 'globe', words: 'branding colours colors tagline website', show: r.website },
    { href: '/admin/contact', label: 'Contact details', icon: 'phone', words: 'whatsapp phone email address support', show: r.website },
    { href: '/admin/team', label: 'Team', icon: 'team', words: 'staff roles permissions instructor admin invite', show: r.team },
    { href: '/admin/activity', label: 'Activity log', icon: 'clock', words: 'audit history who changed', show: r.activity },
    { href: '/admin/security', label: 'My account', icon: 'shield', words: 'password two step code security profile name', show: true },
  ]
  const keep = (list: (NavLink & { show: boolean })[], menu: boolean) => list.filter((i) => i.show).map(({ show: _, ...i }) => ({ ...i, menu }))
  return [{ items: keep(main, true) }, { title: 'More', items: keep(more, false) }]
}

/** Things to do, offered by the search box and the home page. */
export function quickActions(a: Access, oneCourse: string | null = null): NavLink[] {
  const r = rights(a)
  const course = oneCourse ? `/admin/courses/${oneCourse}` : '/admin/courses'
  const list: (NavLink & { show: boolean })[] = [
    { href: '/admin/students?add=1', label: 'Add students', icon: 'userplus', words: 'give access invite', show: r.grant },
    { href: '/admin/batches?new=1', label: 'New batch', icon: 'layers', words: 'create cohort', show: r.batches },
    { href: '/admin/students/classes?add=1', label: 'Schedule a class', icon: 'cal', words: 'add new live class', show: r.schedule && !r.batches },
    { href: oneCourse ? `${course}#add-videos` : course, label: 'Upload videos', icon: 'up', words: 'add lesson topic recording', show: r.editCourses },
    { href: '/admin/coupons#new', label: 'Make a discount code', icon: 'tag', words: 'new coupon offer', show: r.coupons },
    { href: '/admin/team', label: 'Add a team member', icon: 'team', words: 'staff instructor invite', show: r.team },
  ]
  return list.filter((i) => i.show).map(({ show: _, ...i }) => i)
}
