import { describe, expect, it } from 'vitest'
import {
  createTrackball,
  dragRotation,
  FREE_SPIN_FRICTION_SEC,
  FREE_SPIN_MAX_OMEGA,
  INTRO_MS,
  INTRO_START,
  introFrame,
  introPlanet,
  introTotalMs,
  orientBasis,
  QUAT_IDENTITY,
  quatAngle,
  quatExp,
  quatFromAxisAngle,
  quatLog,
  quatMul,
  quatNormalize,
  quatRotate,
  releaseOmega,
  SETTLE_DELAY_SEC,
  stepTrackball,
  trackballAtRest,
  type Quat,
  type TrackballState,
} from '../profile/orbitTrackball'
import { projectRingPoint, ringBasis } from '../profile/orbitGeometry'

/** P4: the Profile orbit turns freely, any way, like a gyroscope toy in the hand. */

const near = (a: readonly number[], b: readonly number[], eps = 1e-6) =>
  a.every((v, i) => Math.abs(v - b[i]!) < eps)

describe('free trackball: the turn follows the drag', () => {
  it('a drag right turns the near side right; a drag down turns it down', () => {
    const front = [0, 0, 1] as const
    const right = quatRotate(dragRotation(30, 0, 100), front)
    expect(right[0]).toBeGreaterThan(0.25)
    expect(Math.abs(right[1])).toBeLessThan(1e-9)
    const down = quatRotate(dragRotation(0, 30, 100), front)
    expect(down[1]).toBeGreaterThan(0.25)
    expect(Math.abs(down[0])).toBeLessThan(1e-9)
  })

  it('a diagonal drag turns about the axis at right angles to it, by length over radius', () => {
    const q = dragRotation(30, 40, 100)
    expect(quatAngle(q)).toBeCloseTo(0.5, 9)
    const axis = quatLog(q)
    // Axis at right angles to the drag (3, 4) in the screen plane.
    expect(axis[0] * 30 + axis[1] * 40).toBeCloseTo(0, 9)
    expect(axis[2]).toBeCloseTo(0, 9)
  })

  it('many turns in every direction never flip or drift off unit length (no gimbal lock)', () => {
    let q: Quat = QUAT_IDENTITY
    const v = [0.3, -0.5, 0.81] as const
    for (let i = 0; i < 4000; i += 1) {
      const a = i * 0.731
      q = quatNormalize(quatMul(dragRotation(Math.cos(a) * 9, Math.sin(a * 1.3) * 9, 120), q))
      expect(Math.hypot(q[0], q[1], q[2], q[3])).toBeCloseTo(1, 9)
    }
    // Rotation keeps lengths.
    const r = quatRotate(q, v)
    expect(Math.hypot(...r)).toBeCloseTo(Math.hypot(...v), 9)
    // Straight up through the pole and over: smooth, no flip of the turn direction.
    let p: Quat = QUAT_IDENTITY
    let last = quatRotate(p, [0, 0, 1])
    for (let i = 0; i < 200; i += 1) {
      p = quatNormalize(quatMul(dragRotation(0, -2, 100), p))
      const now = quatRotate(p, [0, 0, 1])
      expect(Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2])).toBeLessThan(0.03)
      last = now
    }
  })

  it('log and exp undo each other and take the short way round', () => {
    const q = quatFromAxisAngle([0.2, 0.9, -0.4], 1.7)
    expect(near(quatExp(quatLog(q)), q)).toBe(true)
    const negated: Quat = [-q[0], -q[1], -q[2], -q[3]]
    expect(near(quatLog(negated), quatLog(q))).toBe(true)
    expect(quatAngle(quatFromAxisAngle([1, 0, 0], 5))).toBeCloseTo(2 * Math.PI - 5, 9)
  })

  it('the ring bases turn with the system, so depth follows the free orientation', () => {
    const basis = ringBasis(2, 0)
    const flipped = orientBasis(quatFromAxisAngle([1, 0, 0], Math.PI), basis)
    // Half a turn about x: what was near is now far.
    const before = projectRingPoint(basis, 100, Math.PI / 2, 100)
    const after = projectRingPoint(flipped, 100, Math.PI / 2, 100)
    expect(Math.sign(before.zNorm)).toBe(-Math.sign(after.zNorm))
    expect(before.behind).toBe(!after.behind)
    expect(orientBasis(QUAT_IDENTITY, basis)).toBe(basis)
  })
})

describe('free trackball: a flick coasts, slows smoothly, then settles back', () => {
  const flick = (omega: readonly [number, number, number]): TrackballState => ({ q: QUAT_IDENTITY, omega, idle: 0 })

  it('a flick keeps turning and slows by friction; no sudden stop', () => {
    let s = flick([0, 8, 0])
    const speeds: number[] = []
    for (let i = 0; i < 60; i += 1) {
      s = stepTrackball(s, 1 / 60)
      speeds.push(Math.hypot(...s.omega))
    }
    for (let i = 1; i < speeds.length; i += 1) expect(speeds[i]).toBeLessThan(speeds[i - 1]!)
    // One second in, free of the settling pull: about exp(-1 / friction) is left.
    expect(speeds[speeds.length - 1]! / 8).toBeCloseTo(Math.exp(-1 / FREE_SPIN_FRICTION_SEC), 1)
    expect(quatAngle(s.q)).toBeGreaterThan(1)
  })

  it('left alone it settles back to the resting tilt, without overshoot, and then rests exactly', () => {
    let s: TrackballState = { q: quatFromAxisAngle([1, 0.4, 0], 2.2), omega: [0, 0, 0], idle: 0 }
    const angles: number[] = []
    for (let i = 0; i < 60 * 12; i += 1) {
      s = stepTrackball(s, 1 / 60)
      angles.push(quatAngle(s.q))
    }
    // Held for the settle delay, then a steady, monotone return.
    expect(angles[Math.floor(SETTLE_DELAY_SEC * 60) - 2]).toBeCloseTo(2.2, 6)
    for (let i = 1; i < angles.length; i += 1) expect(angles[i]).toBeLessThanOrEqual(angles[i - 1]! + 1e-9)
    // Halfway home in about three seconds; home by twelve.
    expect(angles[60 * 4]).toBeLessThan(1.2)
    expect(trackballAtRest(s)).toBe(true)
  })

  it('a slow frame never jumps: one long step equals many short ones', () => {
    const a = stepTrackball(flick([2, -3, 0]), 0.5)
    let b = flick([2, -3, 0])
    for (let i = 0; i < 10; i += 1) b = stepTrackball(b, 0.05)
    expect(near(a.q, b.q, 1e-9)).toBe(true)
  })

  it('release speed comes from the last 90 ms of the drag; a drag held still throws nothing', () => {
    const samples = [
      { t: 0, x: 0, y: 0 },
      { t: 200, x: 10, y: 0 },
      { t: 250, x: 30, y: 0 },
      { t: 300, x: 50, y: 0 },
    ]
    const w = releaseOmega(samples, 300, 100)
    // The sample at 200 ms is past the window: 20 px in 50 ms over a 100 px ball, 4 rad/s about y.
    expect(w[1]).toBeCloseTo(4, 6)
    expect(releaseOmega(samples, 500, 100)).toEqual([0, 0, 0])
    const wild = releaseOmega([{ t: 0, x: 0, y: 0 }, { t: 20, x: 2000, y: 0 }], 20, 100)
    expect(Math.hypot(...wild)).toBeCloseTo(FREE_SPIN_MAX_OMEGA, 6)
    expect(createTrackball().q).toBe(QUAT_IDENTITY)
  })
})

describe('the first look: rings sweep in, planets land', () => {
  it('starts tilted, ends exactly at rest, in well under a second and a half', () => {
    expect(quatAngle(INTRO_START)).toBeGreaterThan(1)
    expect(near(introFrame(0).q, INTRO_START)).toBe(true)
    expect(introFrame(INTRO_MS).q).toBe(QUAT_IDENTITY)
    expect(introFrame(INTRO_MS).done).toBe(true)
    for (const n of [1, 3, 6, 12, 40]) expect(introTotalMs(n)).toBeLessThanOrEqual(1300)
  })

  it('the sweep is one move: the angle to rest only ever falls', () => {
    let last = Infinity
    for (let ms = 0; ms <= INTRO_MS; ms += 10) {
      const a = quatAngle(introFrame(ms).q)
      expect(a).toBeLessThanOrEqual(last + 1e-9)
      last = a
    }
  })

  it('each planet arrives along its ring and lands at its place, full size', () => {
    const first = introPlanet(0, 0, 6)
    expect(first.lead).toBeLessThan(-0.5)
    expect(first.scale).toBe(0)
    const end = introPlanet(introTotalMs(6), 5, 6)
    expect(end).toEqual({ lead: -0, scale: 1, opacity: 1 })
  })
})
