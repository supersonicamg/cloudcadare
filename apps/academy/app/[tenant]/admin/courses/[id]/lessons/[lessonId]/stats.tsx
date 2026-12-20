import { stopBuckets } from '@educore/core/reports'
import { Card } from '../../../../_components/ui'
import { Ico } from '../../../../_components/icons'

/** "How students do with it": who finished, how much was watched, and where the others stopped. */
export function TopicStats({ finished, of, watched, stops, seconds }: {
  finished: number; of: number; watched: number | null
  /** Seconds into the video, for each student who opened it and has not finished. */
  stops: number[]; seconds: number | null
}) {
  const weak = of > 0 && watched !== null && finished / of < 0.6
  const buckets = seconds ? stopBuckets(stops.filter((p) => p > 0), seconds) : null
  const most = Math.max(1, ...(buckets ?? []).map((b) => b.count))
  const total = (buckets ?? []).reduce((n, b) => n + b.count, 0)
  const peak = buckets?.find((b) => b.count === most && b.count >= 3 && b.count >= total * 0.4)
  return (
    <Card title="How students do with it">
      {of === 0 ? <p className="tl-empty">Nobody has been sent this topic yet.</p> : (
        <>
          <dl className="nums two">
            <div><dt className="label">Finished</dt><dd className="num" style={weak ? { color: 'var(--warn)' } : undefined}>{finished}<small>of {of}</small></dd></div>
            <div><dt className="label">Watched on average</dt><dd className="num">{watched === null ? '–' : <>{watched}<small>%</small></>}</dd></div>
          </dl>
          {buckets && total > 0 && (
            <>
              <h3 className="h3" style={{ margin: '22px 0 4px', fontSize: 16 }}>Where the others stopped</h3>
              <p className="small" style={{ marginBottom: 6 }}>{total} {total === 1 ? 'student' : 'students'} did not finish. Minutes into the video:</p>
              <div className="vbars" style={{ '--n': buckets.length, height: 130 } as React.CSSProperties} role="img" aria-label={buckets.map((b) => `${b.label} minutes: ${b.count}`).join(', ')}>
                {buckets.map((b, i) => (
                  <div key={b.label} className={`b${b.count === 0 ? ' zero' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                    <span>{b.count}</span><i style={{ height: `${Math.round((b.count / most) * 80)}%`, ...(b === peak ? { background: 'var(--warn)' } : null) }} />
                  </div>
                ))}
              </div>
              <div className="vlab" style={{ '--n': buckets.length } as React.CSSProperties} aria-hidden="true">{buckets.map((b) => <span key={b.label}>{b.label}</span>)}</div>
              {peak && <div className="note-line warn-line" style={{ marginTop: 16 }}><Ico n="alert" /><span>{peak.count} students stopped at minute {peak.label}. Watch that part and see if something there is hard to follow.</span></div>}
            </>
          )}
        </>
      )}
    </Card>
  )
}
