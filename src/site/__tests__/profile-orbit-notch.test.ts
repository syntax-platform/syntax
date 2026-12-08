import { describe, expect, it } from 'vitest'
import { buildNotchedIslandPath, type NotchAlign } from '../ui/island'
import {
  CAMERA_DISTANCE,
  cornerNotchReach,
  orbitLayout,
  perspectiveScale,
  profileRingsSize,
  projectRingPoint,
  RING_RATIO,
  ringBasis,
  ringRatioForAvatar,
  ringScreenReach,
  TAU,
  SPLIT_HEIGHT_RESERVE,
  SPLIT_RINGS_MAX,
  SPLIT_RINGS_MIN,
} from '../profile/orbitGeometry'
import { PLANET_PX } from '../profile/ProfileOrbit'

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

/* Page layout at each viewport, matching ProfilePage (page widths measured in the browser). */

interface Case {
  viewport: number
  heroWidth: number
  isPhone: boolean
  twoCol: boolean
  /** Window height for short desk windows; absent means tall enough. */
  height?: number
}

const CASES: Case[] = [
  { viewport: 1440, heroWidth: 1100, isPhone: false, twoCol: true },
  { viewport: 1024, heroWidth: 976, isPhone: false, twoCol: true },
  // Short desk windows (P2): the orbit shrinks within limits so the hero and
  // the hole fit with the tabs below still in view.
  { viewport: 1440, heroWidth: 1100, isPhone: false, twoCol: true, height: 640 },
  { viewport: 1280, heroWidth: 1100, isPhone: false, twoCol: true, height: 600 },
  { viewport: 1024, heroWidth: 976, isPhone: false, twoCol: true, height: 600 },
  { viewport: 768, heroWidth: 720, isPhone: false, twoCol: false },
  { viewport: 390, heroWidth: 358, isPhone: true, twoCol: false },
  { viewport: 360, heroWidth: 328, isPhone: true, twoCol: false },
]

function layoutFor(c: Case) {
  // UI-FINAL section 5: the avatar is 144px on desk and 120px on a phone, always.
  const avatarSize = c.isPhone ? 120 : 144
  const planetMax = c.isPhone ? PLANET_PX.phone.max : PLANET_PX.desk.max
  const clearance = c.isPhone ? 8 : 12
  const seamHalf = c.isPhone ? 8 : 12
  const ringsSize = profileRingsSize({
    heroWidth: c.heroWidth,
    isPhone: c.isPhone,
    twoCol: c.twoCol,
    avatarSize,
    planetMax,
    clearance,
    seamHalf,
    viewportHeight: c.height ?? 0,
  })
  const ringRatio = ringRatioForAvatar(ringsSize, avatarSize, c.isPhone ? 2 : 14)
  const orbit = orbitLayout({ ringsSize, planetMax, clearance })
  return { ringsSize, avatarSize, ringRatio, planetMax, clearance, seamHalf, orbit }
}

/**
 * Every tab that carries part of the round hole, with the orbit centre in
 * that tab's own (unflipped) coordinates. The top tab's outline is drawn
 * flipped, which mirrors it and keeps every distance.
 */
function tabsFor(c: Case) {
  const { ringsSize, orbit, seamHalf } = layoutFor(c)
  const holeDepth = orbit.notchRadius - seamHalf
  const common = { notchSize: ringsSize, notchGap: orbit.gap, notchOffsetY: seamHalf }
  const tabs = [
    {
      name: 'top',
      geo: buildNotchedIslandPath({
        width: c.heroWidth,
        height: c.twoCol ? holeDepth + 32 : holeDepth + 200,
        notchAlign: 'center',
        ...common,
      }),
      centre: [c.heroWidth / 2, -seamHalf] as [number, number],
    },
  ]
  if (c.twoCol) {
    const tabW = (c.heroWidth - 24) / 2
    const make = (align: NotchAlign) =>
      buildNotchedIslandPath({ width: tabW, height: 520, notchAlign: align, notchOffset: 12, ...common })
    tabs.push(
      { name: 'lower left', geo: make('top-right'), centre: [tabW + 12, -seamHalf] },
      { name: 'lower right', geo: make('top-left'), centre: [-12, -seamHalf] },
    )
  } else {
    tabs.push({
      name: 'lower',
      geo: buildNotchedIslandPath({ width: c.heroWidth, height: 520, notchAlign: 'center', ...common }),
      centre: [c.heroWidth / 2, -seamHalf],
    })
  }
  return tabs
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
    describe(`at ${c.viewport}px${c.height ? ` x ${c.height}` : ""}`, () => {
      const { ringsSize, avatarSize, ringRatio, orbit, planetMax, clearance } = layoutFor(c)
      const tabs = tabsFor(c)

      it('sizes the orbit as the hero and keeps the stage inside the page', () => {
        if (c.twoCol) {
          expect(ringsSize).toBeGreaterThanOrEqual(c.height ? SPLIT_RINGS_MIN : 420)
          expect(ringsSize).toBeLessThanOrEqual(SPLIT_RINGS_MAX)
          if (c.height) {
            // The hero and the whole hole fit the window with the tabs below in view.
            expect(ringsSize).toBeLessThanOrEqual(Math.max(SPLIT_RINGS_MIN, c.height - SPLIT_HEIGHT_RESERVE))
          }
        }
        expect(orbit.stageSize).toBeLessThanOrEqual(c.heroWidth)
        // A planet riding the outer ring, at its largest on screen, stays clear of the hole.
        expect(ringScreenReach(ringsSize / 2, ringsSize / 2, planetMax / 2).reach + clearance).toBeLessThanOrEqual(
          orbit.notchRadius + 1e-9,
        )
        // The avatar never shrinks: 144 desk, 120 phone.
        expect(avatarSize).toBe(c.isPhone ? 120 : 144)
        // The innermost ring clears the avatar even on its far side, where
        // perspective pulls it in (14px on desk, its edge on a phone).
        const inner = (ringsSize * ringRatio[0]) / 2
        const farInner = inner * perspectiveScale(-inner, (CAMERA_DISTANCE * ringsSize) / 2)
        expect(farInner - avatarSize / 2).toBeGreaterThanOrEqual((c.isPhone ? 2 : 14) - 1e-9)
        // A tall desk keeps the 1 : 1.45 : 1.95 spacing (a short one moves the
        // inner rings out around the avatar); rings stay in order everywhere.
        if (!c.isPhone && !c.height) expect(ringRatio).toEqual(RING_RATIO)
        expect(ringRatio[0]).toBeLessThan(ringRatio[1])
        expect(ringRatio[1]).toBeLessThan(ringRatio[2])
      })

      for (const tab of tabs) {
        it(`${tab.name} tab: draws its part of the hole and is tangent-continuous at every join`, () => {
          expect(tab.geo.hasNotch).toBe(true)
          const segs = parsePath(tab.geo.path)
          for (let i = 1; i < segs.length; i += 1) {
            const prev = segs[i - 1]!.end
            const next = segs[i]!.start
            expect(Math.hypot(prev[0] - next[0], prev[1] - next[1])).toBeLessThan(0.02)
          }
          // Rounding to 2 decimals in the path allows a small angle error.
          expect(maxJoinAngleDeg(segs)).toBeLessThan(1)
        })

        it(`${tab.name} tab: stays at least the gap away from the outer ring in every orientation`, () => {
          const outline = parsePath(tab.geo.path).flatMap(s => s.points)
          let worst = Infinity
          for (const q of outline) {
            const d = Math.hypot(q[0] - tab.centre[0], q[1] - tab.centre[1])
            if (d < worst) worst = d
          }
          // Allow the 1px stroke inset of the outline.
          expect(worst - ringsSize / 2).toBeGreaterThanOrEqual(orbit.gap - 1)
        })
      }

      if (c.twoCol) {
        it('lets the header of each lower tab sit beside the hole', () => {
          const tabW = (c.heroWidth - 24) / 2
          const reach = cornerNotchReach(orbit.notchRadius, 12, 12, 24)
          // The hole is larger now the rings are spread; the header keeps at
          // least 160px beside it (it wraps its subtitle at 1024px).
          expect(tabW - 48 - reach - 16).toBeGreaterThanOrEqual(160)
        })
      }
    })
  }
})
