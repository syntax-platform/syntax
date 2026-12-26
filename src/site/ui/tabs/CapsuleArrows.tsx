// The overflow arrows every capsule shares (owner, 2026-12-11: "acrylic arrows when tabs overflow").
// A capsule whose words do not fit scrolls sideways; a round glass arrow shows at each end that has
// more, and steps the row by most of its width. Edges are read on scroll in one animation frame.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'

const EDGE_SLACK_PX = 2
/** Room the arrow and its fade take at an end, kept clear when stepping. */
const CAPSULE_ARROW_ROOM_PX = 44

export interface CapsuleOverflow {
  hasLeft: boolean
  hasRight: boolean
  /** Scroll one step back (-1) or on (1). */
  step(direction: -1 | 1): void
  /** Scroll just enough to show an item clear of the arrows. */
  reveal(item: HTMLElement | null): void
}

export function useCapsuleOverflow(scrollRef: RefObject<HTMLElement | null>, trackRef: RefObject<HTMLElement | null>, active: string | null): CapsuleOverflow {
  const [edges, setEdges] = useState({ hasLeft: false, hasRight: false })

  const sync = useCallback(() => {
    const scroller = scrollRef.current
    if (!scroller) return
    const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
    const hasLeft = scroller.scrollLeft > EDGE_SLACK_PX
    const hasRight = scroller.scrollLeft < max - EDGE_SLACK_PX
    setEdges(current => (current.hasLeft === hasLeft && current.hasRight === hasRight ? current : { hasLeft, hasRight }))
  }, [scrollRef])

  const scrollTo = useCallback(
    (left: number) => {
      const scroller = scrollRef.current
      if (!scroller) return
      const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
      const target = Math.max(0, Math.min(max, left))
      if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ left: target, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
      else scroller.scrollLeft = target
      if (prefersReducedMotion()) sync()
    },
    [scrollRef, sync],
  )

  const step = useCallback(
    (direction: -1 | 1) => {
      const scroller = scrollRef.current
      if (!scroller) return
      const distance = Math.max(96, scroller.clientWidth - CAPSULE_ARROW_ROOM_PX * 2)
      scrollTo(scroller.scrollLeft + direction * distance)
    },
    [scrollRef, scrollTo],
  )

  const reveal = useCallback(
    (item: HTMLElement | null) => {
      const scroller = scrollRef.current
      if (!scroller || !item) return
      const left = item.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft
      const right = left + item.offsetWidth
      const viewLeft = scroller.scrollLeft
      const viewRight = viewLeft + scroller.clientWidth
      if (left < viewLeft + CAPSULE_ARROW_ROOM_PX) scrollTo(left - CAPSULE_ARROW_ROOM_PX)
      else if (right > viewRight - CAPSULE_ARROW_ROOM_PX) scrollTo(right - scroller.clientWidth + CAPSULE_ARROW_ROOM_PX)
    },
    [scrollRef, scrollTo],
  )

  // A change of page or available width can hide the selection. A swipe or
  // arrow press must only refresh the edges, never pull the row back.
  const showCurrent = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const focused = document.activeElement
    const item = focused instanceof HTMLElement && track.contains(focused)
      ? focused
      : track.querySelector<HTMLElement>('[aria-current="page"], [aria-pressed="true"]')
    reveal(item)
    sync()
  }, [trackRef, reveal, sync])

  // A row that has only just been put on the page is read by the observer below, in the same picture, once everything on
  // the page has its place. To read it here would lay the whole page out in the middle of a press.
  const shown = useRef<string | null | undefined>(undefined)
  useLayoutEffect(() => {
    const changed = shown.current !== undefined && shown.current !== active
    shown.current = active
    if (changed || typeof ResizeObserver === 'undefined') showCurrent()
  }, [showCurrent, active])

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    const track = trackRef.current
    if (!scroller) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        sync()
      })
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => flushSync(showCurrent))
    observer?.observe(scroller)
    if (track) observer?.observe(track)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [scrollRef, trackRef, sync, showCurrent])

  return { ...edges, step, reveal }
}

export function CapsuleArrows({
  overflow,
  testIdPrefix,
}: {
  overflow: CapsuleOverflow
  testIdPrefix?: string
}) {
  const { hasLeft, hasRight, step } = overflow
  return (
    <>
      <button
        type="button"
        className="sx-capsule-arrow is-prev"
        aria-label="Show earlier"
        tabIndex={hasLeft ? 0 : -1}
        aria-hidden={hasLeft ? undefined : 'true'}
        data-visible={hasLeft ? 'true' : 'false'}
        data-testid={testIdPrefix ? `${testIdPrefix}-prev` : undefined}
        onClick={() => step(-1)}
      >
        <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="sx-capsule-arrow is-next"
        aria-label="Show more"
        tabIndex={hasRight ? 0 : -1}
        aria-hidden={hasRight ? undefined : 'true'}
        data-visible={hasRight ? 'true' : 'false'}
        data-testid={testIdPrefix ? `${testIdPrefix}-next` : undefined}
        onClick={() => step(1)}
      >
        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </>
  )
}
