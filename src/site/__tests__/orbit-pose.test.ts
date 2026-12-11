import { describe, expect, it } from 'vitest'
import { ringBasis, ringScreenTangent } from '../profile/orbitGeometry'
import {
  decayOmega,
  integratePose,
  QUAT_ID,
  releaseTrackball,
  rotateVec,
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

  it('a step along a ring is one angle, not a jump across it', () => {
    const basis = ringBasis(0, 0)
    const tangent = ringScreenTangent(basis, 80, 0.4, 100)
    expect(tangent.perRad).toBeGreaterThan(1)
    const along = tangent.x * tangent.x + tangent.y * tangent.y
    expect(along).toBeCloseTo(1, 5)
  })
})
