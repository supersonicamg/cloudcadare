import type { ItemKind } from '@/lib/topic-items'
import type { IconName } from '../../_components/v11'

/*
 * How one piece of study material is named on screen. Staff already title slide decks "Slides: Amazon S3", so that prefix
 * says what a file is: the label becomes "Slides" and the title loses the prefix. Everything else is named by its kind.
 * Pure, so the page (server) and the workspace (client) can both use it.
 */

const KIND_LABEL: Record<ItemKind, string> = { pdf: 'Document', image: 'Picture', article: 'Reading', link: 'Link', lab: 'Lab', recording: 'Class recording', download: 'File' }
const KIND_ICON: Record<ItemKind, IconName> = { pdf: 'doc', image: 'image', article: 'read', link: 'ext', lab: 'lab', recording: 'live', download: 'down' }

export interface ItemLabel { label: string; title: string; icon: IconName; slides: boolean }

export function itemLabel(kind: ItemKind, rawTitle: string): ItemLabel {
  const m = /^slides?\s*[:\-–]\s*(.+)$/i.exec(rawTitle.trim())
  if (m && (kind === 'pdf' || kind === 'image' || kind === 'download')) return { label: 'Slides', title: m[1]!.trim(), icon: 'slides', slides: true }
  return { label: KIND_LABEL[kind], title: rawTitle.trim(), icon: KIND_ICON[kind], slides: false }
}
