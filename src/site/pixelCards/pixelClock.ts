/**
 * One clock for every moving pixel picture. The one being looked at gets 20 frames a second; the rest take turns, at
 * most one per frame, so a wall of cards costs the same as a single card. No picture is drawn more often than the one
 * being looked at, so one or two cards alone on screen (or a 120 Hz phone) do not paint at the screen's full rate.
 * Nothing is drawn off screen or while the page scrolls.
 */

const PRIORITY_MS = 50
const SCROLL_REST_MS = 140
/** How long before the next picture is due the clock asks for a screen frame, so it wakes on that frame and not one after. */
const WAKE_EARLY_MS = 8

type Paint = (sec: number) => void

const lively = new Set<Paint>()
const turns: Paint[] = []
/** The pictures being looked at, whether or not they are on screen right now. */
const looked = new WeakSet<Paint>()
const running = new Set<Paint>()
let frame = 0
let nap = 0
let next = 0
let lastLively = 0
let lastScroll = -SCROLL_REST_MS
let lastTick = 0
/** Turns earned so far: each picture may have one turn every PRIORITY_MS, and never more than one turn a frame. */
let turnCredit = 0

const onScroll = () => {
  lastScroll = performance.now()
}

function wake() {
  nap = 0
  frame = requestAnimationFrame(tick)
}

/** Sleeps until a picture is due. Asking for every screen frame makes the browser go over the whole page each time. */
function sleep(now: number) {
  const looking = lively.size > 0 ? PRIORITY_MS - (now - lastLively) : Infinity
  const turn = turns.length > 0 ? ((1 - turnCredit) * PRIORITY_MS) / turns.length : Infinity
  const rest = Math.min(looking, turn) - WAKE_EARLY_MS
  if (rest > WAKE_EARLY_MS) nap = window.setTimeout(wake, rest)
  else wake()
}

function tick(now: number) {
  frame = 0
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
  if (lively.size + turns.length > 0) sleep(now)
}

/** Puts a running picture with the one being looked at, or back among those taking turns. */
function place(paint: Paint) {
  const at = turns.indexOf(paint)
  if (looked.has(paint)) {
    lively.add(paint)
    if (at >= 0) turns.splice(at, 1)
  } else {
    lively.delete(paint)
    if (at < 0) turns.push(paint)
  }
}

function start(paint: Paint) {
  running.add(paint)
  place(paint)
  if (frame || nap) return
  lastTick = 0
  turnCredit = 1
  wake()
  window.addEventListener('scroll', onScroll, { capture: true, passive: true })
}

function stop(paint: Paint) {
  running.delete(paint)
  lively.delete(paint)
  const at = turns.indexOf(paint)
  if (at >= 0) turns.splice(at, 1)
  if (lively.size + turns.length > 0) return
  cancelAnimationFrame(frame)
  window.clearTimeout(nap)
  frame = nap = 0
  window.removeEventListener('scroll', onScroll, { capture: true })
}

/**
 * Moves a picture to full speed while it is looked at, and back to taking turns. It keeps its place in its loop, so
 * nothing jumps and nothing is set up again: a card under the pointer simply starts moving faster.
 */
export function setLooked(paint: Paint, on: boolean): void {
  if (on) looked.add(paint)
  else looked.delete(paint)
  if (running.has(paint)) place(paint)
}

/** Keeps a picture moving for as long as its canvas can be seen. Returns the way to stop it. */
export function animatePixels(canvas: HTMLCanvasElement, paint: Paint, priority: boolean): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  setLooked(paint, priority)
  const seen = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) start(paint)
    else stop(paint)
  })
  seen.observe(canvas)
  return () => {
    seen.disconnect()
    stop(paint)
  }
}
