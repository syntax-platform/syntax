import { describe, expect, it } from 'vitest'
import { buildNotchedIslandPath } from '../ui/island'
import {
  CAMERA_DISTANCE,
  perspectiveScale,
  projectRingPoint,
  RING_RATIO,
  ringBasis,
  ringScreenReach,
  TAU,
} from '../profile/orbitGeometry'
import { PLANET_PX, profilePlanetSize } from '../profile/ProfileOrbit'

describe('round orbit hole', () => {
  it('keeps the circular notch unchanged when no vertical offset is given', () => {
    const plain = buildNotchedIslandPath({ width: 520, height: 400, notchSize: 144, notchGap: 12 })
    const zero = buildNotchedIslandPath({
      width: 520,
      height: 400,
      notchSize: 144,
      notchGap: 12,
      notchOffsetY: 0,
      notchSquash: 1,
    })
    expect(zero.path).toBe(plain.path)
    expect(zero.notchDepth).toBe(zero.notchRadius)
  })

  it('lifts the notch centre above the edge by notchOffsetY', () => {
    const geo = buildNotchedIslandPath({
      width: 520,
      height: 400,
      notchSize: 300,
      notchGap: 20,
      notchOffsetY: 12,
    })
    expect(geo.hasNotch).toBe(true)
    expect(geo.notchRadius).toBe(170)
    expect(geo.notchDepth).toBe(158)
    expect(geo.cy).toBe(-11)
  })

  it('still squashes the notch and fillet arcs vertically', () => {
    const geo = buildNotchedIslandPath({
      width: 520,
      height: 400,
      notchSize: 300,
      notchGap: 20,
      notchSquash: 0.6,
    })
    expect(geo.path).toContain('A 170 102 0 0 0')
    expect(geo.path).toContain('A 10 6 0 0 1')
  })

  it('projects every ring through one perspective camera: the near side larger, the far side smaller', () => {
    const outer = 100
    const { reach } = ringScreenReach(outer, outer)
    for (const ring of [0, 1, 2] as const) {
      const r = outer * RING_RATIO[ring]
      for (let t = 0; t < 400; t += 3.7) {
        const basis = ringBasis(ring, t)
        for (let i = 0; i < 64; i += 1) {
          const p = projectRingPoint(basis, r, (i / 64) * TAU, outer)
          // The whole scene stays inside one circle, so the hole can be round.
          expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(reach + 1e-9)
          expect(Math.abs(p.zNorm)).toBeLessThanOrEqual(1 + 1e-9)
          expect(p.depthScale).toBeCloseTo(perspectiveScale(r * p.zNorm, CAMERA_DISTANCE * outer), 9)
          // In front of the avatar plane: scaled up; behind: scaled down.
          if (p.zNorm > 0.01) expect(p.depthScale).toBeGreaterThan(1)
          if (p.zNorm < -0.01) expect(p.depthScale).toBeLessThan(1)
        }
      }
    }
    // A ring tipped toward the viewer: its near point lands further from the
    // centre than its far point.
    const tipped = { u: [1, 0, 0] as const, v: [0, 0.5, Math.sqrt(0.75)] as const }
    const near = projectRingPoint(tipped, outer, Math.PI / 2, outer)
    const far = projectRingPoint(tipped, outer, -Math.PI / 2, outer)
    expect(Math.abs(near.y)).toBeGreaterThan(Math.abs(far.y) * 1.3)
  })

  it('spreads the rings 1 : 1.45 : 1.95', () => {
    expect(RING_RATIO[1] / RING_RATIO[0]).toBeCloseTo(1.45, 5)
    expect(RING_RATIO[2] / RING_RATIO[0]).toBeCloseTo(1.95, 5)
  })

  it('turns each ring plane about a different axis over time', () => {
    const normalAt = (ring: 0 | 1 | 2, t: number) => {
      const { u, v } = ringBasis(ring, t)
      return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    }
    for (const ring of [0, 1, 2] as const) {
      const a = normalAt(ring, 0)
      const b = normalAt(ring, 6)
      const dot = a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!
      expect(dot).toBeLessThan(0.995)
    }
  })

  it('makes planets differ a lot in size: the largest several times the smallest', () => {
    const { min, max } = PLANET_PX.desk
    expect(profilePlanetSize(25, 25, min, max)).toBe(max)
    expect(profilePlanetSize(0, 25, min, max)).toBe(min)
    // Half the lessons is about a third of the way up the range.
    const half = profilePlanetSize(12.5, 25, min, max)
    expect(half).toBeLessThan(min + (max - min) * 0.4)
    expect(max / min).toBeGreaterThanOrEqual(4)
  })
})
