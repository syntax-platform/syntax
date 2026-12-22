/**
 * Runs background work only when the page is calm: the browser is idle and
 * the person has not scrolled, touched, clicked or typed for `quietMs`, and
 * nothing is moving from one page to another.
 *
 * Work that cannot be split (mounting a hidden page, evaluating a chunk,
 * starting a dev overlay) used to run on a plain idle callback with a timeout,
 * so it often landed in the middle of the first scroll after load and made it
 * stutter. Waiting for a quiet moment keeps that scroll smooth; the work still
 * runs within a second or two of the person pausing.
 */

const INPUT_EVENTS = ['scroll', 'wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'] as const

let lastInputMs = -Infinity
let bootSeen = false
let bootClearedMs = -Infinity
let listening = false

function noteInput() {
  lastInputMs = performance.now()
}

function listen() {
  if (listening || typeof window === 'undefined') return
  listening = true
  for (const type of INPUT_EVENTS) {
    window.addEventListener(type, noteInput, { passive: true, capture: true })
  }
}

type IdleWindow = Window & {
  requestIdleCallback?: (cb: (deadline: { timeRemaining(): number }) => void, opts?: { timeout: number }) => number
  cancelIdleCallback?: (id: number) => void
}

export interface WhenCalmOptions {
  /** How long the person must have been still, in ms (default 600). */
  quietMs?: number
  /** Run anyway after this long, in ms, so the work is never lost (default 15000). */
  maxWaitMs?: number
}

/** Schedules `run` for the next calm moment. Returns a cancel function. */
export function whenCalm(run: () => void, options: WhenCalmOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {}
  listen()
  const quietMs = options.quietMs ?? 600
  const maxWaitMs = options.maxWaitMs ?? 15000
  const win = window as IdleWindow
  const startMs = performance.now()
  let cancelled = false
  let timer: number | null = null
  let idleId: number | null = null

  const attempt = () => {
    idleId = null
    timer = null
    if (cancelled) return
    const now = performance.now()
    // A clock that went backwards (tests with fake timers) counts as quiet.
    if (lastInputMs > now) lastInputMs = -Infinity
    if (bootClearedMs > now) bootClearedMs = -Infinity
    // Never steal frames while #boot is on screen or while a page transition is in flight.
    if (document.getElementById('boot') !== null) {
      bootSeen = true
      timer = window.setTimeout(waitIdle, quietMs)
      return
    }
    if (bootSeen) {
      bootSeen = false
      bootClearedMs = now
    }
    if (document.documentElement.dataset.travel !== undefined) {
      timer = window.setTimeout(waitIdle, quietMs)
      return
    }
    const quietFor = now - Math.max(lastInputMs, bootClearedMs)
    if (quietFor >= quietMs || now - startMs >= maxWaitMs) {
      cancelled = true
      run()
      return
    }
    timer = window.setTimeout(waitIdle, quietMs - quietFor)
  }

  const waitIdle = () => {
    timer = null
    if (cancelled) return
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(attempt, { timeout: 2000 })
    } else {
      timer = window.setTimeout(attempt, 200)
    }
  }

  waitIdle()

  return () => {
    cancelled = true
    if (timer !== null) window.clearTimeout(timer)
    if (idleId !== null) win.cancelIdleCallback?.(idleId)
  }
}
