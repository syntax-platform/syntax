import { describe, expect, it } from 'vitest'
import { leanOf, nearestOn, restAt, slantAt, stepOf, turnedAt } from './ride'

const slope = (x: number) => x / 2
const range = { min: 4, max: 16 }
const even: [number, number] = [30, 30]

describe('a point held on a line', () => {
  it('is pulled by a finger that goes along it, across, or straight up', () => {
    // Square to the line from the finger, so up alone takes it along as well.
    expect(nearestOn(slope, { x: 10, y: 5 }, range, even)).toBeCloseTo(10, 4)
    expect(nearestOn(slope, { x: 12.5, y: 5 }, range, even)).toBeCloseTo(12, 4)
    expect(nearestOn(slope, { x: 10, y: 7.5 }, range, even)).toBeCloseTo(11, 4)
  })

  it('is the nearest place as an eye sees it, also where one up is longer than one across', () => {
    const [across, up] = [10, 40]
    const x = nearestOn(slope, { x: 10, y: 7.5 }, range, [across, up])
    const away = (at: number) => Math.hypot((at - 10) * across, (slope(at) - 7.5) * up)
    for (let other = range.min; other <= range.max; other += 0.05) expect(away(x)).toBeLessThanOrEqual(away(other) + 1e-6)
  })

  it('goes on smoothly between the steps, and rests on one when it is let go', () => {
    const places = Array.from({ length: 41 }, (_, i) => nearestOn(slope, { x: 8 + i / 20, y: 4 + i / 40 }, range, even))
    places.forEach((x, i) => expect(x).toBeCloseTo(8 + i / 20, 4))
    expect(restAt(9.24, 0.5, range)).toBe(9)
    expect(restAt(9.26, 0.5, range)).toBe(9.5)
    expect(restAt(0.3 + 0.004, 0.1, { min: 0, max: 1 })).toBe(0.3)
  })

  it('stops at the ends exactly, and comes back with the finger', () => {
    expect(nearestOn(slope, { x: 40, y: 20 }, range, even)).toBe(16)
    expect(nearestOn(slope, { x: -3, y: -9 }, range, even)).toBe(4)
    expect(nearestOn(slope, { x: 15.5, y: 7.75 }, range, even)).toBeCloseTo(15.5, 4)
  })

  it('keeps to a bent line and to the part that can be drawn', () => {
    expect(nearestOn(x => x * x, { x: 2, y: 4 }, { min: -3, max: 3 }, even)).toBeCloseTo(2, 3)
    expect(nearestOn(Math.sqrt, { x: -2, y: 0 }, { min: -3, max: 3 }, even)).toBeCloseTo(0, 1)
  })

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
      const next = stepOf(under, at, turned, step, value => restAt(value, step, range))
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

  it('knows how its line runs on the screen', () => {
    expect(slantAt(slope, 8, even)).toBeCloseTo(-26.565, 2)
    expect(slantAt(x => x, 3, [10, 10])).toBeCloseTo(-45, 4)
  })
})
