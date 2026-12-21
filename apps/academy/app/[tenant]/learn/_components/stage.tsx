'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Note, NoteKind } from '@/lib/notes'
import { deleteNote, saveNote } from '../notes-actions'
import { markItemOpened } from '../actions'

/**
 * What a lesson page shares between its parts: the player (which knows the time), the notes (which stamp notes with it),
 * the markers under the video and the PDF frame (which jumps to a page). One provider wraps the page so these client parts
 * talk to each other while the page itself stays a server component.
 *
 * On the topic workspace the provider also owns which piece of study material is open, which tab the side panel shows and
 * whether the slides and the video have swapped sides. Opening material is a state change, never a navigation: the class
 * keeps playing.
 */

export interface PlayerHandle {
  time(): number; duration(): number; seek(seconds: number): void; pause(): void
  /** Jump forward (positive) or back (negative) by some seconds. */
  skip(delta: number): void
  setRate(rate: number): void
}
export type NoteMode = 'time' | 'page' | 'none'
export type PanelTab = 'material' | 'notes'

/** The study material of the topic, as far as the stage needs to know it. `video` is a class recording that plays here. */
export interface StageItem { id: string; kind: string; title: string; video: boolean }

interface Stage {
  mode: NoteMode
  /** False for free previews and when the academy has notes switched off. */
  enabled: boolean
  lessonId: string
  /** The recording on the video side: a class recording opened from the material, or null for the topic's own video. */
  videoResource: string | null
  /** The study material a page number or a highlight belongs to (a PDF in the panel), or null. */
  docResource: string | null
  /** Titles of the study material, for the source chip on a note. */
  sources: Record<string, string>
  notes: Note[]
  duration: number
  setDuration(n: number): void
  register(h: PlayerHandle | null): void
  /** Where the player is now, in seconds (0 when there is no player). Call it from handlers, not while rendering. */
  time(): number
  /** The page the PDF reader is showing (it follows the scroll). */
  page: number
  pageCount: number
  setPageCount(n: number): void
  /** Changing `jumpTick` makes the PDF reader scroll to `page`, even when the page number did not change. */
  jumpTick: number
  setPage(n: number): void
  /** Asks the reader to scroll to a page. */
  goTo(n: number): void
  /** The old lesson page's side panel is a sheet on a phone: which tab it is showing, or null when closed. */
  sheet: 'list' | 'notes' | null
  setSheet(v: 'list' | 'notes' | null): void
  /** Study material (topic workspace). */
  items: StageItem[]
  /** The material that is open, or null while the topic itself is shown. */
  open: string | null
  /** Opens a piece of material (or closes it with null). Never navigates. `page` opens a PDF at that page. */
  openItem(id: string | null, opts?: { page?: number }): void
  opened: ReadonlySet<string>
  tab: PanelTab
  setTab(t: PanelTab): void
  /** Slides (or any reader) on the big side and the video in the panel. */
  swapped: boolean
  setSwapped(v: boolean): void
  /** Pauses the video, shows the notes tab and puts the cursor in the note box. */
  focusNote(): void
  /** Player controls for the toolbar under the video. */
  skip(delta: number): void
  setRate(rate: number): void
  seekTo(seconds: number): void
  /** The note box registers itself so that the N key can focus it. */
  setBox(el: HTMLTextAreaElement | null): void
  add(kind: NoteKind, body: string, at: { seconds: number | null; page: number | null }): Promise<string | null>
  /** Removes now and offers Undo for 6 seconds; the delete is sent only after that. */
  remove(id: string): void
  undo: Note | null
  undoRemove(): void
  jump(n: Note): void
}

const Ctx = createContext<Stage | null>(null)
export const useStage = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStage outside StageProvider')
  return s
}

/** For parts that also appear outside a lesson page (the public preview player): null there. */
export const useOptionalStage = () => useContext(Ctx)

const UNDO_MS = 6000
const byPlace = (a: Note, b: Note) => (a.positionSeconds ?? a.pageNo ?? 1e9) - (b.positionSeconds ?? b.pageNo ?? 1e9) || a.createdAt.localeCompare(b.createdAt)

/** Keeps the address in step with the material on screen, so a reload or a shared link opens the same one. No history entry, no refetch. */
function syncUrl(id: string | null) {
  const u = new URL(window.location.href)
  if (id) u.searchParams.set('item', id)
  else u.searchParams.delete('item')
  u.searchParams.delete('t')
  u.searchParams.delete('page')
  window.history.replaceState(null, '', u)
}

export function StageProvider({ lessonId, items = [], initialOpen = null, initialOpened = [], tracked = false, mode, enabled, initialNotes, startPage = 1, children }: {
  lessonId: string; items?: StageItem[]; initialOpen?: string | null; initialOpened?: string[]; tracked?: boolean
  mode: NoteMode; enabled: boolean; initialNotes: Note[]; startPage?: number; children: ReactNode
}) {
  const [notes, setNotes] = useState<Note[]>(initialNotes)
  const [duration, setDuration] = useState(0)
  const [page, setPageState] = useState(startPage)
  const [pageCount, setPageCount] = useState(0)
  const [sheet, setSheet] = useState<'list' | 'notes' | null>(null)
  const [jumpTick, setJumpTick] = useState(startPage > 1 ? 1 : 0)
  const [undo, setUndo] = useState<Note | null>(null)
  const [open, setOpen] = useState<string | null>(initialOpen)
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(initialOpened))
  const [tab, setTab] = useState<PanelTab>('material')
  const [swapped, setSwapped] = useState(false)
  const player = useRef<PlayerHandle | null>(null)
  const boxRef = useRef<HTMLTextAreaElement | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<Note | null>(null)
  // A note on a moment of a video that is not on screen yet: the jump waits for that player to come up.
  const pendingSeek = useRef<number | null>(null)
  const sent = useRef<Set<string>>(new Set(initialOpened))

  const item = open ? items.find((i) => i.id === open) ?? null : null
  const videoResource = item?.video ? item.id : null
  const docResource = item && !item.video ? item.id : null
  const sources = useMemo(() => Object.fromEntries(items.map((i) => [i.id, i.title])), [items])

  const register = useCallback((h: PlayerHandle | null) => {
    player.current = h
    const t = pendingSeek.current
    if (h && t !== null) {
      pendingSeek.current = null
      let tries = 0
      const id = setInterval(() => {
        if (player.current !== h) { clearInterval(id); return }
        if (h.duration() > 0 || ++tries > 25) { clearInterval(id); h.seek(t) }
      }, 200)
    }
  }, [])
  const time = useCallback(() => player.current?.time() ?? 0, [])
  const setBox = useCallback((el: HTMLTextAreaElement | null) => { boxRef.current = el }, [])
  const setPage = useCallback((n: number) => setPageState(Math.max(1, Math.min(5000, Math.floor(n) || 1))), [])

  const add = useCallback<Stage['add']>(async (kind, body, at) => {
    // A moment belongs to the video on screen, a page or a highlight to the document on screen.
    const resourceId = at.seconds !== null ? videoResource : docResource
    const r = await saveNote({ lessonId, resourceId, kind, body, positionSeconds: at.seconds, pageNo: at.page })
    if ('error' in r) return r.error
    setNotes((l) => [...l, r.note].sort(byPlace))
    return null
  }, [lessonId, videoResource, docResource])

  const finish = useCallback(() => {
    const n = pending.current
    pending.current = null
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setUndo(null)
    if (n) void deleteNote(n.id)
  }, [])

  const remove = useCallback((id: string) => {
    // A second delete while one is waiting makes the first final.
    if (pending.current) finish()
    const n = notes.find((x) => x.id === id)
    if (!n) return
    pending.current = n
    setNotes((l) => l.filter((x) => x.id !== id))
    setUndo(n)
    timer.current = setTimeout(finish, UNDO_MS)
  }, [notes, finish])

  const undoRemove = useCallback(() => {
    const n = pending.current
    if (!n) return
    pending.current = null
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setNotes((l) => [...l, n].sort(byPlace))
    setUndo(null)
  }, [])

  const goTo = useCallback((n: number) => { setPage(n); setJumpTick((t) => t + 1) }, [setPage])

  const recordOpened = useCallback((id: string) => {
    if (sent.current.has(id)) return
    sent.current.add(id)
    setOpened((s) => new Set(s).add(id))
    // No refresh of the page afterwards: that would restart the video. The tick is already on screen.
    if (tracked) void markItemOpened(id)
  }, [tracked])

  const openItem = useCallback<Stage['openItem']>((id, opts) => {
    if (id && !items.some((i) => i.id === id)) return
    setOpen(id)
    setPage(opts?.page ?? 1)
    setPageCount(0)
    if (opts?.page && opts.page > 1) setJumpTick((t) => t + 1)
    if (id) { setTab('material'); recordOpened(id) } else setSwapped(false)
    syncUrl(id)
  }, [items, setPage, recordOpened])

  // The material a deep link opened counts as opened too.
  useEffect(() => { if (initialOpen) recordOpened(initialOpen) }, [initialOpen, recordOpened])

  const jump = useCallback((n: Note) => {
    if (n.positionSeconds !== null) {
      if (n.resourceId === videoResource) { player.current?.seek(n.positionSeconds); return }
      pendingSeek.current = n.positionSeconds
      openItem(n.resourceId)
      return
    }
    if (n.pageNo !== null) {
      if (!n.resourceId || n.resourceId === docResource) { goTo(n.pageNo); return }
      openItem(n.resourceId, { page: n.pageNo })
    }
  }, [goTo, videoResource, docResource, openItem])

  const skip = useCallback((d: number) => player.current?.skip(d), [])
  const setRate = useCallback((r: number) => player.current?.setRate(r), [])
  const seekTo = useCallback((sec: number) => player.current?.seek(sec), [])

  const focusNote = useCallback(() => {
    player.current?.pause()
    setSheet(null)
    setTab('notes')
    // The note box may have been hidden until now: focus it once the tab is showing.
    requestAnimationFrame(() => { const el = boxRef.current; if (el) { el.scrollIntoView({ block: 'nearest' }); el.focus() } })
  }, [])

  // Leaving the page makes a waiting delete final instead of losing the click.
  useEffect(() => () => { if (pending.current) void deleteNote(pending.current.id) }, [])

  // N: pause and start a note. Not while typing in a field.
  useEffect(() => {
    if (!enabled || (mode === 'none' && !open)) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      e.preventDefault()
      focusNote()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, mode, open, focusNote])

  // Escape closes the sheet on a phone.
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])

  const value = useMemo<Stage>(() => ({
    mode, enabled, lessonId, videoResource, docResource, sources, notes, duration, setDuration, register, time, page, pageCount, setPageCount, jumpTick, setPage, goTo, sheet, setSheet,
    items, open, openItem, opened, tab, setTab, swapped, setSwapped, focusNote, skip, setRate, seekTo, setBox, add, remove, undo, undoRemove, jump,
  }), [mode, enabled, lessonId, videoResource, docResource, sources, notes, duration, register, time, page, pageCount, jumpTick, setPage, goTo, sheet,
    items, open, openItem, opened, tab, swapped, focusNote, skip, setRate, seekTo, setBox, add, remove, undo, undoRemove, jump])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
