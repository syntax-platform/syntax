import { describe, expect, it } from 'vitest'
import { filledAcross, viewOf, type Range } from './view'
import { filling, windowRound } from './window'

const PHONE = { width: 351, height: 219, text: 16 }

describe('how much of the plane is seen', () => {
  it('stands close round the shapes, with the corner of the axes in sight', () => {
    expect(windowRound([[[1, 1], [4, 1], [1, 3]], [[-2, -3], [1, -3], [1, -1]]], [])).toEqual({ x: { min: -3, max: 5 }, y: { min: -4, max: 4 } })
    expect(windowRound([[[2, 2], [3, 5]]], [{ mirror: ['x', 6] }])).toEqual({ x: { min: 0, max: 7 }, y: { min: 0, max: 6 } })
  })

  it('fills its room without making anything on it smaller', () => {
    const near = { x: { min: -3, max: 5 }, y: { min: -4, max: 4 } }
    const wide = filling(near, PHONE)
    const unit = ({ x, y }: typeof near) => viewOf(x, y, PHONE, true, {}, true).scale[0]
    expect(unit(wide)).toBeCloseTo(unit(near))
    expect(wide.x.max - wide.x.min).toBeGreaterThan(8)
    expect(wide.x.min).toBeLessThanOrEqual(-3)
  })

  it('makes a graph as wide as a phone, and leaves a corner where it is', () => {
    const at = (y: Range) => (x: Range) => viewOf(x, y, PHONE, true, {}, true)
    const middle = at({ min: -5, max: 5 })
    const wide = filledAcross(middle({ min: -5, max: 5 }), middle)
    expect(wide.x.max).toBe(-wide.x.min)
    expect(wide.x.max).toBeGreaterThan(5)
    // On a strip it stops where its steps would no longer be as long as they are high.
    const strip = (x: Range) => viewOf(x, { min: -3, max: 6 }, { width: 351, height: 112 }, true)
    expect(filledAcross(strip({ min: -6, max: 6 }), strip).x).toEqual({ min: -16, max: 16 })
    const corner = at({ min: 0, max: 10 })
    expect(filledAcross(corner({ min: 0, max: 10 }), corner).x.min).toBe(0)
  })
})
