import { describe, expect, it } from 'vitest'
import { evaluate, parseFormula, parseRule, ruleType, shown, type RuleType, type Values } from '../src/lesson-types/formula.js'

const values: Values = { a: 3, b: 4, on: true, off: false, gas: 'Oxygen' }
const names = new Map<string, RuleType>([['a', 'number'], ['b', 'number'], ['on', 'test'], ['off', 'test'], ['gas', ['Oxygen', 'Neon']]])
const work = (text: string) => {
  const node = parseRule(text)
  ruleType(node, names)
  return evaluate(node, values)
}

describe('rules', () => {
  it.each([
    ['a + b * 2', 11], ['2(b + 1)a', 30], ['-a^2', -9], ['a = 3 and b > 5', false], ['a = 3 or b > 5 and off', true],
    ['not on or off', false], ['not (a = b)', true], ["gas = 'Oxygen' and on", true], ['gas != "Neon"', true],
    ['on && !off', true], ['a == 3', true], ['a ≥ 4', false], ['if(on, a, b) + 1', 4], ["if(a > 5, 'Hot', 'Cold')", 'Cold'],
    ['on + off + (a = 3)', 2], ['on = true', true], ['min(a, b) + max(a, b)', 7], ['a / 3 * 100 = 100', true], ['min(b, 9, a)', 3],
  ])('%s is %s', (text, gives) => expect(work(text)).toBe(gives))

  it.each([
    ['a and on', /a is a number.*a > 0/], ['gas + 1', /words can only be compared/], ["gas = 'Helium'", /never 'Helium'.*'Oxygen', 'Neon'/],
    ['gas = Neon', /Put quotes round a word: gas = 'Neon'/], ['c + 1', /"c" is not a name here.*a, b, on, off, gas/], ['0 < a < 5', /need "and" between/],
    ['a ? 1 : 2', /if\(test, this, that\)/], ['a % 2', /Divide by 100/], ['if(on, 1)', /three parts/], ["if(on, 1, 'x')", /same sort of thing/],
    ['round(a, 2)', /takes one number/], ['a(2)', /a \* \( \)/], ['constructor(a)', /not a function/], ['toString', /not a name/], ['(a + b', /not closed/], ['', /empty/],
  ])('%s is refused with its fix', (text, says) => expect(() => work(text)).toThrow(says))

  it('counts numbers that are shown the same as the same', () => {
    expect([shown(59.996), shown(1 / 3), shown(0.00004123), shown(1.005), shown(-2.345)]).toEqual([60, 0.333, 0.0000412, 1.01, -2.35])
    expect(work('1 / 3 = 0.333')).toBe(true)
    expect(work('0.1 + 0.2 = 0.3')).toBe(true)
  })

  it('leaves a plot with arithmetic only', () => {
    for (const text of ['x = 1', 'x > 1 and x < 2', "'a'"]) expect(() => parseFormula(text)).toThrow()
  })
})
