import { Figtree } from 'next/font/google'
import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { can, getViewer, requireAccess } from '@/lib/dal'
import { AdminNav, AvatarMenu, type NavItem } from './admin-nav'
import { canTeach, paymentPages, studentPages, waitingPayments } from './_components/sections'
import { AdminShellSkeleton } from './_components/skeleton'
import { Ico } from './_components/icons'
import { initials } from './_components/ui'
import './admin.css'

export const metadata = { title: { default: 'Admin', template: '%s · Admin' } }

// Version 13 "In motion", the same family as the public site.
const font = Figtree({ subsets: ['latin'], weight: ['400', '600', '700'], display: 'swap', variable: '--font-admin' })

export default function AdminLayout({ children }: LayoutProps<'/[tenant]/admin'>) {
  return <Suspense fallback={<AdminShellSkeleton />}><Frame>{children}</Frame></Suspense>
}

async function Frame({ children }: { children: ReactNode }) {
  // Any staff member may enter; each page then checks its own permission.
  const a = await requireAccess({ permission: 'member.view' }, '/admin')
  const teaches = canTeach(a)
  const [waiting, viewer, courses] = await Promise.all([
    waitingPayments(a),
    getViewer(),
    teaches ? a.db.from('courses').select('id').is('deleted_at', null).neq('status', 'archived').limit(2) : null,
  ])
  const students = studentPages(a)
  const payments = paymentPages(a, waiting)
  // With one program (CloudCadre today), "Course" goes straight to it.
  const only = courses?.data?.length === 1 ? courses.data[0]!.id : null
  const items: NavItem[] = [
    { href: '/admin', label: 'Home', match: ['/admin'] },
    ...(students[0] ? [{ href: students[0].href, label: 'Students', match: students.map((p) => p.href) }] : []),
    ...(teaches ? [{ href: only ? `/admin/courses/${only}` : '/admin/courses', label: courses?.data?.length === 1 ? 'Course' : 'Courses', match: ['/admin/courses'] }] : []),
    ...(payments[0] ? [{ href: payments[0].href, label: 'Payments', match: [...payments.map((p) => p.href), '/admin/payments'], badge: waiting || undefined }] : []),
    ...(can(a, 'tenant.branding.manage') ? [{ href: '/admin/branding', label: 'Website', match: ['/admin/branding'] }] : []),
  ]
  return (
    <div className={`${font.variable} adm`}>
      <header className="hd">
        <div className="wrap in">
          <Link className="brand" href="/admin">
            {/* eslint-disable-next-line @next/next/no-img-element -- one academy per deployment, a plain file in public/ */}
            <img src="/cloudcadre/brand/finops-mark.webp" alt="" />
            <span><b>{a.bundle.branding.displayName}</b><small>Admin</small></span>
          </Link>
          <AdminNav items={items} />
          <div className="r">
            <Link className="circ ext-b" href="/" aria-label="Open my website" title="Open my website"><Ico n="ext" /></Link>
            <AvatarMenu name={a.memberName} email={viewer.email} initials={initials(a.memberName)} />
          </div>
        </div>
      </header>
      <AdminNav items={items} row />
      <main className="main"><div className="wrap">{children}</div></main>
    </div>
  )
}
