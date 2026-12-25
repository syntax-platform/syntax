import { describe, expect, it } from 'vitest'
import { rulesOf, viewOf } from './view'

const DESK = { width: 884, height: 330 }
const PHONE = { width: 390, height: 300 }
const numbers = (min: number, max: number, sheet = DESK) => rulesOf(viewOf({ min, max }, { min: 0, max: 100 }, sheet, false)).across.numbered

describe('How a graph is numbered', () => {
  it('counts by whole numbers where there are some', () => {
    expect(numbers(0, 4)).toEqual([1, 2, 3, 4])
    expect(numbers(0, 8, PHONE).every(Number.isInteger)).toBe(true)
  })

  it('counts in ones, twos or fives, and their tens and tenths', () => {
    for (const reach of [0.4, 1, 2.5, 7, 12, 30, 180, 2400]) {
      for (const sheet of [DESK, PHONE]) {
        const all = numbers(0, reach, sheet)
        expect(all.length, `0 to ${reach}`).toBeGreaterThan(0)
        expect(String(Number(all[0]!.toPrecision(3))).replace(/[0.]/g, ''), `0 to ${reach}`).toMatch(/^[125]$/)
      }
    }
  })

  it('leaves room between two long numbers', () => {
    const view = viewOf({ min: 0, max: 24000 }, { min: 0, max: 10 }, PHONE, false)
    const [a, b] = rulesOf(view).across.numbered
    expect(view.sx(b!) - view.sx(a!)).toBeGreaterThan(5 * view.text * 0.6)
  })
})

describe('The room a graph takes', () => {
  it('fills its sheet, and keeps a circle round', () => {
    const wide = viewOf({ min: 0, max: 10 }, { min: 0, max: 5 }, DESK, false)
    expect(wide.right - wide.left).toBeGreaterThan(780)
    const round = viewOf({ min: -5, max: 5 }, { min: -5, max: 5 }, DESK)
    expect(round.scale[0]).toBeCloseTo(round.scale[1])
    expect(round.top).toBeGreaterThanOrEqual(20)
    expect(round.bottom).toBeLessThanOrEqual(DESK.height)
  })
})
