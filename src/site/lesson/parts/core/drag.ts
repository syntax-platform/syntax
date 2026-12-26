// One way to drag, for every lesson part. A press becomes a drag once it has travelled; until then it is a press,
// and the click does the work. The part moves its own pieces by transform; this only says where the finger is.
import { onEscape } from '../../../core/escape'
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'

const TRAVEL = 5
/** How long a finger rests on something in a page that scrolls before it lifts it. */
const REST = 170
const EDGE = 56

export interface DragHandlers {
  /** The press has become a drag. The point is where it was pressed. */
  lift(x: number, y: number): void
  /** At most once a frame. `scrolled` is how far the page has moved under the finger since the lift. */
  move(x: number, y: number, scrolled: number): void
  /** `dropped` is false when the drag was called off: Escape, a phone call, the page going away. */
  end(dropped: boolean): void
}

/** What a finger must do before it lifts something, so a swipe still scrolls the page: nothing, hold still first,
 *  or move sideways. A mouse never has to. A handle has no press of its own, so it is `held` from the first pixel, and a
 *  second finger lets it go. */
export type TouchStart = 'now' | 'rest' | 'sideways' | 'held'

/** Whether what this stands in has anything to scroll. If not, a finger can lift it in any direction. */
export const canScroll = (element: Element): boolean => scrollerOf(element) !== null

function scrollerOf(element: Element): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node
  }
  return null
}

function watch(event: ReactPointerEvent<HTMLElement | SVGElement>, on: DragHandlers, touch: TouchStart, done: () => void): () => void {
  const { pointerId, clientX: startX, clientY: startY, pointerType } = event
  const held = event.currentTarget
  const finger = pointerType !== 'mouse'
  const waits = finger && touch === 'rest'
  let x = startX
  let y = startY
  let lifted = false
  let over = false
  let letsGo: (() => void) | null = null
  let frame = 0
  let scroller: HTMLElement | null = null
  let box: DOMRect | null = null
  let scrollFrom = 0
  /** How far the page scrolled before anything was lifted. What is carried under its end must not make it longer. */
  let scrollMost = 0

  const step = () => {
    frame = 0
    if (over) return
    let speed = 0
    if (scroller && box) {
      if (y < box.top + EDGE) speed = -Math.min(1, (box.top + EDGE - y) / EDGE) * 12
      else if (y > box.bottom - EDGE) speed = Math.min(1, (y - box.bottom + EDGE) / EDGE) * 12
      const before = scroller.scrollTop
      if (speed) scroller.scrollTop = Math.min(scrollMost, before + speed)
      if (scroller.scrollTop === before) speed = 0
    }
    on.move(x, y, scroller ? scroller.scrollTop - scrollFrom : 0)
    if (speed) frame = requestAnimationFrame(step)
  }
  const lift = () => {
    lifted = true
    scroller = scrollerOf(held)
    box = scroller?.getBoundingClientRect() ?? null
    scrollFrom = scroller?.scrollTop ?? 0
    scrollMost = scroller ? scroller.scrollHeight - scroller.clientHeight : 0
    try { held.setPointerCapture(pointerId) } catch { /* A pointer that is already gone cannot be held. */ }
    letsGo = onEscape(() => finish(false, true))
    on.lift(startX, startY)
  }
  const timer = waits ? window.setTimeout(() => { if (!over) lift() }, REST) : 0

  /** `down`: the drag was called off and the button is still held. */
  const finish = (dropped: boolean, down = false) => {
    if (over) return
    if (lifted && dropped && frame) { cancelAnimationFrame(frame); step() }
    over = true
    cancelAnimationFrame(frame)
    window.clearTimeout(timer)
    letsGo?.()
    for (const [name, listener] of listeners) window.removeEventListener(name, listener as EventListener, true)
    done()
    if (!lifted) return
    // The click a mouse sends after a drop belongs to the drop. A finger sends none, so this never waits for one.
    const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation() }
    window.addEventListener('click', swallow, true)
    const stop = () => window.removeEventListener('click', swallow, true)
    const letGo = () => {
      window.removeEventListener('pointerdown', stop, true)
      window.setTimeout(stop, 40)
    }
    if (down) {
      window.addEventListener('pointerup', letGo, { capture: true, once: true })
      window.addEventListener('pointerdown', stop, { capture: true, once: true })
    } else letGo()
    on.end(dropped)
  }

  const listeners: [string, (event: never) => void][] = [
    ['pointermove', (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return
      x = move.clientX
      y = move.clientY
      if (!lifted) {
        if (Math.hypot(x - startX, y - startY) < (touch === 'held' ? 0.01 : TRAVEL)) return
        if (waits || (finger && touch === 'sideways' && Math.abs(y - startY) > Math.abs(x - startX))) return finish(false)
        lift()
      }
      if (!frame) frame = requestAnimationFrame(step)
    }],
    ['pointerup', (up: PointerEvent) => { if (up.pointerId === pointerId) finish(true) }],
    ['pointercancel', (cancel: PointerEvent) => { if (cancel.pointerId === pointerId) finish(false) }],
    ['pointerdown', (other: PointerEvent) => { if (touch === 'held' && other.pointerId !== pointerId) finish(true) }],
    // Once something is in the hand the page must not scroll with it, nor open the browser's own menu.
    ['touchmove', (touch: TouchEvent) => { if (lifted && touch.cancelable) touch.preventDefault() }],
    ['contextmenu', (menu: Event) => { if (finger) menu.preventDefault() }],
    ['blur', (blur: Event) => { if (blur.target === window) finish(false) }],
  ]
  for (const [name, listener] of listeners) window.addEventListener(name, listener as EventListener, { capture: true, passive: false })
  return () => finish(false)
}

/** `drag(event, handlers)` on pointer down. One thing is held at a time, and it is let go when the page goes away. */
export function useDrag() {
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => {
    // Safari only lets a page hold back a scroll if it was already listening when the finger came down.
    const listen = () => {}
    window.addEventListener('touchmove', listen, { passive: false })
    return () => {
      window.removeEventListener('touchmove', listen)
      stop.current?.()
    }
  }, [])
  return (event: ReactPointerEvent<HTMLElement | SVGElement>, on: DragHandlers, touch: TouchStart = 'now') => {
    if (stop.current || !event.isPrimary || event.button > 0) return
    stop.current = watch(event, on, touch, () => { stop.current = null })
  }
}
