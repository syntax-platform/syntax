// The layout of Sema's face, through every pose at once: whatever the numbers, the parts never touch, never leave the head
// and stay a pair. An expression or an animation only changes numbers in a FacePose, so nothing it does can break this.
import { describe, expect, it } from 'vitest'
import { composeFace, Room, seatFace, type FacePose } from '../sema/pixel/faceLayout'
import type { InkCell } from '../sema/pixel/faceSprites'
import { SEMA_SWEEP_FULL } from './sema-face-check'

const SIDES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const
const key = (x: number, y: number) => x * 4096 + y
function touches(a: readonly InkCell[], b: readonly InkCell[]) {
  const set = new Set(a.map(c => key(c[0], c[1])))
  return b.some(([x, y]) => SIDES.some(([i, j]) => set.has(key(x + i, y + j))))
}
const left = (cells: readonly InkCell[]) => Math.min(...cells.map(c => c[0]))
const right = (cells: readonly InkCell[]) => Math.max(...cells.map(c => c[0]))

/** Steps through poses in a fixed order that visits every value of every control against the others. */
function* poses(count: number): Generator<FacePose> {
  let seed = 7
  const pick = <T,>(from: readonly T[]) => { seed = (seed * 48271) % 2147483647; return from[seed % from.length]! }
  for (let i = 0; i < count; i++) {
    const eye = () => ({ w: pick([.2, .3, .36, .42, .46, .6]), h: pick([.09, .15, .22, .4, .5, .6, .7, .9]), tilt: pick([-60, -38, -28, 0, 0, 10, 28, 38]), shut: pick([0, 0, .25, .5, .75, 1]) })
    const one = eye(), twin = pick([true, true, false])
    yield {
      across: pick([12, 14, 16, 18, 20, 21, 22, 24, 27, 30, 36, 40]), eyes: [one, twin ? { ...one, tilt: -one.tilt } : eye()], spread: pick([.2, .3, .37, .42, .5]),
      roll: pick([-30, -9, -5, 0, 0, 7, 30]), happy: pick([true, false]), blush: pick([true, true, false]),
      mouth: { width: pick([.04, .1, .15, .235, .28, .5]), curve: pick([-.1, -.04, 0, .06, .12]), open: pick([0, 0, .05, .2, .36, .46, .8]), skew: pick([0, 0, .04]) },
      scaleX: pick([.85, 1, 1.18]), scaleY: pick([.85, 1, 1.18]),
    }
  }
}
const COUNT = SEMA_SWEEP_FULL ? 60000 : 6000

describe('the layout of the face', () => {
  it('never lets two parts touch, whatever the pose', () => {
    for (const pose of poses(COUNT)) for (const size of [1, .6]) {
      const { eyes, mouth, cheeks } = composeFace(pose, size), tag = JSON.stringify({ pose, size })
      if (eyes.length !== 2 || !mouth.length) expect.fail(`a part is missing: ${tag}`)
      if (touches(eyes[0]!, eyes[1]!)) expect.fail(`the eyes touch: ${tag}`)
      if (eyes.some(eye => touches(eye, mouth))) expect.fail(`the mouth touches an eye: ${tag}`)
      for (const pair of cheeks) if (pair.some(cheek => touches(cheek, mouth))) expect.fail(`a cheek touches the mouth: ${tag}`)
    }
  })

  it('keeps the mouth exactly in the middle and still through a blink', () => {
    for (const pose of poses(COUNT)) {
      const at = (shut: number) => composeFace({ ...pose, eyes: pose.eyes.map(eye => ({ ...eye, shut })) })
      const open = at(0), shut = at(1), tag = JSON.stringify(pose)
      if (left(open.mouth) + right(open.mouth) !== left(open.eyes[0]!) + right(open.eyes[1]!)) expect.fail(`the mouth is off the middle: ${tag}`)
      if (JSON.stringify(open.mouth) !== JSON.stringify(shut.mouth)) expect.fail(`a blink moves the mouth: ${tag}`)
    }
  })

  it('seats the whole face on the head, wherever it looks, at one size', () => {
    const n = 64
    const heads = { round: (x: number, y: number) => Math.hypot(x, y) < 13, narrow: (x: number, y: number) => Math.abs(x) < 7 + y / 4 && Math.abs(y) < 13, flat: (x: number, y: number) => Math.abs(y) < 7 && Math.abs(x) < 13 }
    for (const [name, inside] of Object.entries(heads)) {
      const body = Uint8Array.from({ length: n * n }, (_, i) => inside(i % n + .5 - n / 2, Math.floor(i / n) + .5 - n / 2) ? 1 : 0), room = new Room(n, n, body)
      for (const pose of poses(COUNT / 20)) {
        const seats = [[0, 0], [-40, 0], [12, 9], [3, -14]].map(([x, y]) => seatFace({ ...pose, across: 26 }, { x: n / 2 + x!, y: n / 2 + y! }, room))
        const tag = `${name} ${JSON.stringify(pose)}`
        for (const seat of seats.filter((_, i) => i !== 1)) {
          if (!seat) expect.fail(`no face: ${tag}`)
          else if (![...seat.eyes.flat(), ...seat.mouth, ...seat.cheeks.flat()].every(([x, y]) => room.depth(x, y) >= 2)) expect.fail(`the face is on the outline: ${tag}`)
        }
        const blink = seatFace({ ...pose, across: 26, eyes: pose.eyes.map(eye => ({ ...eye, shut: 1 })) }, { x: n / 2, y: n / 2 }, room)!
        if (JSON.stringify([blink.mouth, blink.cheeks]) !== JSON.stringify([seats[0]!.mouth, seats[0]!.cheeks])) expect.fail(`a blink moves the face: ${tag}`)
        if (seats[0]!.size !== seats[2]!.size) expect.fail(`a glance changes the size of the face: ${tag}`)
      }
    }
  })
})
