import { resultsAt, signFor, type ChangeAndSeeInput } from '@syntax-platform/course'
import { describe, expect, it } from 'vitest'
import { apart, roomFor } from './Build'
import { isAt } from './drawn'
import { ballsOf, partsOf } from './parts'
import { pileOf } from './pile'
import { change, pour } from './poured'
import { signAfter, sumOf } from './sums'
import { shareOf } from './Tries'

const asked = (input: Omit<ChangeAndSeeInput, 'prompt' | 'why'>): ChangeAndSeeInput => ({ prompt: 'Try it.', why: 'So it is.', ...input })
const meal = asked({ controls: [{ name: 'meal', min: 30, max: 50, step: 10, unit: '£' }, { name: 'tip', min: 0, max: 30, step: 5, unit: '%' }, { name: 'delivery' }], results: [{ name: 'bill', formula: 'meal + meal * tip / 100 + if(delivery, 5, 0)', unit: '£' }], goal: 'bill = 60' })
const chance = asked({ controls: [{ name: 'red', min: 1, max: 5 }, { name: 'blue', min: 1, max: 9 }], results: [{ name: 'win', formula: '100 * red / (red + blue)', unit: '%' }], play: 'win', goal: 'win = 25 and red >= 2' })

describe('a number made of parts', () => {
  it('gives each control the part it brings in, also where the formula is not a plain sum', () => {
    const parts = partsOf(meal, 'bill', { meal: 40, tip: 10, delivery: true })!
    expect(parts.map(({ of, label, size, most }) => [of, label, size, most])).toEqual([[0, 'Meal', 40, 50], [1, 'Tip', 4, 15], [2, 'Delivery', 5, 5]])
  })

  it('is one thing where a control takes away', () => {
    const sale = asked({ controls: [{ name: 'discount', min: 0, max: 50, step: 10, unit: '%' }, { name: 'rise', min: 0, max: 50, step: 10, unit: '%' }], results: [{ name: 'final', formula: '100 * (1 - discount / 100) * (1 + rise / 100)', unit: '£' }], goal: 'final = 99' })
    expect(partsOf(sale, 'final', { discount: 20, rise: 10 })).toBeNull()
  })

  it('has come to the line although the formula leaves a crumb', () => {
    expect(isAt({ at: 60, says: '£60' }, 60.00000000000001)).toBe(true)
    expect(isAt({ at: 60, says: '£60' }, 60.01)).toBe(false)
  })

  it('keeps the names apart from each other and from the line', () => {
    const said = [0.5, 0.86, 0.88].map((at, i) => ({ id: String(i), at, tint: '0', name: '', says: '' }))
    const at = apart(said, 300, 266).map(({ y }) => y)
    expect(at[1]! - at[0]!).toBeGreaterThanOrEqual(30)
    expect(at[2]! - at[1]!).toBeGreaterThanOrEqual(30)
    expect(at[2]! + 15).toBeLessThan(266)
  })

  it('leaves the pieces room on a phone, whatever the numbers', () => {
    for (const letters of [{ sum: 3, line: 3, named: 10, size: 3 }, { sum: 10, line: 10, named: 18, size: 10 }]) {
      const { left, right } = roomFor(335, letters)
      expect(335 - left - right).toBeGreaterThan(60)
    }
  })
})

describe('balls in a bowl', () => {
  const kinds = (one: ReturnType<typeof pour>) => [0, 1].map(kind => one.lying.filter(ball => ball.kind === kind).length)

  it('finds the balls a chance is drawn from', () => {
    const balls = ballsOf(chance)!
    expect(balls.count({ red: 2, blue: 6 })).toEqual([2, 6])
    expect(balls.most).toBe(14)
  })

  it('puts a new ball on top and moves no other', () => {
    const { spots } = pileOf(14, -0.49)
    const before = pour([2, 3])
    const after = change(before, [2, 4], spots)
    expect(after.lying.slice(0, 5)).toEqual(before.lying)
    expect(after.came).toHaveLength(1)
    expect(kinds(after)).toEqual([2, 4])
  })

  it('takes one ball out and lets only those over it come down', () => {
    const { spots } = pileOf(14, -0.49)
    const before = pour([5, 9])
    const after = change(before, [4, 9], spots)
    expect(kinds(after)).toEqual([4, 9])
    expect(after.gone).toHaveLength(1)
    const from = after.gone[0]!.from
    expect(after.lying.slice(0, from)).toEqual(before.lying.slice(0, from))
    expect(new Set(after.lying.map(({ id }) => id)).size).toBe(13)
  })

  it('has room for a hundred, all under the brim and none in another', () => {
    const { r, spots } = pileOf(100, -0.49)
    expect(spots).toHaveLength(100)
    spots.forEach((one, i) => spots.slice(i + 1).forEach(other => expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan(2 * r - 1e-3)))
    expect(Math.min(...spots.map(({ y }) => y - r))).toBeGreaterThanOrEqual(-0.49 - 1e-6)
  })
})

describe('a number that had to be rounded', () => {
  const win = (red: number, blue: number) => resultsAt(chance, { red, blue }).win

  it('is never said to be equal', () => {
    expect(signFor(win(2, 5))).toBe('≈')
    expect(signFor(win(2, 6))).toBe('=')
    expect(signFor(win(1, 7))).toBe('=')
  })

  it('makes the sum it stands in one that is about right', () => {
    expect(signAfter(sumOf('3 * third', { third: 1 / 3 })!, 1)).toBe('≈')
    expect(signAfter(sumOf('3 * two', { two: 2 })!, 6)).toBe('=')
    expect(signFor(0.1 + 0.2)).toBe('=')
  })

  it('is told for the balls that came so far as well', () => {
    expect([shareOf(13, 40), shareOf(10, 40)]).toEqual(['≈ 33%', '25%'])
  })
})
