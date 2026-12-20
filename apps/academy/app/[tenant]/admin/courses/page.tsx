import Link from 'next/link'
import { can, requireAccess } from '@/lib/dal'
import { Chip, Empty, PageHeader } from '../_components/ui'
import { Ico } from '../_components/icons'
import { CreateCourseForm } from './forms'

export const metadata = { title: 'Courses' }

const STATUS: Record<string, string> = { draft: 'Draft', review: 'In review', published: 'On the website', archived: 'Archived' }

export default async function AdminCourses({ searchParams }: PageProps<'/[tenant]/admin/courses'>) {
  const a = await requireAccess({ permission: 'course.view_all', feature: 'catalog.courses' }, '/admin/courses')
  const archived = (await searchParams).status === 'archived'
  let query = a.db.from('courses').select('id, title, status, lesson_count').is('deleted_at', null).order('updated_at', { ascending: false }).limit(100)
  query = archived ? query.eq('status', 'archived') : query.neq('status', 'archived')
  const { data: courses } = await query

  return (
    <>
      <PageHeader title={archived ? 'Old courses' : 'Courses'} lead={archived ? 'Courses you have put away.' : 'Choose a course to add videos and topics to it.'}
        back={archived ? { href: '/admin/courses', label: 'Current courses' } : undefined} />

      <div className="stack">
        <div className="pn">
          {courses?.length ? (
            <div className="todo">
              {courses.map((c) => (
                <Link key={c.id} href={`/admin/courses/${c.id}`}>
                  <span className="ti"><Ico n="book" /></span>
                  <span>
                    <b>{c.title}</b>
                    <span className="s">{c.lesson_count === 1 ? '1 topic' : `${c.lesson_count} topics`}</span>
                  </span>
                  <span className="acts-row">
                    <Chip tone={c.status === 'published' ? 'ok' : 'quiet'} dot>{STATUS[c.status] ?? c.status}</Chip>
                    <Ico n="right" className="go" />
                  </span>
                </Link>
              ))}
            </div>
          ) : <Empty icon="book" title={archived ? 'No old courses' : 'No course yet'}>{!archived && 'Add your first course below. Nobody sees it until you publish it.'}</Empty>}
        </div>

        {!archived && can(a, 'course.manage') && (
          <div className="pn">
            <details className="disc" open={!courses?.length}>
              <summary><Ico n="down" />Add a new course</summary>
              <div style={{ marginTop: 16 }}><CreateCourseForm /></div>
            </details>
          </div>
        )}
        {!archived && <p><Link href="/admin/courses?status=archived" className="link">Show old courses</Link></p>}
      </div>
    </>
  )
}
