import { describe, expect, it } from 'vitest'
import { buildNotchedIslandPath } from '../ui/island'
import {
  CAMERA_DISTANCE,
  heroRingsSize,
  orbitLayout,
  perspectiveScale,
  projectRingPoint,
  RING_RATIO,
  ringBasis,
  ringRatioForAvatar,
  ringScreenReach,
  TAU,
} from '../profile/orbitGeometry'
import { PLANET_PX, profilePlanetSize } from '../profile/ProfileOrbit'
import { AVATAR_PX } from '../profile/ProfileHero'

/* A tiny SVG path reader for the commands the notch builder emits (M, L, A, Z). */

interface Seg {
  start: [number, number]
  end: [number, number]
  /** Unit tangent at the start and at the end, in drawing direction. */
  t0: [number, number]
  t1: [number, number]
  points: [number, number][]
}

function unit(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y) || 1
  return [x / l, y / l]
}

/** SVG arc endpoint to centre parameterisation (no x-axis rotation). */
function arcSeg(
  p0: [number, number],
  rxIn: number,
  ryIn: number,
  large: number,
  sweep: number,
  p1: [number, number],
): Seg {
  let rx = Math.abs(rxIn)
  let ry = Math.abs(ryIn)
  const dx2 = (p0[0] - p1[0]) / 2
  const dy2 = (p0[1] - p1[1]) / 2
  const lambda = (dx2 * dx2) / (rx * rx) + (dy2 * dy2) / (ry * ry)
  if (lambda > 1) {
    rx *= Math.sqrt(lambda)
    ry *= Math.sqrt(lambda)
  }
  const num = rx * rx * ry * ry - rx * rx * dy2 * dy2 - ry * ry * dx2 * dx2
  const den = rx * rx * dy2 * dy2 + ry * ry * dx2 * dx2
  let coef = Math.sqrt(Math.max(0, num / den))
  if (large === sweep) coef = -coef
  const cxp = (coef * (rx * dy2)) / ry
  const cyp = (coef * -(ry * dx2)) / rx
  const cx = cxp + (p0[0] + p1[0]) / 2
  const cy = cyp + (p0[1] + p1[1]) / 2
  const ang = (ux: number, uy: number) => Math.atan2(uy, ux)
  const th0 = ang((dx2 - cxp) / rx, (dy2 - cyp) / ry)
  let dth = ang((-dx2 - cxp) / rx, (-dy2 - cyp) / ry) - th0
  if (sweep === 0 && dth > 0) dth -= TAU
  if (sweep === 1 && dth < 0) dth += TAU
  const dir = Math.sign(dth)
  const tan = (th: number) => unit(-rx * Math.sin(th) * dir, ry * Math.cos(th) * dir)
  const n = Math.max(8, Math.ceil(Math.abs(dth) * Math.max(rx, ry) * 4))
  const points: [number, number][] = []
  for (let i = 0; i <= n; i += 1) {
    const th = th0 + (dth * i) / n
    points.push([cx + rx * Math.cos(th), cy + ry * Math.sin(th)])
  }
  return { start: p0, end: p1, t0: tan(th0), t1: tan(th0 + dth), points }
}

function lineSeg(p0: [number, number], p1: [number, number]): Seg {
  const t = unit(p1[0] - p0[0], p1[1] - p0[1])
  const n = Math.max(1, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 4))
  const points: [number, number][] = []
  for (let i = 0; i <= n; i += 1) {
    points.push([p0[0] + ((p1[0] - p0[0]) * i) / n, p0[1] + ((p1[1] - p0[1]) * i) / n])
  }
  return { start: p0, end: p1, t0: t, t1: t, points }
}

function parsePath(d: string): Seg[] {
  const tokens = d.trim().split(/\s+/)
  const segs: Seg[] = []
  let i = 0
  let cur: [number, number] = [0, 0]
  let first: [number, number] = [0, 0]
  const num = () => Number(tokens[i++])
  while (i < tokens.length) {
    const cmd = tokens[i++]
    if (cmd === 'M') {
      cur = [num(), num()]
      first = cur
    } else if (cmd === 'L') {
      const p: [number, number] = [num(), num()]
      segs.push(lineSeg(cur, p))
      cur = p
    } else if (cmd === 'A') {
      const rx = num()
      const ry = num()
      num() // x-axis rotation, always 0
      const large = num()
      const sweep = num()
      const p: [number, number] = [num(), num()]
      segs.push(arcSeg(cur, rx, ry, large, sweep, p))
      cur = p
    } else if (cmd === 'Z') {
      if (Math.hypot(cur[0] - first[0], cur[1] - first[1]) > 0.01) segs.push(lineSeg(cur, first))
      cur = first
    } else {
      throw new Error(`unexpected path token ${cmd}`)
    }
  }
  return segs
}

function maxJoinAngleDeg(segs: Seg[]): number {
  let worst = 0
  for (let i = 0; i < segs.length; i += 1) {
    const a = segs[i]!
    const b = segs[(i + 1) % segs.length]!
    const dot = Math.max(-1, Math.min(1, a.t1[0] * b.t0[0] + a.t1[1] * b.t0[1]))
    worst = Math.max(worst, (Math.acos(dot) * 180) / Math.PI)
  }
  return worst
}

/* The open hero at each window, matching ProfileHero (widths measured in the browser). */

interface Case {
  name: string
  /** Width the hero gets: the main column beside the data, or the page. */
  width: number
  height: number
  isPhone: boolean
}

const CASES: Case[] = [
  { name: '1440 x 900, main column', width: 716, height: 900, isPhone: false },
  { name: '1440 x 700, main column (short)', width: 716, height: 700, isPhone: false },
  { name: '1024 x 768, one column', width: 976, height: 768, isPhone: false },
  { name: '390 x 844, phone', width: 358, height: 844, isPhone: true },
  { name: '360 x 780, phone', width: 328, height: 780, isPhone: true },
]

function heroFor(c: Case) {
  const avatarSize = c.isPhone ? AVATAR_PX.phone : AVATAR_PX.desk
  const planetMax = c.isPhone ? PLANET_PX.phone.max : PLANET_PX.desk.max
  const clearance = c.isPhone ? 4 : 8
  const heightReserve = c.isPhone ? 300 : 290
  const min = c.isPhone ? 240 : 360
  const max = c.isPhone ? 360 : 660
  const ringsSize = heroRingsSize({
    width: c.width,
    viewportHeight: c.height,
    heightReserve,
    planetMax,
    clearance,
    min,
    max,
  })
  const ringRatio = ringRatioForAvatar(ringsSize, avatarSize, c.isPhone ? 6 : 14)
  const orbit = orbitLayout({ ringsSize, planetMax, clearance, ringRatio })
  return { ringsSize, ringRatio, orbit, avatarSize, heightReserve, min, max }
}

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

  for (const c of CASES) {
    describe(`open hero at ${c.name}`, () => {
      const { ringsSize, ringRatio, orbit, avatarSize, heightReserve, min, max } = heroFor(c)

      it('is as large as the window allows and keeps the stage inside the hero', () => {
        expect(ringsSize).toBeGreaterThanOrEqual(min)
        expect(ringsSize).toBeLessThanOrEqual(max)
        if (ringsSize > min) {
          // Sized with the usual ring spacing; the avatar's spacing moves the
          // inner rings out by a few px at most.
          expect(orbit.stageW).toBeLessThanOrEqual(c.width + 8)
          // The name under the orbit stays in the first screen.
          expect(orbit.stageH).toBeLessThanOrEqual(c.height - heightReserve + 8)
        }
        // The orbit is a wide band, not a ball: much wider than it is tall.
        expect(orbit.stageW).toBeGreaterThan(orbit.stageH * 1.25)
      })

      it('keeps the inner ring clear of the avatar and the rings in order', () => {
        const inner = (ringsSize * ringRatio[0]) / 2
        const farInner = inner * perspectiveScale(-inner, (CAMERA_DISTANCE * ringsSize) / 2)
        expect(farInner - avatarSize / 2).toBeGreaterThanOrEqual((c.isPhone ? 6 : 14) - 1e-9)
        expect(ringRatio[0]).toBeLessThan(ringRatio[1])
        expect(ringRatio[1]).toBeLessThan(ringRatio[2])
      })
    })
  }

  it('gives a short window a smaller ring than a tall one, never a larger', () => {
    // A narrow column is bound by its width (the orbit is a wide band), so
    // height changes nothing there; a wide one is bound by the height.
    const narrowTall = heroFor({ name: 'tall', width: 716, height: 900, isPhone: false }).ringsSize
    const narrowShort = heroFor({ name: 'short', width: 716, height: 700, isPhone: false }).ringsSize
    expect(narrowShort).toBeLessThanOrEqual(narrowTall)
    const tall = heroFor({ name: 'tall', width: 1400, height: 900, isPhone: false }).ringsSize
    const short = heroFor({ name: 'short', width: 1400, height: 560, isPhone: false }).ringsSize
    expect(short).toBeLessThan(tall)
    expect(heroRingsSize({ width: 0, viewportHeight: 0, heightReserve: 0, planetMax: 72, clearance: 8, min: 360, max: 520 })).toBe(520)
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
