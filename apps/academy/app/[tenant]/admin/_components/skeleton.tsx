// What staff see the moment they press a link, until the page arrives (each admin loading.tsx, and the layout while it
// first checks who is signed in). Same shapes as ui.tsx: a title, then white cards.

const times = (n: number) => Array.from({ length: n }, (_, i) => i)

function Bone({ className }: { className: string }) {
  return <span aria-hidden="true" className={`block max-w-full animate-pulse rounded-lg bg-border ${className}`} />
}

export function AdminPageSkeleton() {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">Loading…</p>
      <Bone className="h-9 w-64" />
      <Bone className="mt-4 mb-8 h-5 w-96" />
      <div className="grid gap-5">
        {times(2).map((card) => (
          <div key={card} className="rounded-[20px] bg-white p-5 ring-1 ring-border sm:p-6">
            <Bone className="mb-6 h-6 w-44" />
            <div className="divide-y divide-border border-y border-border">
              {times(card ? 2 : 4).map((row) => (
                <div key={row} className="flex items-center gap-4 py-4">
                  <Bone className="size-10 shrink-0" />
                  <div className="grid min-w-0 flex-1 gap-2"><Bone className="h-4 w-1/2" /><Bone className="h-3 w-1/3" /></div>
                  <Bone className="h-4 w-16" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The side list (a top bar on narrow screens) and the page beside it. */
export function AdminShellSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-muted lg:flex-row">
      <div className="flex h-16 items-center justify-between border-b border-border bg-white px-4 lg:hidden"><Bone className="h-5 w-36" /><Bone className="h-11 w-24" /></div>
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 border-r border-border bg-white px-4 py-6 lg:block">
        <div className="px-3.5"><Bone className="h-6 w-40" /><Bone className="mt-2 mb-8 h-3 w-16" /></div>
        <div className="grid gap-6 px-3.5">{times(6).map((i) => <div key={i} className="flex items-center gap-3"><Bone className="size-[22px] shrink-0" /><Bone className="h-4 w-36" /></div>)}</div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-5xl"><AdminPageSkeleton /></div>
      </main>
    </div>
  )
}
