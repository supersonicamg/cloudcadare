import { requireAccess } from '@/lib/dal'
import { Card, PageHeader, Tabs } from '../../_components/ui'
import { AddForm } from './add-form'

export const metadata = { title: 'Add students' }

/* One place to let someone in, whether or not they have signed up yet. */
export default async function AddStudents({ searchParams }: PageProps<'/[tenant]/admin/students/add'>) {
  const { email } = await searchParams
  const a = await requireAccess({ permission: 'enrollment.manage', feature: 'catalog.courses' }, '/admin/students/add')
  const [courses, batches, waiting] = await Promise.all([
    a.db.from('courses').select('id, title').is('deleted_at', null).neq('status', 'archived').order('title'),
    a.db.from('batches').select('id, name, batch_courses(course_id)').in('status', ['upcoming', 'enrolling', 'ongoing']).order('start_date', { ascending: false }).limit(50),
    a.db.from('access_whitelist').select('id', { count: 'exact', head: true }).eq('status', 'waiting'),
  ])
  if (courses.error) throw new Error('Courses could not be read')

  return (
    <>
      <PageHeader title="Add students" lead="Give people a course: for those who paid you directly, joined by phone or WhatsApp, or are on your team’s list." />
      <Tabs label="Add students" current="/admin/students/add" items={[
        { href: '/admin/students/add', label: 'Add students' },
        { href: '/admin/students/invites', label: 'Invited, not joined', badge: waiting.count || undefined },
      ]} />
      <Card className="narrow">
        {courses.data.length
          ? <AddForm email={typeof email === 'string' ? email.slice(0, 254) : ''} courses={courses.data.map((c) => ({ id: c.id, label: c.title }))}
              batches={(batches.data ?? []).map((b) => ({ id: b.id, label: b.name, courseIds: b.batch_courses.map((l) => l.course_id) }))} />
          : <p className="tl-empty">Create a course first, then add students to it.</p>}
      </Card>
    </>
  )
}
