import { describe, expect, it } from 'vitest'
import { inRow, lineOf, rowsOf } from './AnswerTile'
import { keepNumbers } from './Rich'

const of = (labels: string[], lead = 0) => inRow(labels.map(label => ({ label })), lead)

describe('how many answers stand side by side', () => {
  it('counts a wide letter, and the space round a sign, for what they take', () => {
    expect(lineOf('Wednesday')).toBeGreaterThan(9)
    expect(lineOf('$y=2x+1$')).toBeGreaterThan(lineOf('yz2xk1'))
  })
  it('sets short answers two by two, and three very short ones in one row', () => {
    expect(of(['4', '-2', '6', '1'])).toBe(2)
    expect(of(['Yes', 'No'])).toBe(2)
    expect(of(['1', '2', '3'])).toBe(3)
  })
  it('sets four formulas of a line two by two, so that the graph over them stays in view', () => {
    expect(of(['$y = 2x - 1$', '$y = -2x - 1$', '$y = \\frac{1}{2}x - 1$', '$y = 2x + 1$'])).toBe(2)
  })
  it('sets one long answer, and all with it, in a column', () => {
    expect(of(['Yes', 'No, it is the other way round'])).toBe(1)
    expect(of(['$-2x+3=y-1$', '$-2x-3=y+1$', '$4x+3=y$', '$x=1$'])).toBe(1)
    expect(of(['Tuesday', 'Wednesday', 'Friday'])).toBe(1)
  })
  it('leaves none alone at the end of a row, and counts a box before the words', () => {
    expect(of(['1', '2', '3', '4', '5'])).toBe(1)
    expect(of(['Eleven dogs', 'Two', 'Three', 'Four'], 4)).toBe(1)
  })
  it('breaks no word on a phone to make room for the sign after it', () => {
    expect(of(['Red', 'Green', 'Blue'])).toBe(1)
    expect(of(['120°', '150°', '210°'])).toBe(3)
    expect(of(['30', 'total', '25'])).toBe(1)
    expect(of(['Photosynthesis', 'Digestion'])).toBe(1)
    expect(of(['About 1,120 N', '0 N'])).toBe(2)
  })
})

describe('the rows of answers', () => {
  const three = ['1', '2', '3'].map(label => ({ label }))
  it('stand one under the other, large where they are short, and can go side by side again', () => {
    expect(rowsOf(three, true)).toEqual({ 'data-in': 1, 'data-fills': '', 'data-across': 3, 'data-short': '' })
    expect(rowsOf([{ label: '$3x + 2(2x - 1) = 12$' }, { label: '$x = 1$' }], false)['data-short']).toBe('')
    expect(rowsOf([{ label: 'It takes up more room than water' }], true)['data-short']).toBeUndefined()
  })
  it('stand side by side under a picture, and never on a computer', () => {
    expect(rowsOf(three, true, true)['data-in']).toBe(3)
    expect(rowsOf(three, false)).toEqual({ 'data-in': 1, 'data-fills': undefined, 'data-across': undefined, 'data-short': '' })
  })
})

describe('the minus sign', () => {
  it.each([['-2', '\u22122'], ['(-2, -0.5)', '(\u22122, \u22120.5)'], ['x = -3', 'x = \u22123'], ['from -5 to 3', 'from \u22125 to\u00a03']])('%s is drawn with one', (words, drawn) => expect(keepNumbers(words)).toBe(drawn))
  it.each(['2026-12-25', 'well-known', '10-20', 'COVID-19', 'yes - no'])('%s keeps its hyphen', words => expect(keepNumbers(words)).toBe(words))
})
