import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { glide, slideWindow } from './glide'

export interface PassingTab<T> {
  /** What to draw. It stays while the tab is sliding shut, then it is null. */
  tab: T | null
  leaving: boolean
  /** Goes on the tab's window (`sx-tab-window`), whose one child holds the words. */
  windowRef: RefObject<HTMLSpanElement | null>
}

/**
 * A tab that is only there while you are somewhere, at the end of a bar. It slides open when `here` is given and shut
 * when `here` is null, and the bar's outline moves with it. Give the same object for as long as nothing in it changes.
 */
export function usePassingTab<T extends object>(here: T | null, outline: RefObject<HTMLElement | null>): PassingTab<T> {
  const [kept, setKept] = useState(here)
  if (here !== null && here !== kept) setKept(here)
  const open = here !== null
  const windowRef = useRef<HTMLSpanElement>(null)
  const wasOpen = useRef(open)
  /** Whether it was already drawn, open or on its way out, before this change. */
  const drawn = useRef(open)

  useLayoutEffect(() => {
    if (wasOpen.current === open) return
    wasOpen.current = open
    const view = windowRef.current
    const edge = outline.current
    const tab = view?.parentElement
    if (!view || !edge || !tab) return

    // The bar has its new width already. Both ends of the move are read from the tab, which never moves itself.
    const place = tab.getBoundingClientRect()
    const right = drawn.current ? view.getBoundingClientRect().right : place.left
    const bar = edge.getBoundingClientRect()
    const room = bar.right - (open ? place.right : place.left)
    glide(edge, { left: bar.left, right: right + room })
    const move = slideWindow(view, place.width ? (right - place.left) / place.width : 0, open ? 1 : 0)

    drawn.current = true
    if (open) return
    const gone = () => {
      drawn.current = false
      setKept(null)
    }
    if (move) move.onfinish = gone
    else gone()
  }, [open, outline])

  return { tab: here ?? kept, leaving: !open, windowRef }
}
