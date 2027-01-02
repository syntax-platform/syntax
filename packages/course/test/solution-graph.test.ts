import { describe, expect, it } from 'vitest'
import { GraphShown } from '../src/figures/graph.js'
import { readLine } from '../src/lesson-types/solution-lines.js'
import { graphNow, slipIn, solutionType, toldIn, type SolutionInput } from '../src/lesson-types/solution.js'

const median: SolutionInput = {
  prompt: 'A triangle has corners $A(-4, 1)$, $B(2, 5)$ and $C(4, -2)$. What is the equation of the median from $C$?',
  graph: ['ABC'],
  find: ['y'],
  solution: ['M = ((-4 + 2)/2, (1 + 5)/2) = (-1, 3)', 'm = (-2 - 3)/(4 - (-1)) = -5/5 = -1', '-2 = -1(4) + b', 'b = 2', 'y = -x + 2'],
  mistakes: [{ line: 'M = (3, 2)', say: 'Add the two numbers before you halve them.' }],
  why: 'A median goes from a corner to the middle of the side across from it.',
}
const question = solutionType.question!
const problems = (change: Partial<SolutionInput>) => { const read = solutionType.input.safeParse({ ...median, ...change }); return read.success ? [] : read.error.issues.map(({ message }) => message) }
const judged = (page: SolutionInput, ...lines: string[]) => question.judge(page, { lines: lines.map(readLine) })
const told = (...lines: string[]) => toldIn(median, lines.map(readLine))
const shown = (how: 'asking' | 'wrong' | 'over', ...lines: string[]) => graphNow(median, lines.map(readLine), how) as { x: object; y: object; points: { name: string }[]; shapes: { shape: string; of: unknown[]; dashed?: boolean }[] }

describe('a question with a graph beside it', () => {
  it('takes the median of a triangle as its author would write it', () => {
    expect(problems({})).toEqual([])
    expect(question.rightWords(median)).toBe('$y=-x+2$')
  })
  it('takes any writing of the same line, and no other line', () => {
    for (const right of ['y = -x + 2', 'y = 2 - x', 'y = -1(x - 4) - 2']) expect(judged(median, right)?.outcome).toBe('right')
    expect(judged(median, 'y = -x')?.outcome).toBe('wrong')
    expect(judged(median, 'M = (-1, 3)')).toBeNull()
  })
  it('holds points, letters found on the way and equations against the answer', () => {
    expect(told('M = (-1, 3)', 'M(-1, 3)', 'm = -1', 'y = mx + b', 'y + 2 = -(x - 4)', 'b = 2')).toEqual(Array(6).fill('true'))
    expect(told('M = ((-4 + 2)/2, (1 + 5)/2) = (-1, 4)', 'm = -5/5 = 1', '2 + 2 = 5')).toEqual(['wrong', 'wrong', 'wrong'])
    // A letter of their own, and a point nobody knows.
    expect(told('k = 7', 'P = (1, 1)', 'n = 3x')).toEqual(['unknown', 'unknown', 'unknown'])
  })
  it('waits for Check before it speaks of a line that may be about something else', () => {
    const lines = ['M = (3, 1.5)', 'y = 2x - 10'].map(readLine)
    expect(slipIn(median, lines)).toBeNull()
    expect(slipIn(median, lines, true)).toEqual({ line: 0, say: '$(3, 1.5)$ is the middle of $BC$. Is that the side the question needs?' })
  })
  it('says what a wrong line misses, with its own numbers', () => {
    expect(judged(median, 'y = -x + 6')).toMatchObject({ note: 'The slope is right, but the line has to go through $C(4, -2)$. At $x = 4$, yours is at $y = 2$.' })
    expect(judged(median, 'y = 3x + 1')).toMatchObject({ note: 'The line has to go through $C(4, -2)$. At $x = 4$, yours is at $y = 13$.' })
    // A fraction is answered with a fraction, and a decimal with a decimal.
    expect(judged(median, 'y = -5/3 x + 4/3')).toMatchObject({ note: expect.stringContaining('yours is at $y = -\\frac{16}{3}$.') })
    expect(judged(median, 'y = -1.5x + 1.25')).toMatchObject({ note: expect.stringContaining('yours is at $y = -4.75$.') })
    expect(judged(median, 'y = -2x + 6')).toMatchObject({ note: 'Your line goes through $C$, as it should. Its slope is what is wrong.' })
  })
  it('never says the answer in what it says of a mistake', () => {
    for (const wrong of ['y = -x + 6', 'y = 3x + 1', 'y = -2x + 6', 'y = x^2']) expect(judged(median, wrong)).not.toMatchObject({ note: expect.stringMatching(/-x ?\+ ?2|\(-1, 3\)|-1\$/) })
  })
  it('draws what is given, then what is found, and never the next step', () => {
    for (const how of ['asking', 'wrong', 'over'] as const) expect(GraphShown.safeParse(shown(how)).success).toBe(true)
    expect(shown('asking').points.map(({ name }) => name)).toEqual(['A', 'B', 'C'])
    expect(shown('asking').shapes).toHaveLength(1)
    expect(shown('asking', 'M = (-1, 3)').points.map(({ name }) => name)).toEqual(['A', 'B', 'C', 'M'])
    expect(shown('asking', 'M = (-1, 3)', 'y = -x + 2').shapes).toHaveLength(1)
    expect(shown('wrong', 'y = 2x').shapes.at(-1)).toMatchObject({ shape: 'line', of: [[0, 0], [1, 2]], dashed: true })
    expect(shown('over').points).toHaveLength(4)
    expect(shown('over').shapes.at(-1)).toMatchObject({ shape: 'line', of: [[0, 2], [1, 1]] })
    expect([shown('asking').x, shown('asking').y]).toEqual([shown('over').x, shown('over').y])
  })
  it('tells an author what the graph needs', () => {
    expect(problems({ graph: ['ABD'] })).toEqual(['The question never says where D is.'])
    expect(problems({ graph: ['the triangle'] })[0]).toContain('is not an equation')
    expect(problems({ solution: [...median.solution.slice(0, 3), 'b = 6', 'y = -x + 6'] }).length).toBeGreaterThan(0)
    expect(problems({ solution: median.solution.slice(0, 4) })).toEqual(['The solution never says what the equation is.'])
  })
  it('asks for a number beside a graph as well', () => {
    const far: SolutionInput = {
      prompt: 'How far is $P(7, 0)$ from the line $y = 2x + 1$? Let $d$ be the distance, to one decimal place.',
      graph: ['y = 2x + 1', 'P'], find: ['d'],
      solution: ['m = -1/2', '0 = -1/2(7) + b', 'b = 7/2', '2x + 1 = -1/2x + 7/2', 'x = 1', 'y = 2(1) + 1 = 3', 'd = sqrt((7 - 1)^2 + (0 - 3)^2) = sqrt(45) = 6.7'],
      why: 'The shortest way to a line meets it at 90°.',
    }
    const read = solutionType.input.safeParse(far)
    expect(read.success ? [] : read.error.issues.map(({ message }) => message)).toEqual([])
    expect(judged(far, 'd = 6.7')?.outcome).toBe('right')
    expect(judged(far, 'd = 7')?.outcome).toBe('wrong')
    expect(GraphShown.safeParse(graphNow(far, [], 'over')).success).toBe(true)
  })
})
