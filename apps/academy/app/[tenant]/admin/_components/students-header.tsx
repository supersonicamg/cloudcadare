import type { ReactNode } from 'react'
import type { Access } from '@/lib/dal'
import { PageHeader, Tabs } from './ui'
import { studentPages } from './sections'

/** The title and tray shared by the pages under Students. `children` is the page's one filled button, if it has one. */
export function StudentsHeader({ a, current, children }: { a: Access; current: string; children?: ReactNode }) {
  return (
    <>
      <PageHeader title="Students" lead="Who is learning, who needs a message, and who has access.">{children}</PageHeader>
      <Tabs label="Students" current={current} items={studentPages(a)} />
    </>
  )
}
