import Link from 'next/link'
import type { ReactNode } from 'react'
import { money } from '@/lib/money'
import { ConfirmButton } from '../../_components/confirm'
import { setCourseStatus } from '../actions'
import { Ico } from '../../_components/icons'
import { minutesText } from './outline'
import { SubmitButton } from '@educore/ui/submit-button'

export interface Sale { status: string; price: number | null; compareAt: number | null; gst: boolean }

/** The right column: is it ready, is it live, what does it cost, and where videos go. */
export function Glance({ id, slug, published, canPublish, manage, stats, months, sale, commerceOn, base, filtered, students, certificate, children }: {
  id: string; slug: string; published: boolean; canPublish: boolean; manage: boolean
  stats: { lessons: number; ready: number; seconds: number }
  months: { id: string; title: string; lessons: number; need: number }[]
  sale: Sale | null; commerceOn: boolean; base: string; filtered: boolean
  students: number | null; certificate: boolean | null; children?: ReactNode
}) {
  const need = stats.lessons - stats.ready
  const pct = stats.lessons ? Math.round((stats.ready / stats.lessons) * 100) : 0
  const selling = sale?.status === 'published' && sale.price !== null

  return (
    <aside aria-label="Course summary" className="stack">
      <div className="pn">
        <h2 className="h3" style={{ marginBottom: 12 }}>{!stats.lessons ? 'No topics yet' : need ? 'Topics with content' : 'Every topic has its content'}</h2>
        {stats.lessons > 0 && (
          <>
            <div className="num" style={{ fontSize: 34 }}>{stats.ready}<small className="of">of {stats.lessons}</small></div>
            <div role="progressbar" aria-label="Topics with content" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="bar" style={{ marginTop: 14 }}>
              <i style={{ width: `${pct}%` }} />
            </div>
          </>
        )}
        {need > 0 && (
          <p className="small" style={{ marginTop: 12 }}>
            {need === 1 ? '1 topic is' : `${need} topics are`} still empty.{' '}
            <Link href={filtered ? base : `${base}?show=empty`} className="link">{filtered ? 'Show all topics' : 'Show only these'}</Link>
          </p>
        )}
      </div>

      <div className="pn">
        <dl className="kv">
          {commerceOn && (
            <div>
              <dt>Price</dt>
              <dd>{selling ? money(sale!.price!) : 'Not on sale'} <Link href={`${base}?tab=price`} className="link" style={{ fontSize: 14, marginLeft: 8 }}>{selling ? 'Change' : 'Set a price'}</Link></dd>
            </div>
          )}
          {students !== null && <div><dt>Students</dt><dd>{students}</dd></div>}
          {certificate !== null && <div><dt>Certificate</dt><dd>{certificate ? 'On' : 'Off'}</dd></div>}
          {stats.seconds > 0 && <div><dt>Video</dt><dd>{minutesText(stats.seconds)}</dd></div>}
        </dl>
        {published ? (
          <>
            <div className="acts-row" style={{ marginTop: 12 }}><Link href={`/courses/${slug}`} className="btn btn-line sm"><Ico n="ext" />See it on the website</Link></div>
            {manage && (
              <div className="acts-row" style={{ marginTop: 6 }}>
                <ConfirmButton action={setCourseStatus.bind(null, id, 'draft')} label="Hide from website" yes="Yes, hide it"
                  question="Hide this course? New people will not see it or be able to buy it." />
              </div>
            )}
          </>
        ) : (
          <>
            <p className="small" style={{ margin: '12px 0' }}>Only your team can see this course. Nobody can join until you publish it.</p>
            {canPublish && <form action={setCourseStatus.bind(null, id, 'published')}><SubmitButton className="btn sm" busyLabel="Publishing…">Publish</SubmitButton></form>}
          </>
        )}
      </div>

      {children}

      {!filtered && months.length > 2 && (
        <nav aria-label="Jump to a month" className="pn jump">
          <h2 className="h3">Jump to</h2>
          <ul className="kv">
            {months.map((m) => (
              <li key={m.id}><a className="link" href={`#month-${m.id}`}>{m.title}</a>{m.need > 0 && <span className="small">{m.need} empty</span>}</li>
            ))}
          </ul>
        </nav>
      )}
    </aside>
  )
}
