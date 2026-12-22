import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { LINE_WIDE, makeLine, type Span } from './line'
import './marks.css'

interface Marked {
  /** Puts the mark under what is chosen now, and the echo with it. */
  choose: (still: boolean) => void
}

/** What is in an item from its left to its right: its words or its picture, without the room round them. */
function spanOf(item: HTMLElement, from: number): Span {
  const range = document.createRange()
  range.selectNodeContents(item)
  const lines = item.querySelector(':scope > .sx-marks')
  if (lines) range.setEndBefore(lines)
  const box = range.getBoundingClientRect()
  const inset = Number(item.dataset.markInset ?? 0)
  return { left: box.left - from + inset, right: box.right - from - inset }
}

function watch(ground: HTMLElement, layer: HTMLElement): Marked & { stop: () => void } {
  const mark = makeLine(layer.querySelector<HTMLElement>('.sx-mark')!)
  const echo = makeLine(layer.querySelector<HTMLElement>('.sx-echo')!)
  /** Where the pointer last was: a fresh hover sweeps open from the entry side or pointer position. */
  let x: number | null = null
  let chosen: Span | null = null
  let pointed: HTMLElement | null = null
  /** Where the dim hover echo is currently visible (null when hidden or over the chosen item). */
  let echoSpan: Span | null = null
  // Cached item spans keep presses off the layout path when the row has not changed size.
  let cachedLeft: number | null = null
  let spans = new WeakMap<HTMLElement, Span>()

  const left = () => (cachedLeft ??= layer.getBoundingClientRect().left)
  const itemOf = (target: EventTarget | null) => {
    const el = target instanceof Element ? target : null
    return el?.closest('[data-marks]') === ground ? el.closest<HTMLElement>('[data-mark-item]') : null
  }
  const measureAll = () => {
    cachedLeft = layer.getBoundingClientRect().left
    spans = new WeakMap()
    for (const item of ground.querySelectorAll<HTMLElement>('[data-mark-item]')) {
      if (itemOf(item) === item) spans.set(item, spanOf(item, cachedLeft))
    }
  }
  const spanFor = (item: HTMLElement) => {
    const hit = spans.get(item)
    if (hit) return hit
    const measured = spanOf(item, left())
    spans.set(item, measured)
    return measured
  }
  const clearCache = () => {
    cachedLeft = null
    spans = new WeakMap()
    if (!pointed) echoSpan = null
  }
  const centerOf = (span: Span) => (span.left + span.right) / 2
  const pointIn = (span: Span): Span => {
    const at = x === null ? centerOf(span) : Math.min(span.right, Math.max(span.left, x))
    return { left: at, right: at }
  }
  /** True when the chosen active mark stands between two unselected spans, so the hover echo skips instead of crossing it. */
  const crossesChosen = (from: Span, to: Span): boolean => {
    if (!chosen) return false
    const mid = centerOf(chosen)
    const a = centerOf(from)
    const b = centerOf(to)
    return (a < mid && b > mid) || (a > mid && b < mid)
  }
  /**
   * Swipes the hover echo away right where it stood, never sliding into or underneath the active mark.
   * When moving onto the chosen item, it sweeps out toward the side the cursor exited toward.
   */
  const swipeAway = (toward?: Span | null) => {
    layer.removeAttribute('data-pointed')
    layer.removeAttribute('data-held')
    if (!echoSpan) return
    const current = echoSpan
    echoSpan = null
    if (toward) {
      const exitEdge = centerOf(toward) >= centerOf(current) ? current.right : current.left
      echo.to({ left: exitEdge, right: exitEdge })
    } else {
      echo.to(pointIn(current))
    }
  }
  const home = () => {
    pointed = null
    swipeAway(null)
  }
  const point = (item: HTMLElement, held: boolean) => {
    const isChosen = item.getAttribute('aria-current') === 'page'
    layer.toggleAttribute('data-held', held && !isChosen)
    if (item === pointed) return
    // Over the chosen item: keep its active mark completely untouched and swipe any previous hover echo away in place.
    if (isChosen) {
      pointed = item
      return swipeAway(chosen)
    }
    const span = spanFor(item)
    const previous = echoSpan
    const skip = previous !== null && crossesChosen(previous, span)
    if (!previous || skip) {
      // Fresh arrival or skipping across the selected tab: sweep open locally from the entry edge, never out of the active mark.
      let seed: Span
      if (skip) {
        const entryEdge = centerOf(span) >= centerOf(previous) ? span.left : span.right
        seed = { left: entryEdge, right: entryEdge }
      } else if (pointed && chosen && pointed.getAttribute('aria-current') === 'page') {
        const entryEdge = centerOf(span) >= centerOf(chosen) ? span.left : span.right
        seed = { left: entryEdge, right: entryEdge }
      } else {
        seed = pointIn(span)
      }
      echo.put(seed)
    }
    pointed = item
    echoSpan = span
    layer.dataset.pointed = ''
    echo.to(span)
  }

  let letGo = 0
  const on = {
    pointerover: (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      x = event.clientX - left()
      const item = itemOf(event.target)
      if (item) point(item, event.buttons > 0)
      else if (event.target instanceof Element && event.target.closest('[data-marks]') !== ground) home()
    },
    pointerleave: (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      x = event.clientX - left()
      home()
    },
    pointerdown: (event: PointerEvent) => {
      window.clearTimeout(letGo)
      x = event.clientX - left()
      const item = itemOf(event.target)
      if (item) point(item, true)
    },
    pointerup: (event: PointerEvent) => {
      layer.removeAttribute('data-held')
      // A finger that is gone points at nothing, but its press comes a moment after it.
      if (event.pointerType !== 'mouse') letGo = window.setTimeout(home, 80)
    },
    pointercancel: home,
    focusin: (event: FocusEvent) => {
      const item = itemOf(event.target)
      if (item?.matches(':focus-visible')) point(item, false)
    },
    focusout: (event: FocusEvent) => {
      if (!itemOf(event.relatedTarget)) home()
    },
  }
  for (const [name, listener] of Object.entries(on)) ground.addEventListener(name, listener as EventListener)
  window.addEventListener('resize', clearCache)

  return {
    choose: still => {
      if (still) measureAll()
      const item = [...ground.querySelectorAll<HTMLElement>('[data-mark-item][aria-current="page"]')].find(el => itemOf(el) === el)
      const next = item ? spanFor(item) : null
      if (still) {
        mark.put(next ?? { left: 0, right: 0 })
        if (!echoSpan) echo.put({ left: 0, right: 0 })
      } else if (next) {
        if (!chosen) mark.put(pointIn(next))
        mark.to(next)
      } else if (chosen) mark.to(pointIn(chosen))
      chosen = next
      if (!still && (!pointed || !pointed.isConnected || pointed.closest('[inert]'))) {
        home()
      } else if (pointed && pointed === item) {
        // The clicked tab is now chosen: clear the dim echo cleanly without colliding with the incoming mark.
        layer.removeAttribute('data-pointed')
        layer.removeAttribute('data-held')
        echoSpan = null
      }
    },
    stop: () => {
      window.clearTimeout(letGo)
      window.removeEventListener('resize', clearCache)
      for (const [name, listener] of Object.entries(on)) ground.removeEventListener(name, listener as EventListener)
    },
  }
}

/**
 * One active mark and an independent hover echo for a row of controls. The solid mark stays anchored under the current
 * item and glides only when the active item changes. The dim echo sweeps open locally on unselected items, glides smoothly
 * between adjacent unselected items, swipes away in place when moving onto the active item or leaving the row, and skips
 * cleanly across the active item to the far side without ever sliding into or underneath it.
 *
 * The ground has `data-marks`, each thing on it `data-mark-item`, and the active one `aria-current="page"`.
 */
export function useMarks(ground: RefObject<HTMLElement | null>, layer: RefObject<HTMLElement | null>, chosen: string): RefObject<Marked | null> {
  const marks = useRef<Marked | null>(null)
  const first = useRef(true)
  useEffect(() => {
    if (!ground.current || !layer.current) return
    const watched = watch(ground.current, layer.current)
    marks.current = watched
    watched.choose(true)
    return () => {
      watched.stop()
      marks.current = null
    }
  }, [ground, layer])
  useLayoutEffect(() => {
    if (first.current) first.current = false
    else marks.current?.choose(false)
  }, [chosen])
  return marks
}

export function Marks({ ref }: { ref: RefObject<HTMLSpanElement | null> }) {
  return (
    <span ref={ref} className="sx-marks" aria-hidden="true">
      <span className="sx-echo" style={{ width: LINE_WIDE }}><i /></span>
      <span className="sx-mark" style={{ width: LINE_WIDE }}><i /></span>
    </span>
  )
}
