import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { glide, seenWindow, slideWindow, type Opening } from './glide'

export interface Passing<T> {
  tab: T
  /** Sliding shut. Draw it `inert`, with `data-leaving`, and it takes no room in the row. */
  leaving: boolean
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))

/**
 * Tabs that are only there while you are somewhere, at the end of a bar: the one in `here` slides open, the one before
 * it slides shut, and the bar's outline moves with them in one motion. Going straight from one to another turns the
 * first into the second. Draw every tab in `tabs`, in that order, as the only children of the element on `slotRef`,
 * each with an `sx-tab-window` as its child around its words. Give the same object while nothing in it changes.
 */
export function usePassingTabs<T extends { id: string }>(here: T | null, outline: RefObject<HTMLElement | null>) {
  const [drawn, setDrawn] = useState<readonly T[]>(() => (here ? [here] : []))
  let list = drawn
  if (here) {
    const at = list.findIndex(tab => tab.id === here.id)
    if (at === -1) list = [...list, here]
    else if (list[at] !== here) list = list.map(tab => (tab.id === here.id ? here : tab))
  }
  if (list !== drawn) setDrawn(list)

  const open = here?.id ?? null
  const slotRef = useRef<HTMLSpanElement>(null)
  const last = useRef({ open, drawn: list.map(tab => tab.id) })
  const openNow = useRef(open)
  /** The move each leaving tab is waiting on. A move that is replaced or cut short takes nothing away. */
  const waits = useRef(new Map<string, Animation>())

  useLayoutEffect(() => {
    const was = last.current
    last.current = { open, drawn: list.map(tab => tab.id) }
    openNow.current = open
    if (was.open === open) return
    const slot = slotRef.current
    const edge = outline.current
    if (!slot || !edge) return

    // Everything is read before anything moves. The slot's start and each tab's place never move.
    const start = slot.getBoundingClientRect().left
    const tabs = Array.from(slot.children as HTMLCollectionOf<HTMLElement>, (el, i) => {
      const id = list[i]!.id
      const view = el.querySelector<HTMLElement>('.sx-tab-window')
      const before: Opening | null = view && was.drawn.includes(id) ? seenWindow(view) : null
      return { id, el, view, width: view?.offsetWidth ?? 0, before }
    })
    const seenEnd = Math.max(start, ...tabs.map(tab => start + tab.width * (tab.before?.shown ?? 0)))
    const now = tabs.find(tab => tab.id === open)
    const bar = edge.getBoundingClientRect()
    glide(edge, { left: bar.left, right: seenEnd + bar.right - (start + (now?.width ?? 0)) })

    // Focus on a tab that is going stays in the bar.
    const focused = document.activeElement
    if (tabs.some(tab => tab.id !== open && tab.el.contains(focused))) {
      const row = slot.parentElement
      const to = row?.querySelector<HTMLElement>('[data-tab][data-active]:not([inert])') ?? now?.el ?? row?.querySelector<HTMLElement>('[data-tab]:not([inert])')
      to?.focus({ preventScroll: true })
    }

    for (const tab of tabs) {
      if (!tab.view) continue
      if (tab.id === open) {
        // It opens from where the bar's end is seen, so the words and the outline never part.
        const shown = clamp(Math.max(tab.before?.shown ?? 0, tab.width ? (seenEnd - start) / tab.width : 0))
        waits.current.delete(tab.id)
        slideWindow(tab.view, { shown, opacity: tab.before?.opacity ?? 0 }, { shown: 1, opacity: 1 })
        continue
      }
      // A tab that goes closes to the end of the one that stays, and its words fade out.
      const to = { shown: now && tab.width ? clamp(now.width / tab.width) : 0, opacity: 0 }
      const move = slideWindow(tab.view, tab.before ?? { shown: 1, opacity: 1 }, to)
      const id = tab.id
      const gone = () => {
        if (move && waits.current.get(id) !== move) return
        waits.current.delete(id)
        setDrawn(all => all.filter(other => other.id !== id || other.id === openNow.current))
      }
      if (!move) {
        gone()
        continue
      }
      waits.current.set(id, move)
      move.finished.then(gone, gone)
    }
  }, [open, list, outline])

  return { tabs: list.map((tab): Passing<T> => ({ tab, leaving: tab.id !== open })), slotRef }
}
