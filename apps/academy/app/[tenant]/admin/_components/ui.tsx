import { Fragment, type ReactNode } from 'react'
import Link from 'next/link'
import { Ico, type AdminIcon } from './icons'

// The admin's building blocks (plan/mockups/admin-v19.html): one title per page, white panels, at most one filled
// button in view.

export function Crumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumb">
      {items.map((c, i) => (
        <Fragment key={c.label}>
          {i > 0 && <Ico n="right" className="sep" />}
          {c.href ? <Link href={c.href}>{c.label}</Link> : <span>{c.label}</span>}
        </Fragment>
      ))}
    </nav>
  )
}

export function PageHeader({ title, lead, back, crumbs, children }: {
  title: string; lead?: ReactNode; back?: { href: string; label: string }; crumbs?: { label: string; href?: string }[]; children?: ReactNode
}) {
  return (
    <>
      {(crumbs ?? (back ? [back] : null)) && <Crumbs items={crumbs ?? [back!]} />}
      <div className="pt">
        <div>
          <h1 className="h1">{title}</h1>
          {lead && <div className="lead">{lead}</div>}
        </div>
        {children && <div className="acts-row">{children}</div>}
      </div>
    </>
  )
}

export function Card({ title, lead, aside, children, className = '', id }: {
  title?: ReactNode; lead?: ReactNode; aside?: ReactNode; children?: ReactNode; className?: string; id?: string
}) {
  return (
    <section id={id} className={`pn ${className}`}>
      {(title || aside) && (
        <div className="pn-h">
          <div>{title && <h2 className="h2">{title}</h2>}{lead && <p className="lead">{lead}</p>}</div>
          {aside}
        </div>
      )}
      {children}
    </section>
  )
}

/** The pages of one place, in one tray. `badge` is a count that needs attention. */
export function Tabs({ label, current, items }: { label: string; current: string; items: { href: string; label: string; badge?: number }[] }) {
  if (items.length < 2) return null
  return (
    <div className="tray-row">
      <nav aria-label={label} className="tray">
        {items.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.href === current ? 'true' : undefined}>
            {t.label}
            {t.badge ? <span className="n">{t.badge}</span> : null}
          </Link>
        ))}
      </nav>
    </div>
  )
}

export interface Figure { label: string; value: ReactNode; unit?: ReactNode; sub?: ReactNode; warn?: boolean }

/** A strip of big numbers in one panel. */
export function Nums({ items }: { items: Figure[] }) {
  return (
    <div className="pn">
      <dl className={`nums${items.length === 3 ? ' n3' : items.length >= 5 ? ' n5' : ''}`}>
        {items.map((f) => (
          <div key={f.label}>
            <dt className="label">{f.label}</dt>
            <dd className="num" style={f.warn ? { color: 'var(--warn)' } : undefined}>{f.value}{f.unit && <small>{f.unit}</small>}</dd>
            {f.sub && <dd className="sub">{f.sub}</dd>}
          </div>
        ))}
      </dl>
    </div>
  )
}

export type ChipTone = 'ok' | 'on' | 'warn' | 'hot' | 'quiet'
export function Chip({ tone, dot, children }: { tone?: ChipTone; dot?: boolean; children: ReactNode }) {
  return <span className={`chip${tone ? ` ${tone}` : ''}`}>{dot && <i />}{children}</span>
}

export function Bar({ pct, low }: { pct: number; low?: boolean }) {
  return <div className={`bar${low ? ' low' : ''}`}><i style={{ width: `${pct}%`, ...(low ? { background: 'var(--warn)' } : null) }} /></div>
}

export const initials = (name: string) => name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

export function Who({ name, sub, icon }: { name: ReactNode; sub?: ReactNode; icon?: AdminIcon }) {
  return (
    <div className="who">
      <span className="av" aria-hidden="true">{icon ? <Ico n={icon} /> : initials(typeof name === 'string' ? name : '?')}</span>
      <div><b>{name}</b>{sub && <span>{sub}</span>}</div>
    </div>
  )
}

export function Empty({ icon = 'info', title, children }: { icon?: AdminIcon; title: string; children?: ReactNode }) {
  return (
    <div className="empty-st">
      <span className="ti"><Ico n={icon} /></span>
      <h2 className="h2">{title}</h2>
      {children && <div className="lead">{children}</div>}
    </div>
  )
}

export function Field({ id, label, hint, optional, children }: { id: string; label: string; hint?: ReactNode; optional?: boolean; children: ReactNode }) {
  return (
    <div className="fld" style={{ alignContent: 'start' }}>
      <label htmlFor={id}>{label}{optional && <span className="hint">Optional</span>}</label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  )
}

/** A yes/no setting with its explanation, as a switch. */
export function Check({ name, defaultChecked, title, hint, form }: { name: string; defaultChecked?: boolean; title: string; hint?: string; form?: string }) {
  return (
    <label className="sw">
      <span style={{ display: 'block' }}><b>{title}</b>{hint && <span style={{ display: 'block' }}>{hint}</span>}</span>
      <input type="checkbox" role="switch" name={name} form={form} defaultChecked={defaultChecked} />
    </label>
  )
}

/** The result of the last press, said where it happened. */
export function Msg({ tone, children }: { tone: 'ok' | 'bad' | 'info'; children: ReactNode }) {
  return <p role={tone === 'bad' ? 'alert' : 'status'} className={`msg ${tone}`}>{children}</p>
}
