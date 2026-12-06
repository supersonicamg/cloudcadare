'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { markItemOpened } from '../actions'

/** Renders nothing. When a piece of study material is on screen it records "opened" once, then refreshes the tick in the list. */
export function MarkOpened({ resourceId, already }: { resourceId: string; already: boolean }) {
  const router = useRouter()
  useEffect(() => {
    if (already) return
    let live = true
    void markItemOpened(resourceId).then(() => { if (live) router.refresh() })
    return () => { live = false }
  }, [resourceId, already, router])
  return null
}
