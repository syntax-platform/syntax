import { going, HEAVY, isStill, LIGHT, pull, SOLID, pushFor, type Going, type Spring } from '../../ui/motion/springs'

/**
 * How the two halves of the S become the S, and part again: their whole way, worked out before it is shown (halves.ts).
 *
 * To a page: the left half stays at its end of the row and waits. The right one draws back, runs to it under the names and
 * hits it. Now they are the S, which stands there whole for a crisp beat, leans back, arcs to the corner and lands with
 * subtle weight (~600 ms total). Home: it crouches in the corner and springs out; the left half catches its end of the row,
 * and the right one goes on to the other with the speed they had (~520 ms total).
 *
 * All lengths are pixels, all times seconds. A half is where the middle of the S is that it is a part of.
 */
export interface Body {
  left: Going
  right: Going
  unit: Going
  /** Flat along the way it goes: 0.05 is five percent. */
  flat: Going
  leftTilt: Going
  rightTilt: Going
  /** How far the ground in the corner gives. */
  dent: Going
  one: boolean
}

export interface Course {
  /** Where the left and the right half stand in the row, and how large. */
  left: number
  right: number
  unit: number
  /** The S in the corner. */
  corner: number
  small: number
}

/** Crisp pull-in before each move. */
const DRAWS_BACK = 0.06
const BACK = 8
const CROUCH = 0.055
/** Right half run time and corner spring-out time. */
const RUNS = 0.185
const SPRINGS_OUT = 0.165
/** Turned round mid-flight, never snap back harder than this. */
const HARDEST = 28000
/** Unmistakable whole-S lock moment before traveling to the corner. */
const WHOLE = 0.072
/** Lean-back anticipation before releasing toward the corner. */
const LEAN = 0.036
/** Scale at the lock point relative to the halves' unit in the row. */
const LOCKED = 0.94
/** Travel springs tuned from the shared family so flights land cleanly without a long tail. */
const GO_SPRING: Spring = { pull: 29, grip: 0.88 }
const RETURN_RIGHT: Spring = { pull: 27, grip: 0.84 }
const STEP = 1 / 240
const PICTURE = 1 / 60
const LONGEST = 1.0

type Phase = 'back' | 'run' | 'whole' | 'lean' | 'go' | 'grip'

export const atRest = (course: Course, page: boolean): Body => ({
  left: going(page ? course.corner : course.left),
  right: going(page ? course.corner : course.right),
  unit: going(page ? course.small : course.unit),
  flat: going(0),
  leftTilt: going(0),
  rightTilt: going(0),
  dent: going(0),
  one: page,
})

const copy = (body: Body): Body => ({
  left: { ...body.left }, right: { ...body.right }, unit: { ...body.unit }, flat: { ...body.flat },
  leftTilt: { ...body.leftTilt }, rightTilt: { ...body.rightTilt }, dent: { ...body.dent }, one: body.one,
})

export interface Moment { time: number; body: Body }
export interface Flight {
  moments: Moment[]
  /** When the S leaves the row for the corner, or the first half catches it again. */
  leaves: number
}

const between = (at: number, most: number) => Math.max(-most, Math.min(most, at))

const restCache = new Map<string, Flight>()
const cacheKey = (c: Course, toPage: boolean, hurry: boolean) =>
  `${Math.round(c.left)}:${Math.round(c.right)}:${Math.round(c.corner)}:${Math.round(c.unit * 100)}:${Math.round(c.small * 100)}:${toPage ? 1 : 0}:${hurry ? 1 : 0}`

/** Computes (or returns cached) flight from `start`. Passing `null` uses the resting start state and hits the cache. */
export function fly(start: Body | null, course: Course, toPage: boolean, hurry: boolean): Flight {
  if (!start) {
    const key = cacheKey(course, toPage, hurry)
    const hit = restCache.get(key)
    if (hit) return hit
    const built = computeFlight(atRest(course, !toPage), course, toPage, hurry)
    if (restCache.size > 16) restCache.clear()
    restCache.set(key, built)
    return built
  }
  return computeFlight(start, course, toPage, hurry)
}

function computeFlight(start: Body, course: Course, toPage: boolean, hurry: boolean): Flight {
  const body = copy(start)
  const { left, right, unit, flat, leftTilt, rightTilt, dent } = body
  const moments: Moment[] = [{ time: 0, body: copy(body) }]
  const locked = course.unit * LOCKED
  const rowSpan = Math.max(1, course.right - course.left)
  const cornerSpan = Math.max(1, course.left - course.corner)
  let phase = (toPage ? (body.one ? 'go' : hurry ? 'run' : 'back') : body.one ? (hurry ? 'run' : 'back') : 'grip') as Phase
  let since = 0
  let push = 0
  let landed = false
  let leaves = 0
  let next = PICTURE

  const enter = (to: Phase, time: number) => {
    phase = to
    since = time
    if (to === 'run' && toPage) {
      const way = Math.max(0, right.at - left.at)
      const dur = RUNS * Math.sqrt(Math.max(0.18, Math.min(1.05, way / rowSpan)))
      push = -Math.min(HARDEST, -pushFor(-way, right.speed, dur))
    } else if (to === 'run') {
      const way = Math.max(0, course.left - left.at)
      const dur = SPRINGS_OUT * Math.sqrt(Math.max(0.18, Math.min(1.05, way / cornerSpan)))
      push = Math.min(HARDEST, pushFor(way, left.speed, dur))
    } else if (to === 'go') {
      leaves = time
    }
  }
  enter(phase, 0)

  for (let time = STEP; time < LONGEST; time += STEP) {
    const prevL = left.speed
    const prevR = right.speed
    const phaseFor = time - since
    if (toPage) {
      if (phase === 'back') {
        pull(left, course.left - 2, SOLID, STEP)
        pull(right, course.right + BACK, LIGHT, STEP)
        if (phaseFor > DRAWS_BACK) enter('run', time)
      } else if (phase === 'run') {
        pull(left, course.left + 2, SOLID, STEP)
        right.speed += push * STEP
        right.at += right.speed * STEP
        if (right.at <= left.at) {
          body.one = true
          const hit = Math.min(1.1, Math.abs(right.speed - left.speed) / 3800)
          left.speed = right.speed = -200 * hit
          flat.speed += 3.8 * hit
          right.at = left.at
          enter('whole', time)
          moments.push({ time, body: copy(body) })
        }
      } else {
        const to = phase === 'whole' ? course.left : phase === 'lean' ? course.left + 7 : course.corner
        pull(left, to, phase === 'go' ? GO_SPRING : SOLID, STEP)
        if (phase === 'whole' && phaseFor > (hurry ? 0.025 : WHOLE)) enter('lean', time)
        else if (phase === 'lean' && phaseFor > (hurry ? 0.018 : LEAN)) enter('go', time)
        if (phase === 'go' && !landed && left.at - course.corner < 10) {
          landed = true
          flat.speed += 1.4
          dent.speed += 95
        }
      }
    } else if (phase === 'back') {
      pull(left, course.corner - 4, SOLID, STEP)
      flat.speed += 90 * STEP
      if (phaseFor > CROUCH) enter('run', time)
    } else if (phase === 'run') {
      left.speed += push * STEP
      left.at += left.speed * STEP
      if (left.at >= course.left) {
        body.one = false
        right.at = left.at
        right.speed = left.speed
        left.speed = 160
        flat.speed += 1.5
        enter('grip', time)
        leaves = time
        moments.push({ time, body: copy(body) })
      }
    } else {
      pull(left, course.left, SOLID, STEP)
      pull(right, course.right, RETURN_RIGHT, STEP)
    }

    if (body.one) {
      right.at = left.at
      right.speed = left.speed
    }
    const targetUnit = body.one ? (toPage && phase !== 'go' ? locked : toPage ? course.small : locked) : toPage ? locked : course.unit
    pull(unit, targetUnit, body.one && !toPage ? HEAVY : SOLID, STEP)
    pull(flat, 0, LIGHT, STEP)
    pull(dent, 0, LIGHT, STEP)
    const tilt = (now: number, was: number) => between(((was - now) / STEP) * 0.00028, 6.5)
    pull(leftTilt, tilt(left.speed, prevL), LIGHT, STEP)
    if (body.one) {
      rightTilt.at = leftTilt.at
      rightTilt.speed = leftTilt.speed
    } else {
      pull(rightTilt, tilt(right.speed, prevR), LIGHT, STEP)
    }

    if (time >= next) {
      next += PICTURE
      moments.push({ time, body: copy(body) })
      const [l, r, u] = toPage ? [course.corner, course.corner, course.small] : [course.left, course.right, course.unit]
      if (
        body.one === toPage &&
        isStill(left, l, 0.35) &&
        isStill(right, r, 0.35) &&
        isStill(unit, u, 0.005) &&
        isStill(flat, 0, 0.005) &&
        isStill(leftTilt, 0, 0.2) &&
        isStill(dent, 0, 0.2)
      ) break
    }
  }
  moments.push({ time: moments.at(-1)!.time + PICTURE, body: atRest(course, toPage) })
  return { moments, leaves }
}

/** Where everything is at `time` of a flight, and how fast. */
export function momentAt({ moments }: Flight, time: number): Body {
  const i = moments.findIndex(moment => moment.time > time)
  if (i <= 0) return copy(moments.at(i)!.body)
  const [a, b] = [moments[i - 1]!, moments[i]!]
  const k = Math.max(0, Math.min(1, (time - a.time) / Math.max(1e-6, b.time - a.time)))
  const body = copy(a.body)
  if (a.body.one !== b.body.one) return body
  for (const key of ['left', 'right', 'unit', 'flat', 'leftTilt', 'rightTilt', 'dent'] as const) {
    body[key].at += (b.body[key].at - a.body[key].at) * k
    body[key].speed += (b.body[key].speed - a.body[key].speed) * k
  }
  return body
}
