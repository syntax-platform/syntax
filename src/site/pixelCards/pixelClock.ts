/**
 * One clock for every moving pixel picture. The one being looked at gets 20 frames a second; the rest take turns, at
 * most one per frame, so a wall of cards costs the same as a single card. No picture is drawn more often than the one
 * being looked at, so one or two cards alone on screen (or a 120 Hz phone) do not paint at the screen's full rate.
 * Nothing is drawn off screen or while the page scrolls.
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
let lastTick = 0
/** Turns earned so far: each picture may have one turn every PRIORITY_MS, and never more than one turn a frame. */
let turnCredit = 0

const onScroll = () => {
  lastScroll = performance.now()
}

function tick(now: number) {
  frame = requestAnimationFrame(tick)
  const elapsed = lastTick ? now - lastTick : 0
  lastTick = now
  if (now - lastLively >= PRIORITY_MS) {
    lastLively = now
    for (const paint of lively) paint(now / 1000)
  }
  turnCredit = Math.min(1, turnCredit + (elapsed * turns.length) / PRIORITY_MS)
  if (turns.length > 0 && turnCredit >= 1 && now - lastScroll > SCROLL_REST_MS) {
    turnCredit -= 1
    next = (next + 1) % turns.length
    turns[next]!(now / 1000)
  }
}

function start(paint: Paint, priority: boolean) {
  if (priority) lively.add(paint)
  else if (!turns.includes(paint)) turns.push(paint)
  if (frame) return
  lastTick = 0
  turnCredit = 1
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
