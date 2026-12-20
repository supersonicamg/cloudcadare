import Link from 'next/link'
import { requireAccess } from '@/lib/dal'
import { dateShort } from '@/lib/format'
import { Card, Empty, Who } from '../_components/ui'
import { Ico } from '../_components/icons'
import { ConfirmButton } from '../_components/confirm'
import { StudentsHeader } from '../_components/students-header'
import { revokeAccess } from './actions'
import { GrantForm } from './grant-form'

export const metadata = { title: 'Students' }

const SOURCE: Record<string, string> = { purchase: 'Paid', admin: 'Given by your team', free: 'Joined free', bundle: 'Bundle', subscription: 'Subscription', import: 'Imported', coupon: 'Discount code', trial: 'Trial' }
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function Enrolments({ searchParams }: PageProps<'/[tenant]/admin/enrolments'>) {
  const sp = await searchParams
  const q = (typeof sp.q === 'string' ? sp.q : '').trim().slice(0, 80).replace(/[%,()*\\]/g, '')
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'catalog.courses' }, '/admin/enrolments')

  let query = a.db.from('enrollments')
    .select(`id, status, source, progress_pct, started_at, tenant_members${q ? '!inner' : ''}(display_name, email), courses(title)`)
    .in('status', ['active', 'paused', 'completed']).order('started_at', { ascending: false }).limit(100)
  if (q) query = query.or(`display_name.ilike.%${q}%,email.ilike.%${q}%`, { referencedTable: 'tenant_members' })
  const [courses, rows] = await Promise.all([
    a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title'),
    query,
  ])

  return (
    <>
      <StudentsHeader a={a} current="/admin/enrolments" />

      <div className="stack">
        <Card title="Give a student access" lead="For someone who has already signed up on your website.">
          {courses.data?.length ? <GrantForm courses={courses.data} /> : <p className="tl-empty">Create a course first.</p>}
          <p className="small" style={{ marginTop: 12 }}>Not signed up yet? <Link href="/admin/learner-list" className="link">Approve their email in advance</Link></p>
        </Card>

        <Card title="Students with access">
          <form action="/admin/enrolments" role="search" className="filters">
            <label className="find">
              <Ico n="search" />
              <span className="sr-only">Search by name or email</span>
              <input name="q" defaultValue={q} placeholder="Search by name or email" />
            </label>
            <button className="btn btn-line sm">Search</button>
            {q && <Link href="/admin/enrolments" className="link">Show everyone</Link>}
          </form>
          {rows.data?.length ? (
            <div className="rows" style={{ '--cols': 'minmax(0,1.3fr) minmax(0,1.4fr) auto' } as React.CSSProperties}>
              {rows.data.map((e) => {
                const m = one(e.tenant_members), c = one(e.courses)
                const name = m?.display_name || m?.email?.toString() || 'this student'
                return (
                  <div key={e.id} className="r">
                    <Who name={name} sub={m?.email?.toString()} />
                    <span className="t">{c?.title} · {e.status === 'completed' ? 'Finished' : `${Math.round(Number(e.progress_pct))}% done`} · {SOURCE[e.source] ?? e.source}{e.started_at ? ` · since ${dateShort(e.started_at)}` : ''}</span>
                    <span className="end">
                      <ConfirmButton action={revokeAccess.bind(null, e.id)} label="Remove access" name={`Remove access for ${name}`}
                        yes="Yes, remove access" question={`Stop ${name} from opening ${c?.title ?? 'this course'}?`} />
                    </span>
                  </div>
                )
              })}
            </div>
          ) : <Empty icon="user" title={q ? `No one matches “${q}”` : 'No students yet'}>{!q && 'Students appear here when they pay, join free or you give them access.'}</Empty>}
          {(rows.data?.length ?? 0) === 100 && <p className="small" style={{ marginTop: 12 }}>Showing the newest 100. Search to find someone older.</p>}
        </Card>
      </div>
    </>
  )
}
