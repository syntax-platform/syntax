import { describe, expect, it } from 'vitest'
import { lineOf, pairing } from './AnswerTile'
import { keepNumbers } from './Rich'

const of = (labels: string[], view = false) => pairing(labels.map(label => ({ label })), view)
const letters = (labels: string[]) => { const { style } = of(labels); return [(style as Record<string, number>)['--longest'], (style as Record<string, number>)['--letters']] }

describe('how large short answers may be', () => {
  it('counts a wide letter, and the space round a sign, for what they take', () => {
    expect(lineOf('Wednesday')).toBeGreaterThan(9)
    expect(lineOf('$y=2x+1$')).toBeGreaterThan(lineOf('yz2xk1'))
  })
  it('keeps short answers of two words on one line, so a row is even', () => {
    const [longest, all] = letters(['1 degree', '4 degrees'])
    expect(longest).toBe(all)
  })
  it('never breaks a formula: too long for four in a row it stands two by two, and on a phone alone', () => {
    const long = ['$-2x+3=y-1$', '$-2x-3=y+1$', '$4x+3=y$', '$x=1$']
    expect(of(long, true)).toMatchObject({ 'data-rows': 2, 'data-under': true })
    expect(of(['$x=1$', '$x=2$', '$x=3$', '$x=4$'], true)).toMatchObject({ 'data-rows': 1, 'data-under': undefined })
    expect(of(['Monday morning', 'Tuesday', 'Friday', 'Sunday'])['data-under']).toBeUndefined()
  })
})

describe('the minus sign', () => {
  it.each([['-2', '\u22122'], ['(-2, -0.5)', '(\u22122, \u22120.5)'], ['x = -3', 'x = \u22123'], ['from -5 to 3', 'from \u22125 to\u00a03']])('%s is drawn with one', (words, drawn) => expect(keepNumbers(words)).toBe(drawn))
  it.each(['2026-12-25', 'well-known', '10-20', 'COVID-19', 'yes - no'])('%s keeps its hyphen', words => expect(keepNumbers(words)).toBe(words))
})
