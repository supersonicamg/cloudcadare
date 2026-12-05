import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { platformName } from '@/lib/env'
import { brandInfo } from '@/lib/brand'
import { getTenantBundle } from '@/lib/tenant'
import type { LearnerTab } from './learner-shell'
import { Brand, CheckoutBar } from './v11-bars'
import { Ic, V11Frame, type IconName } from './v11'

/*
 * What a learner sees the moment they press a link, until the page arrives (each route's loading.tsx). The bars are the
 * real ones, so the frame stands still; grey blocks (v11.css `.sk`) stand where the content will be. Only cached,
 * public data may be read here: a loading screen must never wait.
 */
export function Bone({ w = '100%', h = 16, className, style }: { w?: number | string; h?: number | string; className?: string; style?: CSSProperties }) {
  return <span className={`sk${className ? ` ${className}` : ''}`} aria-hidden="true" style={{ width: w, height: h, ...style }} />
}

const times = (n: number) => Array.from({ length: n }, (_, i) => i)

function Title({ lead = true }: { lead?: boolean }) {
  return (
    <div className="pg-h">
      <div style={{ flex: 1 }}>
        <Bone w="min(320px, 70%)" h={36} />
        {lead && <Bone w="min(440px, 90%)" style={{ marginTop: 14 }} />}
      </div>
    </div>
  )
}

function Rows({ n }: { n: number }) {
  return (
    <ul className="rows">
      {times(n).map((i) => (
        <li key={i}>
          <div className="row">
            <Bone w={40} h={40} />
            <div className="tx" style={{ gap: 8 }}><Bone w={`${62 - (i % 3) * 11}%`} /><Bone w={`${34 - (i % 2) * 9}%`} h={12} /></div>
            <Bone w={56} h={14} />
          </div>
        </li>
      ))}
    </ul>
  )
}

const BODIES = {
  home: <><Title lead={false} /><div className="home-top"><Bone h={260} /><Bone h={260} className="sk-wide" /></div><div className="blk"><Bone w={200} h={26} style={{ marginBottom: 20 }} /><Rows n={4} /></div></>,
  list: <><Title /><Bone h={48} style={{ marginBottom: 28 }} /><Rows n={6} /></>,
  cards: <><Title /><div className="sk-grid">{times(3).map((i) => <Bone key={i} h={200} />)}</div></>,
  receipt: <><Title /><Rows n={4} /></>,
}

/** The content part of an account page; the frame and side list are already there. */
export function FormBones() {
  return (
    <Waiting>
      <Title />
      <div className="fgrid">{times(4).map((i) => <div key={i} className="fld"><Bone w={110} h={14} /><Bone h={52} /></div>)}</div>
      <Bone w={160} h={52} style={{ marginTop: 28 }} />
    </Waiting>
  )
}

function Waiting({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className} aria-busy="true"><p role="status" className="sr">Loading…</p>{children}</div>
}

async function brandNow() {
  const bundle = await getTenantBundle()
  return bundle ? brandInfo(bundle.branding, platformName(), 0) : null
}

const TABS: Array<{ key: LearnerTab; label: string; icon: IconName }> = [
  { key: 'home', label: 'Home', icon: 'home' }, { key: 'lessons', label: 'My course', icon: 'book' },
  { key: 'live', label: 'Live classes', icon: 'live' }, { key: 'notes', label: 'My notes', icon: 'note' },
]

/** The app frame with its bars. The tabs go nowhere yet (their addresses depend on the learner's course); Home does. */
export async function AppFrameSkeleton({ active, children }: { active: LearnerTab | null; children: ReactNode }) {
  const brand = await brandNow()
  const tab = (t: (typeof TABS)[number], inner: ReactNode) => {
    const current = active === t.key ? 'page' as const : undefined
    return t.key === 'home' ? <Link key={t.key} href="/dashboard" aria-current={current}>{inner}</Link> : <a key={t.key} aria-current={current}>{inner}</a>
  }
  return (
    <V11Frame
      shell="app"
      header={
        <>
          <header className="ah">
            <div className="ah-in">
              {brand && <Brand brand={brand} href="/dashboard" />}
              <nav className="ah-nav" aria-label="Learning">{TABS.map((t) => tab(t, t.label))}</nav>
              <div className="ah-end"><Bone w={32} h={32} className="sk-dot" /></div>
            </div>
          </header>
          <nav className="subnav" aria-label="Learning, short">
            <ul style={{ gridTemplateColumns: `repeat(${TABS.length}, 1fr)` }}>{TABS.map((t) => <li key={t.key}>{tab(t, t.label)}</li>)}</ul>
          </nav>
        </>
      }
      footer={<nav className="tabbar" aria-label="Learning, tabs" style={{ gridTemplateColumns: `repeat(${TABS.length}, 1fr)` }}>{TABS.map((t) => tab(t, <><Ic n={t.icon} />{t.label}</>))}</nav>}
    >
      {children}
    </V11Frame>
  )
}

export function AppSkeleton({ active, body }: { active: LearnerTab | null; body: keyof typeof BODIES }) {
  return <AppFrameSkeleton active={active}><Waiting className="pg">{BODIES[body]}</Waiting></AppFrameSkeleton>
}

/** A lesson or a quiz: the slim bar, the stage, the title and the forward button. */
export function FocusSkeleton({ body = 'lesson' }: { body?: 'lesson' | 'quiz' }) {
  return (
    <V11Frame
      shell="focus"
      header={<header className="fbar"><div className="fbar-in"><Link href="/dashboard" className="fback"><Ic n="back" />Home</Link><p className="fwhere"><Bone w={180} h={14} /></p></div></header>}
    >
      <Waiting className="pg sk-focus">
        {body === 'lesson'
          ? <><Bone h="auto" style={{ aspectRatio: '16 / 9' }} /><Bone w="60%" h={30} style={{ marginTop: 28 }} /><Bone w="35%" style={{ marginTop: 14 }} /><Bone w={200} h={52} style={{ marginTop: 28 }} /></>
          : <><Title /><div className="stack">{times(4).map((i) => <Bone key={i} h={64} />)}</div><Bone w={200} h={52} style={{ marginTop: 28 }} /></>}
      </Waiting>
    </V11Frame>
  )
}

export async function CheckoutSkeleton({ middle = 'secure' }: { middle?: string }) {
  const brand = await brandNow()
  return (
    <V11Frame shell="focus" header={brand ? <CheckoutBar brand={brand} middle={middle} exit={{ href: '/dashboard', label: 'Close' }} /> : null}>
      <Waiting className="pg">
        <Title />
        <div className="sk-two"><div className="stack"><Bone h={80} /><Bone h={220} /><Bone w={220} h={52} /></div><Bone h={280} /></div>
      </Waiting>
    </V11Frame>
  )
}
