'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Ico } from './_components/icons'

/** `match` lists every address of the place; `badge` is a count that needs attention. */
export type NavItem = { href: string; label: string; match: string[]; badge?: number }

const under = (path: string, href: string) => (href === '/admin' ? path === '/admin' : path === href || path.startsWith(`${href}/`))

/** The five links: in the header on wide screens, a row under it on narrow ones. No menu button. */
export function AdminNav({ items, row = false }: { items: NavItem[]; row?: boolean }) {
  const path = usePathname()
  return (
    <nav className={row ? 'linkrow' : 'nav'} aria-label="Admin">
      {items.map((i) => (
        <Link key={i.label} href={i.href} aria-current={i.match.some((m) => under(path, m)) ? 'page' : undefined}>
          {i.label}
          {i.badge ? <span className="cnt">{i.badge > 99 ? '99+' : i.badge}<span className="sr-only"> waiting</span></span> : null}
        </Link>
      ))}
    </nav>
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
    <div ref={root}>
      <button ref={button} type="button" className="me" aria-expanded={open} aria-haspopup="true" onClick={() => setOpenAt(open ? null : path)}>
        <span className="av" aria-hidden="true">{initials}</span>
        <b>{name.split(/\s+/)[0]}</b>
        <Ico n="down" />
        <span className="sr-only">Account menu</span>
      </button>
      {open && (
        <div className="menu">
          <div className="who"><span className="av" aria-hidden="true">{initials}</span><div><b>{name}</b>{email && <span>{email}</span>}</div></div>
          <Link href="/admin/security"><Ico n="shield" />My security</Link>
          <Link href="/"><Ico n="ext" />Open my website</Link>
          <hr />
          <form action="/logout" method="post"><button type="submit" className="item"><Ico n="out" />Log out</button></form>
        </div>
      )}
    </div>
  )
}
