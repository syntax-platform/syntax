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
  /** Where the pointer last was: a line that comes from nowhere grows from there, and goes back into there. */
  let x: number | null = null
  let chosen: Span | null = null
  let pointed: HTMLElement | null = null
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
  }
  const pointIn = (span: Span): Span => {
    const at = x === null ? (span.left + span.right) / 2 : Math.min(span.right, Math.max(span.left, x))
    return { left: at, right: at }
  }
  /** In under the mark, a little short of it at either end, so nothing of it can be seen past it. */
  const tuckIn = () => {
    layer.removeAttribute('data-pointed')
    layer.removeAttribute('data-held')
    echo.to(chosen ? { left: chosen.left + 1, right: chosen.right - 1 } : pointIn(echo.now()))
  }
  const home = () => {
    pointed = null
    tuckIn()
  }
  const point = (item: HTMLElement, held: boolean) => {
    const isChosen = item.getAttribute('aria-current') === 'page'
    layer.toggleAttribute('data-held', held && !isChosen)
    if (item === pointed) return
    // The mark never answers: over the one you are on there is only the mark, just as it is at rest.
    if (isChosen) {
      pointed = item
      return tuckIn()
    }
    const span = spanFor(item)
    // Out of sight until now, so it begins under the pointer.
    if (!pointed && !chosen) echo.put(pointIn(span))
    pointed = item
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
        if (!pointed) echo.put(next ?? { left: 0, right: 0 })
      } else if (next) {
        if (!chosen) mark.put(pointIn(next))
        mark.to(next)
      } else if (chosen) mark.to(pointIn(chosen))
      chosen = next
      if (!still && (!pointed || !pointed.isConnected || pointed.closest('[inert]'))) home()
      else if (pointed && pointed === item) tuckIn()
    },
    stop: () => {
      window.clearTimeout(letGo)
      window.removeEventListener('resize', clearCache)
      for (const [name, listener] of Object.entries(on)) ground.removeEventListener(name, listener as EventListener)
    },
  }
}

/**
 * One mark and its echo, for a row of things on one ground. The mark lies under the one you are on. Point at another, reach
 * it with the keyboard or lay a finger on it, and a dim echo runs out of the mark and settles under it; press, and the mark
 * runs after it; go away, and the echo goes home. The echo runs under the mark: over the one you are on it is out of sight,
 * and on the way past it goes in at one side and comes out at the other. Where nothing is chosen it grows from the pointer and goes back into it.
 *
 * The ground has `data-marks`, each thing on it `data-mark-item`, and the one you are on `aria-current="page"`. `chosen`
 * is anything that changes when that does. What it gives back puts both right after the row has changed size.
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
