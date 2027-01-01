import { describe, expect, it } from 'vitest'
import { solutionType, toldOfLines, workedSolution, type SolutionInput } from '@syntax-platform/course/parts'
import { entryLatex } from '@syntax-platform/course/parts/keypad/entry'
import { pasteMaths, pressMaths, type Row, type Typed } from '../maths/maths'
import { finalsIn, placesOf, withFinal } from './finals'

const typed = (text: string): Row => [...text].reduce<Typed>((line, key) => pressMaths(line, key === '/' ? 'fraction' : key === '^' ? 'power' : key === '*' ? '×' : key === '|' ? 'right' : key), { entry: [], cursor: { path: [], at: 0 } }).entry
const pasted = (text: string): Row => pasteMaths({ entry: [], cursor: { path: [], at: 0 } }, text).entry

describe('the final answer of a question worked out by hand', () => {
  const input = solutionType.example
  it('has a place for each letter, and for each value of a letter with two', () => {
    expect(placesOf(input)).toEqual(['x', 'y'])
    const squared = { prompt: 'Solve it.', find: ['x'], solution: ['x^2 = 9', 'x = 3, x = -3'], why: 'Both squares are 9.' } satisfies SolutionInput, places = placesOf(squared)
    expect(places).toEqual(['x', 'x'])
    const lines = withFinal(places, withFinal(places, [[]], 1, ['3']), 0, ['-', '3'])
    expect(solutionType.question!.judge(squared, { lines })?.outcome).toBe('right')
  })
  it('is written among the lines, and changes no other', () => {
    const places = placesOf(input), before = [typed('7x=14'), typed('x=2')]
    const after = withFinal(places, before, 1, ['3'])
    expect(after.slice(0, 2)).toEqual(before)
    expect(finalsIn(places, after)).toEqual([['2'], ['3']])
    expect(solutionType.question!.judge(input, { lines: after })?.outcome).toBe('right')
  })
})

describe('a line of maths, shown as maths while it is typed', () => {
  const truths = workedSolution(solutionType.example).truths
  it.each([['y/2|=3/2|', 'y/2 = 3/2'], ['x^2|+1=5', 'x^2 + 1 = 5'], ['sqrtx+2|=2', 'sqrt(x + 2) = 2'], ['3*x=6', '3*x = 6'], ['x^2|=5', 'x^2 = 5']])('%s is the line the checker reads from %s', (keys, text) => {
    const [one, other] = [typed(keys), pasted(text)]
    expect(entryLatex(one)).toBe(entryLatex(other))
    expect(toldOfLines([one], truths)).toEqual(toldOfLines([other], truths))
  })
})
