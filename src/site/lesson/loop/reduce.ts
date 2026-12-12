// The lesson loop, as data. No drawing lives here. A page is graded or it is not.
// A miss comes back at the end until it is right once. The bar only grows.

export interface LoopPage {
  id: string
  /** False for a page the learner only reads or explores. */
  graded: boolean
  /** False when this version of Syntax cannot draw the page. */
  drawable: boolean
}

export type LoopPhase = 'ask' | 'hint' | 'reveal' | 'right' | 'read' | 'done' | 'empty'

export interface LoopState {
  /** Drawable pages, in lesson order. Repeats are appended. */
  order: string[]
  /** The same pages with nothing appended, used to spot a saved lesson that no longer matches. */
  script: string[]
  index: number
  phase: LoopPhase
  graded: string[]
  firstRight: string[]
  mastered: string[]
  /** Wrong checks on this visit of the current page. */
  misses: number
  everMissed: string[]
  skipped: string[]
  /** A check that could not be judged, shown while the learner is still working. */
  aside: string | null
  startedAt: number
  endedAt: number | null
  canCheck: boolean
}

export type CheckOutcome = 'right' | 'wrong' | 'undecided'

export type LoopAction =
  | { type: 'can-check'; value: boolean }
  | { type: 'check'; outcome: CheckOutcome; now: number; note?: string | null }
  | { type: 'try-again' }
  | { type: 'continue'; now: number }
  | { type: 'restart'; pages: readonly LoopPage[]; now: number }

export type LoopButton = 'Check' | 'Try Again' | 'Continue' | 'Next Lesson' | 'Finish Course' | 'Back'

const PHASES: readonly LoopPhase[] = ['ask', 'hint', 'reveal', 'right', 'read', 'done', 'empty']

export function startLoop(pages: readonly LoopPage[], now: number): LoopState {
  const skipped = pages.filter(page => !page.drawable).map(page => page.id)
  const play = pages.filter(page => page.drawable)
  const script = play.map(page => page.id)
  const first = play[0]
  const phase: LoopPhase = !first ? 'empty' : first.graded ? 'ask' : 'read'
  return {
    order: script,
    script,
    index: 0,
    phase,
    graded: play.filter(page => page.graded).map(page => page.id),
    firstRight: [],
    mastered: [],
    misses: 0,
    everMissed: [],
    skipped,
    aside: null,
    startedAt: now,
    endedAt: null,
    canCheck: false,
  }
}

function strings(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) return null
  return value as string[]
}

/**
 * A saved lesson whose pages were edited keeps what the learner got right on pages that are still
 * there and unchanged, and goes on from the first page still to do. New and changed pages are asked.
 */
function carryLoop(fresh: LoopState, raw: Partial<LoopState>, changed: ReadonlySet<string>): LoopState {
  const known = new Set(fresh.script)
  const keep = (value: unknown) => (strings(value) ?? []).filter(id => known.has(id) && !changed.has(id))
  const mastered = keep(raw.mastered)
  if (mastered.length === 0) return fresh
  const savedOrder = strings(raw.order) ?? []
  const savedAt = typeof raw.index === 'number' ? savedOrder[raw.index] : undefined
  const reached = savedAt && !changed.has(savedAt) ? fresh.order.indexOf(savedAt) : -1
  const index = fresh.order.findIndex((id, at) =>
    mastered.includes(id) ? false : fresh.graded.includes(id) ? true : at >= reached,
  )
  if (index < 0) return fresh
  const id = fresh.order[index]!
  return {
    ...fresh,
    index,
    phase: fresh.graded.includes(id) ? 'ask' : 'read',
    firstRight: keep(raw.firstRight).filter(item => mastered.includes(item)),
    mastered,
    everMissed: keep(raw.everMissed),
    startedAt: typeof raw.startedAt === 'number' ? raw.startedAt : fresh.startedAt,
  }
}

/**
 * Keep a saved lesson when it is still the same pages. When pages were added, moved, removed or
 * changed (`changed` names pages whose content is not what was saved), carry what still holds.
 */
export function restoreLoop(
  pages: readonly LoopPage[],
  saved: unknown,
  now: number,
  changed: ReadonlySet<string> = new Set(),
): LoopState {
  const fresh = startLoop(pages, now)
  if (!saved || typeof saved !== 'object') return fresh
  const raw = saved as Partial<LoopState>
  if (changed.size > 0) return carryLoop(fresh, raw, changed)
  const script = strings(raw.script)
  if (script && script.join('|') !== fresh.script.join('|')) return carryLoop(fresh, raw, changed)
  const order = strings(raw.order)
  if (!script || script.join('|') !== fresh.script.join('|')) return fresh
  if (!order || order.length < script.length) return fresh
  if (order.slice(0, script.length).join('|') !== script.join('|')) return fresh
  if (order.some(id => !script.includes(id))) return fresh
  if (typeof raw.index !== 'number' || raw.index < 0 || raw.index > order.length) return fresh
  if (typeof raw.phase !== 'string' || !PHASES.includes(raw.phase as LoopPhase)) return fresh
  if (raw.index === order.length && raw.phase !== 'done') return fresh
  if (raw.phase === 'done' && raw.index !== order.length && raw.index !== order.length - 1) return fresh
  const graded = strings(raw.graded)
  const firstRight = strings(raw.firstRight)
  const mastered = strings(raw.mastered)
  const everMissed = strings(raw.everMissed)
  const skipped = strings(raw.skipped)
  if (!graded || !firstRight || !mastered || !everMissed || !skipped) return fresh
  const known = new Set(script)
  if ([...graded, ...firstRight, ...mastered, ...everMissed].some(id => !known.has(id))) return fresh
  if (typeof raw.misses !== 'number' || raw.misses < 0) return fresh
  if (typeof raw.startedAt !== 'number') return fresh
  if (raw.endedAt != null && typeof raw.endedAt !== 'number') return fresh
  return {
    order,
    script,
    index: raw.phase === 'done' ? order.length : raw.index,
    phase: raw.phase as LoopPhase,
    graded,
    firstRight,
    mastered,
    misses: raw.misses,
    everMissed,
    skipped,
    aside: null,
    startedAt: raw.startedAt,
    endedAt: raw.phase === 'done' ? (raw.endedAt ?? now) : null,
    canCheck: false,
  }
}

function currentId(state: LoopState): string | null {
  return state.order[state.index] ?? null
}

export function reduceLoop(state: LoopState, action: LoopAction): LoopState {
  switch (action.type) {
    case 'can-check': {
      if (state.phase !== 'ask') return state
      if (state.canCheck === action.value) return state
      return { ...state, canCheck: action.value, aside: null }
    }
    case 'check': {
      if (state.phase !== 'ask' || !state.canCheck) return state
      const id = currentId(state)
      if (!id) return state
      if (action.outcome === 'undecided') {
        return { ...state, aside: action.note ?? null }
      }
      if (action.outcome === 'right') {
        const firstTime = state.misses === 0 && !state.everMissed.includes(id) && !state.firstRight.includes(id)
        return {
          ...state,
          phase: 'right',
          aside: null,
          canCheck: false,
          firstRight: firstTime ? [...state.firstRight, id] : state.firstRight,
          mastered: state.mastered.includes(id) ? state.mastered : [...state.mastered, id],
        }
      }
      const misses = state.misses + 1
      return {
        ...state,
        misses,
        everMissed: state.everMissed.includes(id) ? state.everMissed : [...state.everMissed, id],
        phase: misses >= 2 ? 'reveal' : 'hint',
        aside: null,
        canCheck: false,
      }
    }
    case 'try-again':
      if (state.phase !== 'hint') return state
      return { ...state, phase: 'ask', canCheck: false, aside: null }
    case 'continue': {
      if (state.phase !== 'right' && state.phase !== 'reveal' && state.phase !== 'read') return state
      let order = state.order
      const id = currentId(state)
      if (state.phase === 'reveal' && id && !order.slice(state.index + 1).includes(id)) {
        order = [...order, id]
      }
      // Pages already got right are passed over: after an edit, the lesson goes on from what is still to do.
      let index = state.index + 1
      while (index < order.length && state.mastered.includes(order[index]!) && order.indexOf(order[index]!) === index) index += 1
      if (index >= order.length) {
        return { ...state, order, index: order.length, phase: 'done', endedAt: action.now, canCheck: false, aside: null }
      }
      const next = order[index]!
      return {
        ...state,
        order,
        index,
        phase: state.graded.includes(next) ? 'ask' : 'read',
        misses: 0,
        canCheck: false,
        aside: null,
        endedAt: null,
      }
    }
    case 'restart':
      return startLoop(action.pages, action.now)
    default:
      return state
  }
}

export function isRepeat(state: LoopState): boolean {
  const id = currentId(state)
  if (!id) return false
  return state.order.indexOf(id) < state.index
}

/**
 * The green starts at a tenth and only grows, on a page got right. Playing a finished lesson again
 * grows it again, so every right answer is still felt. Picking an answer does not move it.
 */
export function fillOf(state: LoopState): number {
  if (state.phase === 'done') return 1
  const graded = state.graded.length
  if (graded === 0) return 0.1
  const got = Math.min(state.mastered.length, graded)
  return 0.1 + (0.9 * got) / graded
}

/** The bar fills with pages got right in this play. */
export function progressOf(state: LoopState): { now: number; max: number } {
  const max = Math.max(1, state.graded.length)
  if (state.phase === 'done') return { now: max, max }
  if (state.graded.length === 0) return { now: 0, max: 1 }
  return { now: Math.min(state.mastered.length, state.graded.length), max: state.graded.length }
}

export function buttonOf(state: LoopState, hasNextLesson: boolean): LoopButton {
  if (state.phase === 'empty') return 'Back'
  if (state.phase === 'done') return hasNextLesson ? 'Next Lesson' : 'Finish Course'
  if (state.phase === 'hint') return 'Try Again'
  if (state.phase === 'ask') return 'Check'
  return 'Continue'
}

export function pagePlace(state: LoopState): { index: number; count: number } {
  const count = Math.max(1, state.script.length)
  const id = currentId(state)
  const at = id ? state.script.indexOf(id) : 0
  return { index: at < 0 ? 0 : at, count }
}

export function elapsedMs(state: LoopState, now: number): number {
  const end = state.endedAt ?? now
  return Math.max(0, end - state.startedAt)
}

export function formatSpent(ms: number): string {
  if (ms < 45_000) return 'Less than a minute'
  const minutes = Math.max(1, Math.round(ms / 60_000))
  return minutes === 1 ? '1 minute' : `${minutes} minutes`
}

const WARM = ['Good job', 'Nice', 'Yes', 'Sharp', 'Exactly', 'Lovely', 'Well done', "That's it"] as const

/** Stable for a page, and different from the page beside it. */
export function warmWord(pageId: string): string {
  let n = 0
  for (let i = 0; i < pageId.length; i += 1) n = (n + pageId.charCodeAt(i) * (i + 3)) % 997
  return WARM[n % WARM.length]!
}
