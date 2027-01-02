import { describe, expect, it } from 'vitest'
import { leanBy, leanOf, snap, stepOf, turnedAt } from './stepping'

const range = { min: 4, max: 16 }

describe('a handle that goes from step to step', () => {
  it('leans a little towards the finger, and no more however far that goes', () => {
    expect(leanOf(8, 8, 2)).toBe(0)
    expect(leanOf(9, 8, 2)).toBeCloseTo(0.22)
    expect(leanOf(20, 8, 2)).toBeCloseTo(0.264)
    expect(leanOf(7, 8, 2)).toBeCloseTo(-0.22)
  })

  /** Each place the finger goes, one after the other, as a drag does it. */
  const ride = (fingers: readonly number[], start = 8, step = 2) => {
    let [at, turned] = [start, start]
    return fingers.map(under => {
      const next = stepOf(under, at, turned, step, value => snap(value, { ...range, step }))
      turned = turnedAt(under, at, next, turned, step)
      return (at = next)
    })
  }

  it('goes on to the next step well before the finger is halfway', () => {
    expect(ride([8.7, 8.8])).toEqual([8, 10])
    expect(ride([7.3, 7.2])).toEqual([8, 6])
  })

  it('takes every step of a long drag, one at a time, and lands where a quick one ends', () => {
    expect(ride([9, 10, 11, 12, 13, 14])).toEqual([10, 10, 12, 12, 14, 14])
    expect(ride([15.7])).toEqual([16])
    expect(ride([40])).toEqual([16])
  })

  it('does not go to and fro under a hand that shakes', () => {
    expect(ride([8.7, 8.8, 8.7, 8.8, 8.6, 8.9])).toEqual([8, 10, 10, 10, 10, 10])
    expect(ride([8.8, 9.2, 9, 9.3, 9.1])).toEqual([10, 10, 10, 10, 10])
  })

  it('comes back as lightly as it went', () => {
    expect(ride([8.8, 8.1, 8])).toEqual([10, 10, 8])
    expect(ride([8.8, 10, 9.3, 9.2])).toEqual([10, 10, 10, 8])
    expect(ride([16, 15.3, 15.2])).toEqual([16, 16, 14])
  })

  it('never leans further than a little way out of its place', () => {
    expect(leanBy(10)).toBeCloseTo(2.2)
    expect(leanBy(-400)).toBe(-9)
  })
})
