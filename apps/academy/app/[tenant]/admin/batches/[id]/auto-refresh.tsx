'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** While something is being copied, the page looks again every few seconds, so nobody has to reload. */
export function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === 'visible') router.refresh() }, seconds * 1000)
    return () => clearInterval(timer)
  }, [router, seconds])
  return null
}
