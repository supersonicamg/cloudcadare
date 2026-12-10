'use client'

import { ErrorScreen } from './_components/error-screen'

/** Any page of an academy that fails. */
export default function Error({ error }: { error: unknown }) {
  return <ErrorScreen error={error} />
}
