import { going, HEAVY, isStill, LIGHT, pull, pushFor, SOLID, type Going } from '../../ui/motion/springs'

/**
 * How the two halves of the S become the S, and part again: their whole way, worked out before it is shown (halves.ts).
 *
 * To a page: the left half stays at its end of the row and waits. The right one draws back, runs to it under the names and
 * hits it. Now they are the S, which stands there whole for a moment, leans back, goes to the corner and lands. Home: it
 * crouches in the corner and springs out; the left half catches its end of the row, and the right one goes on to the other
 * with the speed they had. Nothing here follows a curve: things have weight and are pushed, pulled and hit, so it can be
 * turned round at any moment and goes on with the speed it has.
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

/** A half and the whole S draw back this long, and this far, before they go. */
const DRAWS_BACK = 0.075
const BACK = 9
const CROUCH = 0.07
/** The right half is on its way this long when it goes all of it. */
const RUNS = 0.235
const SPRINGS_OUT = 0.21
/** Turned round, it is not torn back: nothing is pushed harder than this. */
const HARDEST = 26000
/** The S stands whole this long before it goes: the moment all of it is for. */
const WHOLE = 0.105
/** Where they lock, the S is this much of the size of the halves in the row. */
const LOCKED = 0.9
const STEP = 1 / 480
const PICTURE = 1 / 60
const LONGEST = 1.3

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
  /** When the S leaves the row for the corner, or the first half has it again: from then on that place is free. */
  leaves: number
}

const between = (at: number, most: number) => Math.max(-most, Math.min(most, at))

/** Everything from `start` on. In a hurry it does not draw back and hardly stands still. */
export function fly(start: Body, course: Course, toPage: boolean, hurry: boolean): Flight {
  const body = copy(start)
  const { left, right, unit, flat, leftTilt, rightTilt, dent } = body
  const moments: Moment[] = [{ time: 0, body: copy(body) }]
  const locked = course.unit * LOCKED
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
      const way = right.at - left.at
      push = -Math.min(HARDEST, -pushFor(-way, right.speed, RUNS * Math.sqrt(Math.max(0.12, Math.min(1.1, way / (course.right - course.left))))))
    } else if (to === 'run') {
      const way = course.left - left.at
      push = Math.min(HARDEST, pushFor(way, left.speed, SPRINGS_OUT * Math.sqrt(Math.max(0.12, Math.min(1.1, way / (course.left - course.corner))))))
    } else if (to === 'go') leaves = time
  }
  enter(phase, 0)

  for (let time = STEP; time < LONGEST; time += STEP) {
    const speeds = [left.speed, right.speed] as const
    const phaseFor = time - since
    if (toPage) {
      if (phase === 'back') {
        pull(left, course.left - 2, SOLID, STEP)
        pull(right, course.right + BACK, LIGHT, STEP)
        if (phaseFor > DRAWS_BACK) enter('run', time)
      } else if (phase === 'run') {
        pull(left, course.left + 3, SOLID, STEP)
        right.speed += push * STEP
        right.at += right.speed * STEP
        if (right.at <= left.at) {
          // They are one from here, and what the hit leaves over goes into them.
          body.one = true
          const hit = Math.min(1.1, Math.abs(right.speed - left.speed) / 3600)
          left.speed = right.speed = -230 * hit
          flat.speed += 3.6 * hit
          right.at = left.at
          enter('whole', time)
          moments.push({ time, body: copy(body) })
        }
      } else {
        const to = phase === 'whole' ? course.left : phase === 'lean' ? course.left + 8 : course.corner
        pull(left, to, phase === 'go' ? HEAVY : SOLID, STEP)
        if (phase === 'whole' && phaseFor > (hurry ? 0.03 : WHOLE)) enter('lean', time)
        else if (phase === 'lean' && phaseFor > (hurry ? 0.02 : 0.05)) enter('go', time)
        if (phase === 'go' && !landed && left.at - course.corner < 9) {
          landed = true
          flat.speed += 1.5
          dent.speed += 105
        }
      }
    } else if (phase === 'back') {
      pull(left, course.corner - 5, SOLID, STEP)
      flat.speed += 90 * STEP
      if (phaseFor > CROUCH) enter('run', time)
    } else if (phase === 'run') {
      left.speed += push * STEP
      left.at += left.speed * STEP
      if (left.at >= course.left) {
        body.one = false
        right.at = left.at
        right.speed = left.speed
        left.speed = 190
        flat.speed += 1.6
        enter('grip', time)
        leaves = time
        moments.push({ time, body: copy(body) })
      }
    } else {
      pull(left, course.left, SOLID, STEP)
      pull(right, course.right, HEAVY, STEP)
    }
    if (body.one) Object.assign(right, left)
    pull(unit, body.one ? (toPage && phase !== 'go' ? locked : toPage ? course.small : locked) : toPage ? locked : course.unit, body.one && !toPage ? HEAVY : SOLID, STEP)
    pull(flat, 0, LIGHT, STEP)
    pull(dent, 0, LIGHT, STEP)
    // What is set going hangs back, and what is stopped swings on.
    const tilt = (now: number, was: number) => between(((was - now) / STEP) * 0.00033, 7)
    pull(leftTilt, tilt(left.speed, speeds[0]), LIGHT, STEP)
    pull(rightTilt, body.one ? leftTilt.at : tilt(right.speed, speeds[1]), LIGHT, STEP)
    if (body.one) Object.assign(rightTilt, leftTilt)

    if (time >= next) {
      next += PICTURE
      moments.push({ time, body: copy(body) })
      const [l, r, u] = toPage ? [course.corner, course.corner, course.small] : [course.left, course.right, course.unit]
      if (body.one === toPage && isStill(left, l, 0.2) && isStill(right, r, 0.2) && isStill(unit, u, 0.004) && isStill(flat, 0, 0.004) && isStill(leftTilt, 0, 0.15) && isStill(dent, 0, 0.15)) break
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
  const k = (time - a.time) / (b.time - a.time)
  const body = copy(a.body)
  for (const key of ['left', 'right', 'unit', 'flat', 'leftTilt', 'rightTilt', 'dent'] as const) {
    body[key].at += (b.body[key].at - a.body[key].at) * k
    body[key].speed += (b.body[key].speed - a.body[key].speed) * k
  }
  return body
}
