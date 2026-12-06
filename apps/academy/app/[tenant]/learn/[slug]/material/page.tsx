import { redirect } from 'next/navigation'

// The old address of the topic list. Kept so bookmarks and links in old emails still work.
export default async function Material({ params, searchParams }: PageProps<'/[tenant]/learn/[slug]/material'>) {
  const { slug } = await params
  const sp = await searchParams
  const qs = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : []))).toString()
  redirect(`/learn/${slug}/topics${qs ? `?${qs}` : ''}`)
}
