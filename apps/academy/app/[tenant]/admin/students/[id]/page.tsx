import { redirect } from 'next/navigation'

/* A student is a panel over the list (plan/20 §6). This keeps the old address, and links in old emails, working. */
export default async function OneStudent({ params }: PageProps<'/[tenant]/admin/students/[id]'>) {
  const { id } = await params
  redirect(`/admin/students?s=${encodeURIComponent(id)}`)
}
