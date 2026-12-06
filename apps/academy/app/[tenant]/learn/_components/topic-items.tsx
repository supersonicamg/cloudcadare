import Link from 'next/link'
import { ITEM_ICON, ITEM_KIND, type TopicItem } from '@/lib/topic-items'
import { Ic, type IconName } from '../../_components/v11'

/**
 * "In this topic": the topic's video first, then its study material in the order staff set. The one on screen is marked.
 * A tick means opened. Nothing here is required: a topic is done when its video is watched (or by the topic's own rule).
 */
export function TopicItems({ base, hasVideo, videoLabel, videoMeta, videoDone, items, currentItem }: {
  base: string
  hasVideo: boolean
  videoLabel: string
  videoMeta: string | null
  videoDone: boolean
  items: TopicItem[]
  currentItem: string | null
}) {
  if (!hasVideo && items.length === 0) return null
  const opened = items.filter((i) => i.opened).length
  return (
    <section className="tpi" aria-labelledby="tpi-h">
      <div className="tpi-h">
        <h2 className="t-card" id="tpi-h">In this topic</h2>
        {items.length > 0 && <p className="t-label">{opened} of {items.length} study {items.length === 1 ? 'item' : 'items'} opened</p>}
      </div>
      <ol className="tpi-l">
        {hasVideo && (
          <li>
            <Link href={base} className={`tpi-r${currentItem === null ? ' cur' : ''}`} aria-current={currentItem === null ? 'page' : undefined} scroll={false}>
              <span className="ti"><Ic n="video" /></span>
              <span className="tx"><b>{videoLabel}</b><span>{[videoMeta, videoDone ? 'watched' : null].filter(Boolean).join(' · ') || 'The lesson'}</span></span>
              {videoDone && <span className="ok" aria-hidden="true"><Ic n="check" s /></span>}
            </Link>
          </li>
        )}
        {items.map((i) => (
          <li key={i.id}>
            <Link href={`${base}?item=${i.id}`} className={`tpi-r${currentItem === i.id ? ' cur' : ''}`} aria-current={currentItem === i.id ? 'page' : undefined} scroll={false}>
              <span className="ti"><Ic n={ITEM_ICON[i.kind] as IconName} /></span>
              <span className="tx"><b>{i.title}</b><span>{ITEM_KIND[i.kind]}{i.opened ? ' · opened' : ''}</span></span>
              {i.opened && <span className="ok" aria-hidden="true"><Ic n="check" s /></span>}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
