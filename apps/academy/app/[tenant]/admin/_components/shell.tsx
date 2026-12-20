'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Ico, type AdminIcon } from './icons'
import { searchAdmin, type Hit } from './search-actions'
import type { NavGroup, NavLink } from './sections'

/** The menu entry the address belongs to: the longest address it starts with, so a sub page lights its place. */
function currentOf(path: string, groups: NavGroup[]) {
  let best = '', length = 0
  for (const g of groups) for (const i of g.items) {
    if (i.menu === false) continue
    for (const at of [i.href, ...(i.under ?? [])]) {
      const under = at === '/admin' ? path === '/admin' : path === at || path.startsWith(`${at}/`)
      if (under && at.length > length) { best = i.href; length = at.length }
    }
  }
  // With one course the menu points straight at it; the course list still belongs to that entry.
  if (!best && path.startsWith('/admin/courses')) best = groups.flatMap((g) => g.items).find((i) => i.href.startsWith('/admin/courses'))?.href ?? ''
  return best
}

/** Every page, grouped by the job. The same list in the sidebar and in the menu on a small screen. */
export function SideNav({ groups, onPick }: { groups: NavGroup[]; onPick?: () => void }) {
  const current = currentOf(usePathname(), groups)
  return (
    <nav aria-label="Admin" className="side-nav">
      {groups.filter((g) => g.items.some((i) => i.menu !== false)).map((g) => (
        <div key={g.title ?? 'top'} className="side-g">
          {g.title && <p>{g.title}</p>}
          <ul>
            {g.items.filter((i) => i.menu !== false).map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={current === i.href ? 'page' : undefined} onClick={onPick}>
                  <Ico n={i.icon} />
                  <span>{i.label}</span>
                  {i.badge ? <b className="cnt">{i.badge > 99 ? '99+' : i.badge}<span className="sr-only"> waiting</span></b> : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function MobileMenu({ groups, brand }: { groups: NavGroup[]; brand: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  const close = () => box.current?.close()
  const waiting = groups.flatMap((g) => g.items).some((i) => i.badge)
  return (
    <>
      <button type="button" className="menu-b" aria-haspopup="dialog" onClick={() => box.current?.showModal()}>
        <Ico n="menu" /><span>Menu</span>{waiting && <i aria-hidden="true" />}
      </button>
      <dialog ref={box} className="drawer" aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
        <div className="drawer-in">
          <div className="drawer-h">
            {brand}
            <button type="button" className="ibtn" aria-label="Close the menu" onClick={close} autoFocus><Ico n="close" /></button>
          </div>
          <SideNav groups={groups} onPick={close} />
        </div>
      </dialog>
    </>
  )
}

interface Entry { href: string; label: string; note?: string; icon: AdminIcon; group: string }

const matches = (i: NavLink, q: string) => `${i.label} ${i.words ?? ''}`.toLowerCase().includes(q)

/** "Search or jump to": pages and tasks at once, then people, courses and orders as they are found. Ctrl K or /. */
export function SearchBox({ groups, actions }: { groups: NavGroup[]; actions: NavLink[] }) {
  const router = useRouter()
  const box = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<{ q: string; hits: Hit[] }>({ q: '', hits: [] })
  const [at, setAt] = useState(0)

  const open = () => { setQ(''); setAt(0); box.current?.showModal() }
  const close = () => box.current?.close()

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))
      if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)) {
        e.preventDefault()
        if (!box.current?.open) { setQ(''); setAt(0); box.current?.showModal() }
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  const term = q.trim().toLowerCase()
  useEffect(() => {
    if (term.length < 2) return
    let live = true
    const wait = setTimeout(() => {
      searchAdmin(term).then((hits) => { if (live) setFound({ q: term, hits }) }).catch(() => { if (live) setFound({ q: term, hits: [] }) })
    }, 250)
    return () => { live = false; clearTimeout(wait) }
  }, [term])

  // With nothing typed only the menu's places are listed; typing also finds the pages inside them.
  const pages = groups.flatMap((g) => g.items.map((i) => ({ ...i, note: undefined as string | undefined }))).filter((i) => term || i.menu !== false)
  const entries: Entry[] = [
    ...actions.filter((i) => !term || matches(i, term)).map((i) => ({ href: i.href, label: i.label, icon: i.icon, group: 'Do' })),
    ...pages.filter((i) => !term || matches(i, term)).map((i) => ({ href: i.href, label: i.label, note: i.note, icon: i.icon, group: 'Go to' })),
    ...(term.length >= 2 && found.q === term ? found.hits : []),
  ]
  const active = Math.min(at, Math.max(0, entries.length - 1))
  const searching = term.length >= 2 && found.q !== term

  const go = (e: Entry) => { close(); router.push(e.href) }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + entries.length) % Math.max(1, entries.length)
      setAt(next)
      list.current?.querySelector(`#hit-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const hit = entries[active]
      if (hit) go(hit)
    }
  }

  return (
    <>
      <button type="button" className="search-b" aria-haspopup="dialog" onClick={open}>
        <Ico n="search" /><span>Search or jump to…</span><kbd aria-hidden="true">Ctrl K</kbd>
      </button>
      <dialog ref={box} className="palette" aria-label="Search or jump to" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
        <div className="palette-in">
          <div className="palette-h">
            <Ico n="search" />
            <input type="text" value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }} onKeyDown={onKey} autoFocus
              placeholder="A page, a student, a topic or an order number" aria-label="Search or jump to"
              role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant={entries.length ? `hit-${active}` : undefined} autoComplete="off" />
            <button type="button" className="ibtn" aria-label="Close search" onClick={close}><Ico n="close" /></button>
          </div>
          <div className="palette-l" ref={list} id="hits" role="listbox" aria-label="Results">
            {entries.map((e, i) => (
              <div key={`${e.group}-${e.href}-${e.label}`} role="presentation">
                {entries[i - 1]?.group !== e.group && <p className="palette-g" role="presentation">{e.group}</p>}
                <div id={`hit-${i}`} role="option" aria-selected={i === active} className="palette-i" onMouseMove={() => setAt(i)} onClick={() => go(e)}>
                  <Ico n={e.icon} />
                  <span>{e.label}</span>
                  {e.note && <small>{e.note}</small>}
                </div>
              </div>
            ))}
          </div>
          <p className="palette-f" role="status">{searching ? 'Searching…' : entries.length ? '' : 'Nothing matches. Try a name, an email or an order number.'}</p>
        </div>
      </dialog>
    </>
  )
}

export function AvatarMenu({ name, email, initials }: { name: string; email?: string; initials: string }) {
  // Open for the page it was opened on, so any navigation closes it.
  const path = usePathname()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === path
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpenAt(null) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpenAt(null); button.current?.focus() } }
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [open])

  return (
    <div ref={root} style={{ position: 'relative' }}>
      <button ref={button} type="button" className="me" aria-expanded={open} aria-haspopup="true" onClick={() => setOpenAt(open ? null : path)}>
        <span className="av" aria-hidden="true">{initials}</span>
        <b>{name.split(/\s+/)[0]}</b>
        <Ico n="down" />
        <span className="sr-only">Account menu</span>
      </button>
      {open && (
        <div className="menu">
          <div className="who"><span className="av" aria-hidden="true">{initials}</span><div><b>{name}</b>{email && <span>{email}</span>}</div></div>
          <Link href="/admin/security"><Ico n="shield" />My account</Link>
          <Link href="/dashboard"><Ico n="book" />My own courses</Link>
          <Link href="/"><Ico n="ext" />Open my website</Link>
          <hr />
          <form action="/logout" method="post"><button type="submit" className="item"><Ico n="out" />Log out</button></form>
        </div>
      )}
    </div>
  )
}
