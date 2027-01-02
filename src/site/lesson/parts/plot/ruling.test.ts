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

describe('A graph with the height of a page', () => {
  const beside = { width: 600, height: 520 }
  it('writes every whole number where there are twelve or fewer, on a desk and a phone', () => {
    for (const [sheet, text] of [[beside, 22], [{ width: 390, height: 400 }, 18]] as const) {
      const { across, up } = rulesOf(viewOf({ min: -4, max: 4 }, { min: -3, max: 8 }, { ...sheet, text }, true, {}, true))
      expect(across.numbered).toEqual([-4, -3, -2, -1, 1, 2, 3, 4])
      expect(up.numbered).toEqual([-3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8])
    }
  })

  it('makes a step across no wider than two steps up', () => {
    const [across, up] = viewOf({ min: -1, max: 5 }, { min: -3, max: 8 }, { width: 1000, height: 420 }, true, {}, true).scale
    expect(across).toBeCloseTo(up * 2)
  })

  it('rules a quiet graph only where a number stands, and never closely', () => {
    for (const reach of [6, 11, 16, 40]) {
      const view = { ...viewOf({ min: -reach / 2, max: reach / 2 }, { min: -reach / 2, max: reach / 2 }, { width: 374, height: 220, text: 13 }, true, {}, true), sparse: true }
      const { across, up } = rulesOf(view)
      expect(across.lines.filter(line => line !== 0)).toEqual(across.numbered)
      expect(up.lines.filter(line => line !== 0)).toEqual(up.numbered)
      expect(across.step * view.scale[0]).toBeGreaterThanOrEqual(40)
    }
  })

  it('gives a quiet graph that is read off its axes enough to count by', () => {
    const view = { ...viewOf({ min: 0, max: 8 }, { min: 0, max: 10 }, { width: 374, height: 220, text: 13 }, false, {}, true), sparse: true }
    const [open, counted] = [rulesOf(view).up, rulesOf({ ...view, counted: true }).up]
    expect(counted.lines.length).toBeGreaterThan(open.lines.length)
    expect(counted.step * view.scale[1]).toBeGreaterThanOrEqual(16)
  })
})

describe('A graph that is counted on', () => {
  const on = (sheet: { width: number; height: number }) => {
    const view = { ...viewOf({ min: -6, max: 7 }, { min: -6, max: 6 }, sheet), sparse: true, counted: true }
    return rulesOf(view)
  }

  it('counts alike along both axes, in twos where ones would stand close', () => {
    const { across, up } = on({ width: 340, height: 280 })
    expect(across.numbered).toEqual([-6, -4, -2, 2, 4, 6])
    expect(up.numbered).toEqual([-6, -4, -2, 2, 4, 6])
  })

  it('keeps a line at every one, so a place between two numbers can be found', () => {
    expect(on({ width: 340, height: 240 }).across.step).toBe(1)
    expect(on({ width: 900, height: 620 }).across.numbered).toContain(1)
  })
})
