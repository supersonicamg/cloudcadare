import { Figtree } from 'next/font/google'
import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { getViewer, requireAccess } from '@/lib/dal'
import { brandInfo } from '@/lib/brand'
import { AvatarMenu, MobileMenu, SearchBox, SideNav } from './_components/shell'
import { adminNav, canTeach, quickActions, waitingPayments } from './_components/sections'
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
  const [waiting, viewer, courses] = await Promise.all([
    waitingPayments(a),
    getViewer(),
    canTeach(a) ? a.db.from('courses').select('id').is('deleted_at', null).neq('status', 'archived').limit(2) : null,
  ])
  // With one program (CloudCadre today), the menu goes straight to it.
  const oneCourse = courses?.data?.length === 1 ? courses.data[0]!.id : null
  const groups = adminNav(a, { waiting, oneCourse })
  const logo = brandInfo(a.bundle.branding, '', 0).logoUrl
  const brand = (
    <Link className="brand" href="/admin">
      {/* eslint-disable-next-line @next/next/no-img-element -- the academy's own logo, or the plain file in public/ */}
      <img src={logo ?? '/cloudcadre/brand/finops-mark.webp'} alt="" />
      <span><b>{a.bundle.branding.displayName}</b><small>Admin</small></span>
    </Link>
  )

  return (
    <div className={`${font.variable} adm`}>
      <a className="skip" href="#main">Skip to the page</a>
      <aside className="side">
        {brand}
        <SideNav groups={groups} />
      </aside>
      <div className="col">
        <header className="top">
          <MobileMenu groups={groups} brand={brand} />
          <SearchBox groups={groups} actions={quickActions(a, oneCourse)} />
          <div className="r">
            <Link className="btn btn-line sm ext-b" href="/"><Ico n="ext" />View website</Link>
            <AvatarMenu name={a.memberName} email={viewer.email} initials={initials(a.memberName)} />
          </div>
        </header>
        <main className="main" id="main" tabIndex={-1}><div className="wrap">{children}</div></main>
      </div>
    </div>
  )
}
