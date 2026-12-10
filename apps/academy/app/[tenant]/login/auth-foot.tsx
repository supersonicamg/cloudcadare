import type { ReactNode } from 'react'

/** The foot of a sign-in card: the way to the other form. Its own file, so client forms can use it too. */
export function AuthFoot({ children }: { children: ReactNode }) {
  return <div className="au-foot">{children}</div>
}
