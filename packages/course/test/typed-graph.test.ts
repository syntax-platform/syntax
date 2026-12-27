import { describe, expect, it } from 'vitest'
import { GraphShown, withAnswer } from '../src/figures/graph.js'
import { shapesAt, startValues, curvesAt } from '../src/lesson-types/plot.js'
import { keypadEntry, keysOf } from '../src/parts/keypad/declaration.js'
import type { KeypadInput } from '../src/parts/keypad/declaration.js'
import type { Row } from '../src/parts/keypad/entry.js'
import { workPage } from '../src/work/index.js'

const side = GraphShown.parse({ x: { min: 0, max: 12 }, y: { min: 0, max: 9 }, axes: false, shapes: [
  { shape: 'segment', of: [[0, 0], [8, 6]], label: 'c', dashed: true },
  { shape: 'segment', of: [[0, 0], ['0.8 * answer', '0.6 * answer']], measure: true },
] })
const line = GraphShown.parse({ curves: [{ formula: 'answer' }], points: [{ name: 'A', x: 0, y: 1, drag: 'none' }] })

function asked(input: Record<string, unknown>): KeypadInput {
  const worked = workPage('keypad', input)
  if (!worked.ok) throw new Error(JSON.stringify(worked))
  return worked.input as KeypadInput
}
const typed = (q: KeypadInput, entry: Row) => keypadEntry.soFar!(q, { ...keypadEntry.begin(q), entry })

describe('a picture that draws what is typed', () => {
  const drawn = (said: number | null, checked: boolean) => {
    const { plot, follows } = withAnswer(side, said, checked)
    return { at: shapesAt(plot, startValues(plot)).map(({ at, label }) => [at[1], label]), follows }
  }
  it('puts the number typed beside a side in place of its letter, and draws no length to try numbers against', () => {
    expect(drawn(7, false)).toEqual({ at: [[[8, 6], '7']], follows: { curves: [], shapes: [], under: [0] } })
  })

  it('draws the side as long as that number when it is checked', () => {
    expect(drawn(7, true)).toEqual({ at: [[[8, 6], '7'], [[0.8 * 7, 0.6 * 7], undefined]], follows: { curves: [], shapes: [1], under: [0] } })
  })

  it('is as it was while nothing is typed', () => {
    expect(withAnswer(side, null, false).plot.shapes).toEqual([side.shapes![0]])
    expect(withAnswer(line, null, false).plot.curves).toEqual([])
  })

  it('draws an expression as a curve, and one that is not finished as far as it goes', () => {
    const q = asked({ prompt: 'Which line goes through both points?', before: 'y =', sameAs: '2x + 1', whyRight: 'It starts at 1.' })
    const at2 = (entry: Row) => { const { plot } = withAnswer(line, typed(q, entry), false); return curvesAt(plot, {}).f?.(2) }
    expect(at2(['2', 'x', '+', '1'])).toBe(5)
    expect(at2(['2', 'x', '+'])).toBe(4)
    expect(at2(['x', 'x'])).toBe(4)
    expect(at2(['-'])).toBeUndefined()
  })
})

describe('the keys of a question', () => {
  const others = (q: KeypadInput) => keysOf(q).filter(key => !/^[0-9]$|^(?:left|right|delete)$/.test(key))
  it('are the digits and what the question needs', () => {
    expect(others(asked({ prompt: 'How long is side c?', sameAs: '\\sqrt{8^2 + 6^2}', form: 'number', whyRight: 'It is 10.' }))).toEqual([])
    expect(others(asked({ prompt: 'What is 3 less than 1?', sameAs: '1 - 3', form: 'number', whyRight: 'It is under 0.' }))).toEqual(['minus'])
    expect(others(asked({ prompt: 'Which line is it?', sameAs: '2x + 1', whyRight: 'It starts at 1.' })).sort()).toEqual(['minus', 'plus', 'x'])
    expect(others(asked({ prompt: 'Write it without brackets.', sameAs: '3(x + 4)', whyRight: 'Each is taken 3 times.' })).sort()).toEqual(['close', 'minus', 'open', 'plus', 'x'])
  })

  it('can write the mistakes the author named', () => {
    expect(others(asked({ prompt: 'What is 9 more than 2?', sameAs: '9 + 2', form: 'number', mistakes: [{ entry: '4.5', say: 'That shares 9 out.' }], whyRight: 'It is 11.' }))).toEqual(['.'])
  })
})
