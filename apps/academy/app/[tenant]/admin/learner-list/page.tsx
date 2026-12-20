import Link from 'next/link'
import { requireAccess } from '@/lib/dal'
import { dateLong, dateShort } from '@/lib/format'
import { Card, Chip, Who, type ChipTone } from '../_components/ui'
import { Ico } from '../_components/icons'
import { ConfirmButton } from '../_components/confirm'
import { StudentsHeader } from '../_components/students-header'
import { AddForm } from './add-form'
import { extendEntry, removeFromList } from './actions'
import { SubmitButton } from '@educore/ui/submit-button'

export const metadata = { title: 'Students' }

/* The email list (whitelist): who already has access, so they can join without paying once they confirm their email. */

const PAGE = 25
const TABS = [['waiting', 'Not joined yet'], ['claimed', 'Joined'], ['expired', 'Expired'], ['all', 'All']] as const
const STATUS: Record<string, [ChipTone, string]> = { waiting: ['warn', 'Not joined yet'], claimed: ['ok', 'Joined'], expired: ['quiet', 'Expired'], removed: ['quiet', 'Removed'] }
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function LearnerList(props: PageProps<'/[tenant]/admin/learner-list'>) {
  const sp = await props.searchParams
  const tab = TABS.find(([k]) => k === sp.status)?.[0] ?? 'waiting'
  const q = (typeof sp.q === 'string' ? sp.q : '').trim().slice(0, 80).replace(/[%,()*\\]/g, '')
  const page = Math.max(1, Number.parseInt(typeof sp.page === 'string' ? sp.page : '1', 10) || 1)
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'catalog.courses' }, '/admin/learner-list')

  const count = (status?: string) => {
    let c = a.db.from('access_whitelist').select('id', { count: 'exact', head: true })
    c = status ? c.eq('status', status) : c.neq('status', 'removed')
    return c
  }
  let list = a.db.from('access_whitelist')
    .select('id, email_norm, full_name, status, expires_at, claimed_at, batches(name), courses(title)', { count: 'exact' })
    .order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1)
  list = tab === 'all' ? list.neq('status', 'removed') : list.eq('status', tab)
  if (q) list = list.or(`email_norm.ilike.%${q}%,full_name.ilike.%${q}%`)

  const [rows, nWaiting, nClaimed, nExpired, nAll, courses, batches] = await Promise.all([
    list, count('waiting'), count('claimed'), count('expired'), count(),
    a.db.from('courses').select('id, title').is('deleted_at', null).order('title'),
    a.db.from('batches').select('id, name, batch_courses(courses(title))').in('status', ['upcoming', 'enrolling', 'ongoing']).order('start_date', { ascending: false }).limit(50),
  ])
  const counts = { waiting: nWaiting.count ?? 0, claimed: nClaimed.count ?? 0, expired: nExpired.count ?? 0, all: nAll.count ?? 0 }
  const total = rows.count ?? 0
  const href = (over: Record<string, string | number | null>) => {
    const p = new URLSearchParams()
    const base: Record<string, string | number | null> = { status: tab === 'waiting' ? null : tab, q: q || null, page: null, ...over }
    for (const [k, v] of Object.entries(base)) if (v !== null && v !== '') p.set(k, String(v))
    const s = p.toString()
    return `/admin/learner-list${s ? `?${s}` : ''}`
  }

  return (
    <>
      <StudentsHeader a={a} current="/admin/learner-list" />
      <p className="lead" style={{ marginBottom: 18 }}>Add the emails of people who already paid you. We email them a link to sign up, and their course opens without paying again.</p>

      <div className="cols c2">
        <section aria-labelledby="ll-h" className="pn">
          <h2 id="ll-h" className="sr-only">People on the list</h2>
          <div className="filters">
            <nav aria-label="Filter the list" className="tray">
              {TABS.map(([k, label]) => (
                <Link key={k} href={href({ status: k === 'waiting' ? null : k })} aria-current={tab === k ? 'true' : undefined}>
                  {label} <span className="n">{counts[k]}</span>
                </Link>
              ))}
            </nav>
          </div>

          <form action="/admin/learner-list" role="search" className="filters">
            {tab !== 'waiting' && <input type="hidden" name="status" value={tab} />}
            <label className="find">
              <Ico n="search" />
              <span className="sr-only">Search by email or name</span>
              <input name="q" defaultValue={q} placeholder="Search by email or name" />
            </label>
            <button className="btn btn-line sm">Search</button>
          </form>

          {rows.data?.length ? (
            <div className="rows" style={{ '--cols': 'minmax(0,1.4fr) minmax(0,1fr) auto' } as React.CSSProperties}>
              {rows.data.map((r) => {
                const [tone, word] = STATUS[r.status] ?? (['quiet', r.status] as [ChipTone, string])
                const batch = one(r.batches)
                return (
                  <div key={r.id} className="r">
                    <Who name={r.full_name || r.email_norm} sub={r.full_name ? r.email_norm : undefined} />
                    <span className="t">{r.expires_at ? `Access until ${dateLong(r.expires_at)}` : 'No end date'}{batch?.name ? ` · ${batch.name}` : ''}</span>
                    <span className="end">
                      <Chip tone={tone}>{word}{r.status === 'claimed' && r.claimed_at ? ` ${dateShort(r.claimed_at)}` : ''}</Chip>
                      {r.status === 'waiting' && (
                        <ConfirmButton action={removeFromList.bind(null, r.id)} label="Remove" name={`Remove ${r.email_norm}`} yes="Yes, remove" question={`Take ${r.email_norm} off the list?`} />
                      )}
                      {r.status === 'expired' && (
                        <form action={extendEntry.bind(null, r.id)} className="add-row">
                          <label className="sr-only" htmlFor={`x-${r.id}`}>New end date for {r.email_norm}</label>
                          <input id={`x-${r.id}`} name="until" type="date" required className="in-t sm" style={{ width: 170 }} />
                          <SubmitButton className="link">Extend</SubmitButton>
                        </form>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="empty-row">{q ? `No one matches “${q}”.` : tab === 'waiting' ? 'No one is waiting. Add emails with the form.' : 'Nothing here yet.'}</p>
          )}

          {total > PAGE && (
            <nav aria-label="Pages" className="acts-row" style={{ justifyContent: 'space-between', paddingTop: 16 }}>
              <p className="small">Showing {(page - 1) * PAGE + 1} to {Math.min(page * PAGE, total)} of {total}</p>
              <span className="acts-row">
                {page > 1 && <Link href={href({ page: page - 1 })} className="btn btn-line sm">Previous</Link>}
                {page * PAGE < total && <Link href={href({ page: page + 1 })} className="btn btn-line sm">Next</Link>}
              </span>
            </nav>
          )}
        </section>

        <Card title="Add emails">
          {courses.data?.length
            ? <AddForm courses={courses.data.map((c) => ({ id: c.id, label: c.title }))} batches={(batches.data ?? []).map((b) => ({ id: b.id, label: [b.name, one(one(b.batch_courses)?.courses ?? null)?.title].filter(Boolean).join(' · ') }))} />
            : <p className="tl-empty">Create a course first, then add emails to it.</p>}
        </Card>
      </div>
    </>
  )
}
