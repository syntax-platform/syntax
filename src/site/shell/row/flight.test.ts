import { describe, expect, it } from 'vitest'
import { atRest, fly, momentAt, type Course } from './flight'
import { flyInHand, handAt, handAtRest } from './inHand'

const DESK_COURSE: Course = {
  left: 520,
  right: 920,
  unit: 1.05,
  corner: 44,
  small: 34 / 38,
}

const isFiniteBody = (b: ReturnType<typeof momentAt>) =>
  [b.left, b.right, b.unit, b.flat, b.leftTilt, b.rightTilt, b.dent].every(
    g => Number.isFinite(g.at) && Number.isFinite(g.speed),
  )

describe('row/flight desktop S choreography', () => {
  it('locks into one S and lands cleanly at the corner within 700 ms, caching rest flights', () => {
    const first = fly(null, DESK_COURSE, true, false)
    const cached = fly(null, DESK_COURSE, true, false)
    expect(cached).toBe(first)
    expect(first.leaves).toBeGreaterThan(0.25)
    expect(first.leaves).toBeLessThan(0.45)

    const end = first.moments.at(-1)!
    expect(end.time).toBeLessThan(0.72)
    expect(end.body).toEqual(atRest(DESK_COURSE, true))
    expect(first.moments.some(m => m.body.one)).toBe(true)
    expect(first.moments.every(m => isFiniteBody(m.body))).toBe(true)
  })

  it('springs out from the corner and settles both halves on the row within 650 ms', () => {
    const flight = fly(null, DESK_COURSE, false, false)
    expect(flight.leaves).toBeGreaterThan(0.15)
    expect(flight.leaves).toBeLessThan(0.32)

    const end = flight.moments.at(-1)!
    expect(end.time).toBeLessThan(0.65)
    expect(end.body).toEqual(atRest(DESK_COURSE, false))
    expect(flight.moments.every(m => isFiniteBody(m.body))).toBe(true)
  })

  it('reverses smoothly mid-flight at 80, 160, 260, and 380 ms in both directions', () => {
    for (const startToPage of [true, false]) {
      const initial = fly(null, DESK_COURSE, startToPage, false)
      for (const t of [0.08, 0.16, 0.26, 0.38]) {
        const mid = momentAt(initial, t)
        expect(isFiniteBody(mid)).toBe(true)
        const reversed = fly(mid, DESK_COURSE, !startToPage, false)
        expect(reversed.moments[0]!.body.left.at).toBeCloseTo(mid.left.at, 4)
        expect(reversed.moments[0]!.body.right.at).toBeCloseTo(mid.right.at, 4)
        expect(reversed.moments.at(-1)!.body).toEqual(atRest(DESK_COURSE, !startToPage))
        expect(reversed.moments.every(m => isFiniteBody(m.body))).toBe(true)
      }
    }
  })

  it('runs hand flights cleanly with and without a back arrow, including mid-flight reversals', () => {
    for (const beside of [null, 54]) {
      const toPage = flyInHand(null, true, beside)
      expect(flyInHand(null, true, beside)).toBe(toPage)
      expect(toPage.at(-1)!.time).toBeLessThan(0.55)
      expect(toPage.at(-1)!.hand).toEqual(handAtRest(true, beside))

      const mid = handAt(toPage, 0.12)
      const back = flyInHand(mid, false, beside)
      expect(back.at(-1)!.hand).toEqual(handAtRest(false, beside))
      expect(back.every(m => Number.isFinite(m.hand.gap.at) && Number.isFinite(m.hand.inside.at) && Number.isFinite(m.hand.arrow.at))).toBe(true)
    }
  })
})
