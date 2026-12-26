/** After a press, a scroll or a key, this long without another before anything is taken to be still. */
const STILL_MS = 500
/** A browser with no idle moments to ask for has its first screen to itself this long. */
const FIRST_MS = 1500
/** However much is going on, one thing goes ahead after this long, and the next one no sooner than this long after it. */
const LONGEST_MS = 8000

/** What the first press may ask for goes before the rest, and what no press waits long for comes after it. */
type Turn = 'first' | 'then' | 'last'
const TURNS: readonly Turn[] = ['first', 'then', 'last']

interface Job {
  run: () => void
  since: number
  turn: number
}

const waiting: Job[] = []
let asked = false
let stillAt = 0
let wentAheadAt = 0

const knowsIdle = () => typeof requestIdleCallback === 'function'

if (typeof window !== 'undefined') {
  if (!knowsIdle()) stillAt = Date.now() + FIRST_MS
  const busy = () => { stillAt = Date.now() + STILL_MS }
  for (const type of ['pointerdown', 'pointerup', 'touchmove', 'wheel', 'scroll', 'keydown']) window.addEventListener(type, busy, { capture: true, passive: true })
}

/** How long until nothing goes on. A page on its way in (`data-travel`) is looked at again shortly. */
const busyFor = () => Math.max(stillAt - Date.now(), document.documentElement.dataset.travel === undefined ? 0 : 100)

/** How long until the first job may run. */
function rest(): number {
  const now = Date.now()
  return Math.min(busyFor(), Math.max(wentAheadAt, Math.min(...waiting.map(job => job.since))) + LONGEST_MS - now)
}

function ask(): void {
  if (asked || !waiting.length) return
  asked = true
  const wait = rest()
  if (wait > 0) window.setTimeout(again, wait)
  else if (knowsIdle()) requestIdleCallback(next, { timeout: LONGEST_MS })
  else window.setTimeout(next, 50)
}

function again(): void {
  asked = false
  ask()
}

function next(): void {
  asked = false
  if (!waiting.length) return
  // Something was pressed since this moment was asked for.
  if (rest() > 0) return ask()
  if (busyFor() > 0) wentAheadAt = Date.now()
  try {
    waiting.shift()!.run()
  } finally {
    ask()
  }
}

/**
 * Does something nobody is waiting for once the browser has nothing else to do and nothing has been touched for a moment.
 * One at a time, in the order they were asked for within their turn, so together they never hold up a press. Returns the
 * way to call it off.
 */
export function whenIdle(run: () => void, turn: Turn = 'then'): () => void {
  const job = { run, since: Date.now(), turn: TURNS.indexOf(turn) }
  const before = waiting.findIndex(other => other.turn > job.turn)
  waiting.splice(before < 0 ? waiting.length : before, 0, job)
  ask()
  return () => {
    const at = waiting.indexOf(job)
    if (at >= 0) waiting.splice(at, 1)
  }
}
