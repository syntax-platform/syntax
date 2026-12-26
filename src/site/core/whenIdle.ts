import { startTransition } from 'react'

/** After a press, a scroll or a key, this long without another before anything is taken to be still. */
const STILL_MS = 500
/** What nobody may ever ask for waits this long after the last touch, until all that it set off is over. */
const QUIET_MS = 1500
/** On a page that leads many ways, whoever has touched nothing for this long is taken to be reading. */
const READING_MS = 3000
/** A browser with no idle moments to ask for has its first screen to itself this long. */
const FIRST_MS = 1500
/** However much is going on, one thing goes ahead after this long, and the next one no sooner than this long after it. */
const LONGEST_MS = 8000

/**
 * What the first press may ask for goes before the rest, and what no press waits long for comes after it. `ahead` is what is
 * made before anyone asked, and `settle` what follows once that is done: they wait for real quiet, and let others go by.
 * `tried` is the least likely to be asked for. It waits until nothing was touched for seconds and all the rest is over: what
 * it leaves in memory is cleared in whatever comes next, also a scroll.
 */
type Turn = 'first' | 'ahead' | 'settle' | 'then' | 'last' | 'tried'
const TURNS: readonly Turn[] = ['first', 'ahead', 'settle', 'then', 'last', 'tried']
const QUIET: ReadonlySet<Turn> = new Set(['ahead', 'settle', 'tried'])

/** How many milliseconds of the quiet moment are left. */
export type Spare = () => number

interface Job {
  run: (spare: Spare) => void
  since: number
  turn: Turn
}

const waiting: Job[] = []
let asked = false
let timer: number | undefined
let stillAt = 0
let wentAheadAt = 0
/** When something other than `tried` was last done. */
let didAt = 0
/** What is being drawn right now that a hand calls off. */
const callsOff = new Set<() => void>()

const knowsIdle = () => typeof requestIdleCallback === 'function'

if (typeof window !== 'undefined') {
  if (!knowsIdle()) stillAt = Date.now() + FIRST_MS
  const busy = () => {
    stillAt = Date.now() + STILL_MS
    for (const callOff of [...callsOff]) callOff()
  }
  for (const type of ['pointerdown', 'pointerup', 'touchmove', 'wheel', 'scroll', 'keydown', 'popstate']) window.addEventListener(type, busy, { capture: true, passive: true })
}

/** Something moves for `ms` without being touched. What nobody waits for would be seen to stop it. */
export function movesFor(ms: number): void {
  stillAt = Math.max(stillAt, Date.now() + ms)
}

/** How long until nothing goes on. A page on its way in (`data-travel`) is looked at again shortly. */
const busyFor = () => Math.max(stillAt - Date.now(), document.documentElement.dataset.travel === undefined ? 0 : 100)

/** How long until this job may run. */
function restOf({ since, turn }: Job): number {
  if (QUIET.has(turn)) {
    const touchedAt = stillAt - STILL_MS
    const from = turn === 'tried' ? Math.max(touchedAt + READING_MS, didAt + QUIET_MS) : touchedAt + QUIET_MS
    return Math.max(busyFor(), from - Date.now())
  }
  return Math.min(busyFor(), Math.max(wentAheadAt, since) + LONGEST_MS - Date.now())
}

function ask(): void {
  if (asked || !waiting.length) return
  asked = true
  const wait = Math.min(...waiting.map(restOf))
  if (wait > 0) timer = window.setTimeout(again, wait)
  else if (knowsIdle()) requestIdleCallback(next, { timeout: LONGEST_MS })
  else window.setTimeout(() => next(), 50)
}

function again(): void {
  timer = undefined
  asked = false
  ask()
}

function next(deadline?: IdleDeadline): void {
  asked = false
  const at = waiting.findIndex(job => restOf(job) <= 0)
  // Something was pressed since this moment was asked for.
  if (at < 0) return ask()
  if (busyFor() > 0) wentAheadAt = Date.now()
  const [job] = waiting.splice(at, 1)
  if (job!.turn !== 'tried') didAt = Date.now()
  try {
    job!.run(() => (busyFor() > 0 ? 0 : deadline?.timeRemaining() ?? 0))
  } finally {
    ask()
  }
}

/**
 * Does something nobody is waiting for once the browser has nothing else to do and nothing has been touched for a moment.
 * One at a time, in the order they were asked for within their turn, so together they never hold up a press. Returns the
 * way to call it off.
 */
export function whenIdle(run: (spare: Spare) => void, turn: Turn = 'then'): () => void {
  const job = { run, since: Date.now(), turn }
  const before = waiting.findIndex(other => TURNS.indexOf(other.turn) > TURNS.indexOf(turn))
  waiting.splice(before < 0 ? waiting.length : before, 0, job)
  // What waits for real quiet waits longer than this one has to.
  if (timer !== undefined) {
    window.clearTimeout(timer)
    again()
  } else ask()
  return () => {
    const at = waiting.indexOf(job)
    if (at >= 0) waiting.splice(at, 1)
  }
}

/**
 * Draws something before anyone asked for it, a little at a time. A hand that comes down before it is there calls it off
 * (`undo` puts back what `draw` set), and it is begun again when all is quiet. Returns the way to call it off for good, and
 * that is called once it is there too.
 */
export function drawAhead(draw: () => void, undo: () => void, turn: 'ahead' | 'tried' = 'ahead'): () => void {
  let off = whenIdle(() => {
    const callOff = () => {
      callsOff.delete(callOff)
      startTransition(undo)
      off = drawAhead(draw, undo, turn)
    }
    callsOff.add(callOff)
    off = () => void callsOff.delete(callOff)
    startTransition(draw)
  }, turn)
  return () => off()
}
