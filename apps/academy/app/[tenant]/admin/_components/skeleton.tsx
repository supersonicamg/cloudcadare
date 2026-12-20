// What staff see the moment they press a link, until the page arrives (each admin loading.tsx, and the layout while it
// first checks who is signed in). Same shapes as ui.tsx: a title, then white panels.

const times = (n: number) => Array.from({ length: n }, (_, i) => i)

function Bone({ w, h = 16, className = '' }: { w: number | string; h?: number; className?: string }) {
  return <span aria-hidden="true" className={`block max-w-full animate-pulse rounded-lg ${className}`} style={{ width: w, height: h, background: '#E3E8F3' }} />
}

export function AdminPageSkeleton() {
  return (
    <div aria-busy="true" className="stack">
      <p role="status" className="sr-only">Loading…</p>
      <div className="stack" style={{ gap: 14 }}><Bone w={260} h={36} /><Bone w={420} h={20} /></div>
      {times(2).map((card) => (
        <div key={card} className="pn">
          <Bone w={180} h={24} className="mb-6" />
          <div className="kv">
            {times(card ? 2 : 4).map((row) => (
              <div key={row}>
                <Bone w="45%" />
                <Bone w={70} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** The sidebar, the top bar and the page under them. */
export function AdminShellSkeleton() {
  return (
    <div className="flex min-h-screen" style={{ background: '#F4F6FA' }}>
      <div className="hidden w-[264px] shrink-0 flex-col gap-5 border-r bg-white p-6 lg:flex" style={{ borderColor: '#DFE3EC' }}>
        <Bone w={170} h={32} />
        {times(9).map((i) => <Bone key={i} w={i % 3 ? 160 : 90} />)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex h-[68px] items-center gap-4 border-b bg-white px-6" style={{ borderColor: '#DFE3EC' }}><Bone w={320} h={36} /></div>
        <div aria-hidden="true" className="mx-auto grid max-w-[1360px] gap-5 px-4 py-8 sm:px-10">
          <Bone w={260} h={36} />
          <div className="h-48 rounded-[20px] border bg-white" style={{ borderColor: '#DFE3EC' }} />
        </div>
      </div>
    </div>
  )
}
