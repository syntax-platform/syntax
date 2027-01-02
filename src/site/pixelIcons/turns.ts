// Icons move one after another, so a long list is alive and still calm, and costs the same as a short one.
import { prefersReducedMotion } from '../core/theme/reducedMotion'

/** One loop of an icon, and the quiet before the next one begins. */
export const FRAMES = 20
const FRAME_MS = 80
const QUIET_MS = 900

type Draw = (frame: number) => void
const inSight = new Set<Element>()
const draws = new Map<Element, Draw>()
let last: Element | null = null
let playing: { el: Element; frame: number } | null = null
let timer = 0

const sight = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) isIntersecting ? inSight.add(target) : inSight.delete(target)
  wake(QUIET_MS)
}, { threshold: 0.9 })

const held = () => document.hidden || prefersReducedMotion() || document.documentElement.hasAttribute('data-covered')

function wake(after: number): void {
  if (!timer && inSight.size) timer = window.setTimeout(step, after)
}

function rest(): void {
  if (playing) draws.get(playing.el)?.(0)
  playing = null
}

function step(): void {
  timer = 0
  if (held()) {
    rest()
    return wake(1000)
  }
  if (!playing) {
    // In the order they stand on the page, and round again.
    const all = [...inSight].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    const el = all[(all.indexOf(last!) + 1) % all.length]
    if (!el) return
    playing = { el, frame: 0 }
    last = el
  }
  playing.frame += 1
  if (playing.frame >= FRAMES || !inSight.has(playing.el)) {
    rest()
    return wake(QUIET_MS)
  }
  draws.get(playing.el)?.(playing.frame)
  timer = window.setTimeout(step, FRAME_MS)
}

/** Its turn is now: it is pointed at. */
export function playNow(el: Element): void {
  if (playing?.el === el || held()) return
  rest()
  playing = { el, frame: 0 }
  last = el
  window.clearTimeout(timer)
  timer = window.setTimeout(step, 0)
}

export function takeTurns(el: Element, draw: Draw): () => void {
  draws.set(el, draw)
  sight?.observe(el)
  return () => {
    sight?.unobserve(el)
    inSight.delete(el)
    draws.delete(el)
    if (playing?.el === el) playing = null
  }
}
