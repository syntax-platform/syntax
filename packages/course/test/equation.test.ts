import { describe, expect, it } from 'vitest'
import { equationAt, equationInWords, everyEquation, plotInput } from '../src/index.js'

const page = (equation: string) => ({
  prompt: 'Drag it.', x: { min: -5, max: 5 }, y: { min: -5, max: 5 }, curves: [{ formula: '(x - V.x)^2 + V.y' }],
  points: [{ name: 'V', x: 0, y: 0, step: 1 }], equation, goal: { say: 's', all: [{ value: 'V.x', equals: 3 }] },
})
const input = plotInput.parse(page('y = (x - {V.x:teal})^2 + {V.y:orange}'))
const says = (x: number, y: number) => equationInWords(equationAt(input, { 'V.x': x, 'V.y': y })!)

describe('the live equation of a curve', () => {
  it('turns the sign with the number, so nobody reads two signs in a row', () => {
    expect([says(3, 1), says(-3, -1), says(0, 0)]).toEqual(['y = (x \u2212 3)\u00b2 + 1', 'y = (x + 3)\u00b2 \u2212 1', 'y = (x \u2212 0)\u00b2 + 0'])
  })
  it('gives each number its sign and the colour of what it measures', () => {
    expect(equationAt(input, { 'V.x': -2, 'V.y': 4 })!.filter(piece => 'number' in piece)).toEqual([{ number: '2', sign: '+', color: 'teal' }, { number: '4', sign: '+', color: 'orange' }])
  })
  it('keeps the minus of a number that has no sign before it', () => {
    const front = plotInput.parse({ ...page('y = {V.y}x^2') })
    expect(equationInWords(equationAt(front, { 'V.x': 0, 'V.y': -2 })!)).toBe('y = \u22122x\u00b2')
  })
  it('has as many pieces at every place, so a number can keep its room', () => {
    expect(new Set(everyEquation(input).map(pieces => pieces.length)).size).toBe(1)
  })
  it('refuses a formula that cannot be read, and a colour that is none', () => {
    const said = (equation: string) => plotInput.safeParse(page(equation)).error?.issues.map(issue => issue.path.join('.') + ': ' + issue.message).join() ?? ''
    expect(said('y = {Q.x}')).toMatch(/^equation: /)
    expect(said('y = {V.x:pink}')).toContain('"pink" is not a colour')
  })
})
