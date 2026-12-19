/**
 * One clock for every moving pixel picture. The one being looked at gets 20 frames a second; the rest take turns, one
 * per frame, so a wall of cards costs the same as a single card. Nothing is drawn off screen or while the page scrolls.
 */

const PRIORITY_MS = 50
const SCROLL_REST_MS = 140

type Paint = (sec: number) => void

const lively = new Set<Paint>()
const turns: Paint[] = []
let frame = 0
let next = 0
let lastLively = 0
let lastScroll = -SCROLL_REST_MS

const onScroll = () => {
  lastScroll = performance.now()
}

function tick(now: number) {
  frame = requestAnimationFrame(tick)
  if (now - lastLively >= PRIORITY_MS) {
    lastLively = now
    for (const paint of lively) paint(now / 1000)
  }
  if (turns.length > 0 && now - lastScroll > SCROLL_REST_MS) {
    next = (next + 1) % turns.length
    turns[next]!(now / 1000)
  }
}

function start(paint: Paint, priority: boolean) {
  if (priority) lively.add(paint)
  else if (!turns.includes(paint)) turns.push(paint)
  if (frame) return
  frame = requestAnimationFrame(tick)
  window.addEventListener('scroll', onScroll, { capture: true, passive: true })
}

function stop(paint: Paint) {
  lively.delete(paint)
  const at = turns.indexOf(paint)
  if (at >= 0) turns.splice(at, 1)
  if (!frame || lively.size + turns.length > 0) return
  cancelAnimationFrame(frame)
  frame = 0
  window.removeEventListener('scroll', onScroll, { capture: true })
}

/** Keeps a picture moving for as long as its canvas can be seen. Returns the way to stop it. */
export function animatePixels(canvas: HTMLCanvasElement, paint: Paint, priority: boolean): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  const seen = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) start(paint, priority)
    else stop(paint)
  })
  seen.observe(canvas)
  return () => {
    seen.disconnect()
    stop(paint)
  }
}
