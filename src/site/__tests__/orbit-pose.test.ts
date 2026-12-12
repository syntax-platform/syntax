import { describe, expect, it } from 'vitest'
import { ringBasis, ringScreenTangent } from '../profile/orbitGeometry'
import {
  arcballDelta,
  capPose,
  coastOmega,
  decayOmega,
  easePoseHome,
  grabDelta,
  integratePose,
  poseAngle,
  preparedSpin,
  QUAT_ID,
  releaseArcball,
  releaseTrackball,
  rotateVec,
  SPIN_COAST_MAX,
  SPIN_WIND_SEC,
  strokeSpeed,
  trackballDelta,
} from '../profile/orbitPose'

describe('the orbit turns with the pointer', () => {
  it('leaves a vector where it is when nothing has turned', () => {
    expect(rotateVec([0, 0, 1], QUAT_ID)).toEqual([0, 0, 1])
  })

  it('a drag to the right carries the front of the orbit to the right', () => {
    const radius = 100
    const turned = rotateVec([0, 0, 1], trackballDelta((radius * Math.PI) / 2, 0, radius))
    expect(turned[0]).toBeCloseTo(1, 5)
    expect(turned[1]).toBeCloseTo(0, 5)
    expect(turned[2]).toBeCloseTo(0, 5)
  })

  it('a drag down carries the front of the orbit down', () => {
    const radius = 100
    const turned = rotateVec([0, 0, 1], trackballDelta(0, (radius * Math.PI) / 2, radius))
    expect(turned[0]).toBeCloseTo(0, 5)
    expect(turned[1]).toBeCloseTo(1, 5)
    expect(turned[2]).toBeCloseTo(0, 5)
  })

  it('a flick keeps turning, then friction stops it', () => {
    const omega = releaseTrackball(
      [
        { t: 0, x: 0, y: 0 },
        { t: 50, x: 40, y: 0 },
      ],
      50,
      200,
    )
    expect(omega[1]).toBeGreaterThan(0)
    expect(omega[0]).toBeCloseTo(0, 5)
    const spun = rotateVec([0, 0, 1], integratePose(QUAT_ID, omega, 0.05))
    expect(spun[0]).toBeGreaterThan(0)
    let left = omega
    for (let i = 0; i < 80; i += 1) left = decayOmega(left, 0.2)
    expect(left).toEqual([0, 0, 0])
  })

  it('a drag that stops before release throws nothing', () => {
    expect(
      releaseTrackball(
        [
          { t: 0, x: 0, y: 0 },
          { t: 40, x: 30, y: 0 },
        ],
        200,
        200,
      ),
    ).toEqual([0, 0, 0])
  })

  it('a stroke across the middle tips, and a stroke along the rim rolls', () => {
    const radius = 100
    const tipped = rotateVec([0, 0, 1], arcballDelta(0, 0, radius, 0, radius))
    expect(tipped[0]).toBeCloseTo(1, 5)
    expect(tipped[1]).toBeCloseTo(0, 5)
    const down = rotateVec([0, 0, 1], arcballDelta(0, 0, 0, radius, radius))
    expect(down[1]).toBeCloseTo(1, 5)
    expect(down[0]).toBeCloseTo(0, 5)
    // Along the rim the axis is the one through Sema, so the orbit turns.
    const rolled = rotateVec([1, 0, 0], arcballDelta(radius, 0, 0, radius, radius))
    expect(rolled[0]).toBeCloseTo(0, 5)
    expect(rolled[1]).toBeCloseTo(1, 5)
    expect(rolled[2]).toBeCloseTo(0, 5)
  })

  it('a hard flick coasts at the cap, and a gentle one stays slower, then it winds down', () => {
    const hard = releaseArcball(
      [
        { t: 0, x: 0, y: 0 },
        { t: 20, x: 80, y: 0 },
      ],
      20,
      200,
    )
    expect(Math.hypot(hard[0], hard[1], hard[2])).toBeCloseTo(SPIN_COAST_MAX, 5)
    const slow = releaseArcball(
      [
        { t: 0, x: 0, y: 0 },
        { t: 120, x: 12, y: 0 },
      ],
      120,
      200,
    )
    const slowSpeed = Math.hypot(slow[0], slow[1], slow[2])
    expect(slowSpeed).toBeGreaterThan(0.1)
    expect(slowSpeed).toBeLessThan(SPIN_COAST_MAX)
    // A rim stroke leaves a turn about the axis through Sema, not only a tip.
    const roll = releaseArcball(
      [
        { t: 0, x: 200, y: 0 },
        { t: 100, x: 0, y: 200 },
      ],
      100,
      200,
    )
    expect(Math.abs(roll[2])).toBeGreaterThan(Math.abs(roll[0]))
    expect(Math.abs(roll[2])).toBeGreaterThan(Math.abs(roll[1]))
    expect(
      releaseArcball(
        [
          { t: 0, x: 0, y: 0 },
          { t: 40, x: 30, y: 0 },
        ],
        240,
        200,
      ),
    ).toEqual([0, 0, 0])
    let left: [number, number, number] = [SPIN_COAST_MAX, 0, 0]
    for (let i = 0; i < 120; i += 1) left = decayOmega(left, 0.2, SPIN_WIND_SEC) as [number, number, number]
    expect(left).toEqual([0, 0, 0])
  })

  it('a grab carries the planet onto the pointer and around Sema', () => {
    const planet = [120, 0, 0] as const
    const turned = rotateVec(planet, grabDelta(planet, 0, 120, 360))
    expect(turned[1]).toBeGreaterThan(80)
    expect(Math.hypot(turned[0], turned[1], turned[2])).toBeCloseTo(120, 3)
    const kept = coastOmega(
      [
        { t: 0, w: [0, 2, 0] },
        { t: 80, w: [0, 2, 0] },
      ],
      80,
    )
    expect(kept[1]).toBeGreaterThan(1)
    expect(Math.hypot(kept[0], kept[1], kept[2])).toBeLessThanOrEqual(SPIN_COAST_MAX + 1e-6)
  })

  it('a flick becomes a prepared spin that stays on the orbit', () => {
    const slow = preparedSpin(0.4)
    const mid = preparedSpin(1.6)
    const fast = preparedSpin(4)
    expect(slow.kind).toBe('glide')
    expect(mid.kind).toBe('orbit')
    expect(fast.kind).toBe('globe')
    expect(Math.abs(slow.theta)).toBeLessThan(Math.abs(mid.theta))
    expect(Math.abs(mid.theta)).toBeLessThan(Math.abs(fast.theta))
    expect(preparedSpin(-1.2).theta).toBeLessThan(0)
    expect(preparedSpin(0).theta).toBe(0)
    expect(Math.hypot(...fast.omega)).toBeLessThan(0.45)
    // A finger that runs off the screen and stops still keeps the flick.
    expect(
      strokeSpeed(
        [
          { t: 0, v: 1.8 },
          { t: 40, v: 1.8 },
          { t: 200, v: 0.01 },
        ],
        210,
      ),
    ).toBeCloseTo(1.8)
    expect(strokeSpeed([{ t: 0, v: 1.8 }], 500)).toBe(0)
    let pose = integratePose(QUAT_ID, fast.omega, 4)
    for (let i = 0; i < 180; i += 1) {
      pose = capPose(easePoseHome(integratePose(pose, fast.omega, 1 / 60), 1 / 60, 2.2))
    }
    expect(poseAngle(pose)).toBeLessThanOrEqual(0.2 + 1e-6)
    expect(poseAngle(pose)).toBeGreaterThan(0.05)
  })

  it('a step along a ring is one angle, not a jump across it', () => {
    const basis = ringBasis(0, 0)
    const tangent = ringScreenTangent(basis, 80, 0.4, 100)
    expect(tangent.perRad).toBeGreaterThan(1)
    const along = tangent.x * tangent.x + tangent.y * tangent.y
    expect(along).toBeCloseTo(1, 5)
  })
})
