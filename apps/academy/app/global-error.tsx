'use client'

import { ErrorScreen } from './[tenant]/_components/error-screen'
import './globals.css'

/** When the layout itself fails, so there is no page around the error: this brings its own <html>. */
export default function GlobalError({ error }: { error: unknown }) {
  return (
    <html lang="en">
      <body>
        <title>This page did not load</title>
        <ErrorScreen error={error} />
      </body>
    </html>
  )
}
