import { describe, expect, it } from 'vitest'
import { choosePointsInput, choosePointsType, type ChoosePointsInput } from '../src/lesson-types/choose-points.js'

const q = choosePointsType.question!
const many = choosePointsInput.parse(choosePointsType.example) as ChoosePointsInput
const one = choosePointsInput.parse({
  prompt: 'Choose the point where the curve turns.', x: { min: -3, max: 3 }, y: { min: -3, max: 5 }, curves: [{ formula: 'x^2 - 2' }],
  points: [{ x: 0, y: -2, right: true }, { x: 1, y: -1 }, { x: 2, y: 2 }],
}) as ChoosePointsInput
const noteOf = (input: ChoosePointsInput, answer: string[]) => { const verdict = q.judge(input, answer)!; return verdict.outcome === 'wrong' ? verdict.note : verdict.outcome }

describe('choosing points on a graph', () => {
  it('is right only with every right point and no other', () => {
    expect(noteOf(many, ['-1,-3', '-3,2', '-2,-1'])).toBe('right')
    expect(noteOf(many, ['-3,2'])).toBe('1 is right. 2 are still missing.')
    expect(noteOf(many, ['-3,2', '2,3'])).toBe('1 is right. (2, 3) does not fit.')
    expect(noteOf(many, ['3,-2'])).toBe('That point is below 0. How far across is it?')
  })

  it('says where a single wrong point is', () => {
    expect(noteOf(one, ['0,-2'])).toBe('right')
    expect(noteOf(one, ['1,-1'])).toBe('Your point is at (1, −1).')
  })

  it('keeps room for every reply it can give', () => {
    const notes = q.everyNote!(many)
    for (const answer of [['3,-2'], ['2,3'], ['-3,2', '-1,-3', '2,3']]) expect(Math.max(...notes.map(note => note.length))).toBeGreaterThanOrEqual(noteOf(many, answer)!.length)
  })

  it.each([
    ['two points on one place', [{ x: 1, y: 1, right: true }, { x: 1, y: 1 }, { x: 2, y: 2 }], 'same place'],
    ['no right point', [{ x: 1, y: 1 }, { x: 0, y: 1 }, { x: 2, y: 2 }], 'No point is right'],
    ['only right points', [{ x: 1, y: 1, right: true }, { x: 0, y: 1, right: true }, { x: 2, y: 2, right: true }], 'nothing to choose'],
    ['a point off the graph', [{ x: 9, y: 1, right: true }, { x: 0, y: 1 }, { x: 2, y: 2 }], 'inside the plot'],
  ])('refuses %s', (_, points, said) => {
    const read = choosePointsInput.safeParse({ prompt: 'Choose.', points })
    expect(read.error?.issues.map(issue => issue.message).join(' ')).toContain(said)
  })
})
