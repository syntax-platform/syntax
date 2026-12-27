import { describe, expect, it } from 'vitest'
import { startSetting, type ChangeAndSeeInput } from '@syntax-platform/course'
import { siteLessonTypes } from '../../../course/lessonTypes'
import { drawnOf, isLevelling, partOf, roundUp } from './drawn'

const page = (results: ChangeAndSeeInput['results'], goal: string, control = { name: 'n', min: 0, max: 10 }) =>
  siteLessonTypes.get('change-and-see')!.input.parse({ prompt: 'Change it.', controls: [control], results, goal }) as ChangeAndSeeInput
const drawn = (input: ChangeAndSeeInput) => drawnOf(input, startSetting(input))
const looks = (input: ChangeAndSeeInput) => drawn(input).map(one => one.look)

describe('what a result is drawn as', () => {
  it('says no more than the unit does', () => {
    const units = { ml: 'glass', '£': 'coins', '°C': 'heat', A: 'meter', '%': 'whole', 'm²': 'area', kg: 'column' }
    for (const [unit, look] of Object.entries(units)) expect(looks(page([{ name: 'out', formula: 'n * 9', unit }], 'out = 45'))).toEqual([look])
    expect(looks(page([{ name: 'out', label: 'Current (A)', formula: 'n * 9' }], 'out = 45'))).toEqual(['meter'])
    expect(looks(page([{ name: 'out', formula: 'n > 4' }], 'out'))).toEqual(['lamp'])
  })

  it('draws a part of a whole only when it can be one, and big enough to see', () => {
    expect(looks(page([{ name: 'out', formula: 'n * 30', unit: '%' }], 'out = 150'))).toEqual(['column'])
    expect(looks(page([{ name: 'out', formula: 'n', unit: '%' }], 'out = 5'))).toEqual(['column'])
  })

  it('draws two in one unit to one scale and on one ground, so that alike is level', () => {
    const input = page([{ name: 'a', formula: '20 + 5 * n', unit: '$' }, { name: 'b', formula: '10 * n', unit: '$' }], 'a = b')
    const [a, b] = drawn(input)
    expect(partOf(a!, 40)).toBe(partOf(b!, 40))
    expect(isLevelling(input, [a!, b!])).toBe(true)
    const owed = page([{ name: 'a', formula: '20 + 5 * n', unit: '£' }, { name: 'b', formula: '10 * n - 30', unit: '£' }], 'b = 0')
    expect(looks(owed)).toEqual(['column', 'column'])
    expect(partOf(drawn(owed)[0]!, 0)).toBe(partOf(drawn(owed)[1]!, 0))
  })

  it('keeps a scale of its own for what would be too small to see beside the other', () => {
    const [big, small] = drawn(page([{ name: 'a', formula: '500 * n', unit: 'g' }, { name: 'b', formula: 'n', unit: 'g' }], 'b = 5'))
    expect(small!.high).toBeLessThan(20)
    expect(big!.high).toBeGreaterThan(4000)
  })

  it('marks where the goal is, and never where the most is', () => {
    expect(drawn(page([{ name: 'out', formula: 'n * 9', unit: 'kg' }], 'out = 45'))[0]!.marks).toEqual([{ at: 45, says: '45 kg' }])
    expect(drawn(page([{ name: 'out', formula: 'n * 9', unit: 'kg' }], 'out > 40 and out < 60'))[0]!.marks.map(mark => mark.side)).toEqual(['under', 'over'])
    const most = drawn(page([{ name: 'out', formula: 'n * (10 - n)' }], 'most(out)'))[0]!
    expect(most.marks).toEqual([])
    expect(partOf(most, 25)).toBeLessThan(0.95)
  })

  it('ends a meter on a round number', () => {
    expect([0, 0.31, 3.15, 9, 14, 230].map(roundUp)).toEqual([1, 0.4, 4, 10, 15, 300])
  })
})
