import { describe, expect, it } from 'vitest'
import {
  dragTurn,
  fanOut,
  fitScale,
  holdTurn,
  OrbitSpin,
  quatFromTurn,
  QUAT_ID,
  rotateVec,
  SPIN_TOP,
  throwSpeed,
  turnOf,
  type Vec3,
} from '../profile/orbitPose'

const R = 200
const size = (v: Vec3) => Math.hypot(v[0], v[1], v[2])
const CENTRE: Vec3 = [0, 0, 1]

/** Drags in a straight line through the middle of the orbit at `pxPerSec`, then lets go. */
function flick(dirX: number, dirY: number, pxPerSec: number): OrbitSpin {
  const spin = new OrbitSpin()
  spin.grab(2)
  const frame = 1 / 60
  const step = pxPerSec * frame
  let t = 0
  for (let i = 0; i < 12; i += 1) {
    const from = -5 + i * step
    spin.turn(dragTurn(dirX * from, dirY * from, dirX * step, dirY * step, R, 1), t)
    spin.step(frame)
    t += frame * 1000
  }
  spin.release(t, CENTRE)
  return spin
}

describe('the orbit turns the way the hand moves', () => {
  const front: Vec3 = [0, 0, 1]
  it.each([
    ['right', 1, 0],
    ['left', -1, 0],
    ['down', 0, 1],
    ['up', 0, -1],
    ['down and right', Math.SQRT1_2, Math.SQRT1_2],
  ])('a pull %s carries the front of the orbit that way', (_name, dx, dy) => {
    const moved = rotateVec(front, quatFromTurn(dragTurn(0, 0, dx * 40, dy * 40, R, 1)))
    expect(moved[0]).toBeCloseTo(dx * Math.sin(0.2), 4)
    expect(moved[1]).toBeCloseTo(dy * Math.sin(0.2), 4)
  })

  it('a pull along the rim rolls the orbit, and outside the rim it keeps rolling with no jump', () => {
    const rim = dragTurn(-R, 0, 0, 10, R, 1)
    expect(Math.abs(rim[2])).toBeGreaterThan(Math.abs(rim[0]))
    const outside = dragTurn(-R * 1.6, 0, 0, 10, R, 1)
    expect(outside[0]).toBeCloseTo(rim[0], 6)
    expect(outside[2]).toBeCloseTo(rim[2], 6)
  })

  it('the far half follows the hand too', () => {
    const moved = rotateVec([0, 0, -1], quatFromTurn(dragTurn(0, 0, 40, 0, R, -1)))
    expect(moved[0]).toBeGreaterThan(0)
  })

  it('a held point is put back under the hand, and let be once the hand is outside', () => {
    const at: Vec3 = [0, 0, R]
    const moved = rotateVec(at, quatFromTurn(holdTurn(at, 0, 0, 60, 90, R, 1)))
    expect(moved[0]).toBeCloseTo(60, 3)
    expect(moved[1]).toBeCloseTo(90, 3)
    expect(holdTurn(at, 0, 0, 0, R * 1.4, R, 1)).toEqual([0, 0, 0])
  })
})

describe('letting go keeps the momentum', () => {
  it('the same flick in any direction leaves the same speed, at the hand\'s own pace', () => {
    const speeds = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [Math.SQRT1_2, -Math.SQRT1_2],
    ].map(([x, y]) => size(flick(x!, y!, 800).speeds[2]))
    for (const speed of speeds) expect(speed).toBeCloseTo(speeds[0]!, 3)
    expect(speeds[0]).toBeGreaterThan((800 / R) * 0.7)
    expect(speeds[0]).toBeLessThan((800 / R) * 1.4)
  })

  it('the turn carries on with no jump, always slowing, and goes most of the way round or more', () => {
    const spin = flick(0, 1, 1200)
    let before = size(spin.speeds[2])
    let travelled = 0
    for (let i = 0; i < 90; i += 1) {
      spin.step(1 / 60)
      const now = size(spin.speeds[2])
      travelled += now / 60
      expect(now).toBeLessThanOrEqual(before + 0.02)
      expect(before - now).toBeLessThan(before * 0.08 + 0.02)
      before = now
    }
    expect(travelled).toBeGreaterThan(Math.PI)
  })

  it('it comes back to its resting tilt and stays there, at any frame rate', () => {
    for (const frame of [1 / 144, 1 / 60, 1 / 20]) {
      const spin = flick(0.3, 1, 1500)
      for (let t = 0; t < 14; t += frame) spin.step(frame)
      for (const ring of spin.rings) expect(size(turnOf(ring))).toBeLessThan(0.03)
      expect(size(spin.speeds[0])).toBeLessThan(0.03)
    }
  })

  it('a hand that rested first throws nothing, and a wild one is capped', () => {
    const moves = [
      { t: 0, w: [0, 0, 0] as Vec3 },
      { t: 16, w: [0, 2, 0] as Vec3 },
    ]
    expect(throwSpeed(moves, 200)).toEqual([0, 0, 0])
    expect(size(throwSpeed(moves, 16))).toBeCloseTo(SPIN_TOP, 5)
    expect(throwSpeed([], 0)).toEqual([0, 0, 0])
  })

  it('grabbing a spinning orbit stops it in the hand', () => {
    const spin = flick(1, 0, 900)
    spin.step(0.1)
    const pose = spin.rings[1]
    spin.grab(1)
    expect(spin.rings[1]).toBe(pose)
    expect(size(spin.speeds[1])).toBe(0)
  })
})

describe('every throw fans the rings out in its own way', () => {
  const w: Vec3 = [0, 6, 0]
  it('the ring in the hand keeps the throw; the others lean away from it', () => {
    const spun = fanOut(w, [0.6, 0, 0.8], 2)
    expect(spun[2]).toEqual(w)
    expect(spun[0]).not.toEqual(spun[1])
  })

  it('where it was thrown from and how hard both change it', () => {
    const lean = (throwW: Vec3, at: Vec3) => {
      const a = fanOut(throwW, at, 2)[0]
      return Math.acos(Math.min(1, (a[0] * throwW[0] + a[1] * throwW[1] + a[2] * throwW[2]) / (size(a) * size(throwW))))
    }
    expect(lean(w, [0.9, 0, 0.43])).not.toBeCloseTo(lean(w, [0.2, 0, 0.98]), 2)
    expect(lean(w, [0.5, 0, 0.87])).toBeGreaterThan(lean([0, 1, 0], [0.5, 0, 0.87]))
  })

  it('no throw leaves the orbit where it was', () => {
    const spin = new OrbitSpin()
    spin.grab(0)
    spin.release(0, CENTRE)
    spin.step(0.1)
    expect(spin.rings[0]).toEqual(QUAT_ID)
  })
})

describe('a turned ring always fits', () => {
  it('is whole at rest and never reaches past its room', () => {
    expect(fitScale(0.7, 1)).toBeGreaterThan(0.99)
    for (let reach = 0.1; reach < 4; reach += 0.1) expect(reach * fitScale(reach, 1)).toBeLessThanOrEqual(1)
  })
})
