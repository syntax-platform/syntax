import { describe, expect, it } from 'vitest'
import { builtInLessonTypes, drawnPlot, GraphShown, linesToDraw, plotInput, pointsMet, whereTheyMeet, type PlotInput } from '../src/index.js'

const question = builtInLessonTypes().get('plot')!.question!
const page = (draw: string[], more: object = {}): PlotInput =>
  plotInput.parse({ prompt: 'Graph both lines. Where do they meet?', x: { min: -3, max: 7 }, y: { min: -4, max: 6 }, draw, ...more })
const faults = (draw: string[], more: object = {}) => {
  const read = plotInput.safeParse({ prompt: 'Graph.', x: { min: -3, max: 7 }, y: { min: -4, max: 6 }, draw, ...more })
  return read.success ? [] : read.error.issues.map(({ message }) => message)
}
type Values = Record<string, number>
/** The two numbers of a place never part at the end of a line. */
const plain = (words: string) => words.replace(/\u00a0/g, ' ')
const at = (q: PlotInput, a: Values, places: Record<string, [number, number]>): Values => ({ ...a, ...Object.fromEntries(Object.entries(places).flatMap(([name, [x, y]]) => [[`${name}.x`, x], [`${name}.y`, y]])) })
const note = (q: PlotInput, a: Values) => { const said = question.judge(q, a); return said.outcome === 'wrong' ? plain(said.note ?? '') : said.outcome }

describe('lines drawn from their equations', () => {
  const q = page(['2x + 3y = 12', 'y = x - 1'])
  const begin = question.begin(q) as Values

  it('takes any two points of the line, and goes on to the next one', () => {
    for (const [A, B] of [[[0, 4], [3, 2]], [[6, 0], [-3, 6]], [[3, 2], [0, 4]]] as [number, number][][]) expect(note(q, at(q, begin, { A: A!, B: B! }))).toBe('right')
    const second = question.onward!(q, at(q, begin, { A: [0, 4], B: [3, 2] }), 'first') as Values
    expect(second).toMatchObject({ part: 1, 'A.x': begin['A.x'] })
    const third = question.onward!(q, second, 'miss') as Values
    expect(third.part).toBe(2)
    expect(question.slipped!(third)).toBe(true)
    expect(question.onward!(q, third, 'first')).toBeNull()
    expect(note(q, at(q, third, { P: [3, 2] }))).toBe('right')
  })

  it('tells a wrong point its own numbers, and marks no other', () => {
    const one = at(q, begin, { A: [3, 1], B: [0, 4] })
    expect(note(q, one)).toBe('At (3, 1), $2x + 3y$ is 9, not 12.')
    expect(pointsMet(drawnPlot(q, one), one)).toEqual(['B'])
    expect(note(q, at(q, begin, { A: [3, 1], B: [0, 2] }))).toBe('At (3, 1), $2x + 3y$ is 9, not 12. At (0, 2), it is 6.')
    const second = { ...begin, part: 1 }
    expect(note(q, at(q, second, { A: [3, 1], B: [1, 0] }))).toBe('At (3, 1), $y$ is 1, but $x - 1$ is 2.')
  })

  it('tells a point that is on one line what the other equation makes of it', () => {
    const last = { ...begin, part: 2 }
    expect(note(q, at(q, last, { P: [2, 1] }))).toBe('P is on one line only. At (2, 1), $2x + 3y$ is 7, not 12.')
    expect(note(q, at(q, last, { P: [0, 0] }))).toBe('P is on neither line.')
    expect(note(q, { ...last, meet: 1 })).not.toContain('3, 2')
  })

  it('begins with nothing drawn that is right, and cannot be checked before a move', () => {
    for (const part of [0, 1, 2]) {
      expect(question.canCheck(q, { ...begin, part })).toBe(false)
      expect(pointsMet(drawnPlot(q, { ...begin, part }), begin)).toEqual([])
    }
  })

  it('begins between two numbers of the axis, so the level line runs through neither', () => {
    for (const draw of [['2x + 3y = 12', 'y = x - 1'], ['x + y = 4', '2x + 2y = 8'], ['x - 2y = 2']]) expect(Math.abs((question.begin(page(draw)) as Values)['A.y']! % 2), draw.join()).toBe(1)
  })

  it('shows a right answer for every part', () => {
    for (const draw of [['2x + 3y = 12', 'y = x - 1'], ['y = 2x + 1', 'y = 2x - 3'], ['x + y = 4', '2x + 2y = 8'], ['x = 3', 'y = 1/2x']]) {
      const q = page(draw, draw[0] === 'x = 3' ? { y: { min: -4, max: 6 } } : {})
      for (const part of [0, 1, 2]) expect(note(q, question.reveal(q, { ...(question.begin(q) as Values), part }) as Values)).toBe('right')
      expect(question.valid(q, question.begin(q))).toBe(true)
    }
  })

  it('knows lines that never meet, and two equations of one line', () => {
    const [apart, same] = [page(['y = 2x + 1', 'y = 2x - 3']), page(['x + y = 4', '2x + 2y = 8'])]
    const last = (q: PlotInput, meet: number) => note(q, { ...(question.begin(q) as Values), part: 2, meet })
    expect([last(apart, 1), last(same, 2)]).toEqual(['right', 'right'])
    expect([last(apart, 2), last(same, 1), last(apart, 0)]).not.toContain('right')
    expect([whereTheyMeet(apart), whereTheyMeet(same), plain(whereTheyMeet(q))]).toEqual(['Nowhere', 'Everywhere', '(3, 2)'])
  })

  it('draws a finished line from its equation, in the colour of its row', () => {
    const inks = linesToDraw(q)
    expect(inks).toEqual([{ maths: '$2x + 3y = 12$', color: 'blue' }, { maths: '$y = x - 1$', color: 'orange' }])
    expect(drawnPlot(q, { ...begin, part: 1 }).curves.map(({ color }) => color)).toEqual(['blue'])
    expect(drawnPlot(q, begin, true).curves).toHaveLength(1)
    expect(linesToDraw(page(['y = 1/2x']))[0]!.maths).toBe('$y = \\frac{1}{2}x$')
  })
})

describe('what an author is told of lines to draw', () => {
  it('takes the equation as it is written, with or without signs of maths', () => {
    expect(faults(['$2x + 3y = 12$', 'y = \\frac{1}{3}x + 1'])).toEqual([])
    expect(faults(['x = 3'])).toEqual([])
  })

  it('says what is wrong with one that cannot be drawn', () => {
    expect(faults(['2x + 3y'])[0]).toContain('is not an equation')
    expect(faults(['y = x^2'])[0]).toContain('is not a straight line')
    expect(faults(['y = m x'])[0]).toContain('"m" in it')
    expect(faults(['y = x + 40'])[0]).toContain('fewer than two corners')
    expect(faults(['y = x - 1', 'y = 2x - 9'])[0]).toContain('not on this graph')
    expect(faults(['y = 3x - 1', 'y = x'], {})).toEqual([])
    expect(faults(['y = 3x - 2', 'y = 0'])[0]).toContain('whole or a half')
    expect(faults(['y = x'], { goal: { say: 'x', all: [{ value: 'A.x', equals: 1 }] } })[0]).toContain('Leave out "goal"')
  })

  it('is asked by a page of its own, and never by a picture over a question', () => {
    expect(GraphShown.safeParse({ x: { min: 0, max: 5 }, y: { min: 0, max: 5 }, draw: ['y = x'] }).success).toBe(false)
  })
})

it('draws the second of two equations of one upright line in dashes', () => {
  const q = page(['x = 3', '2x = 6'])
  const last = { ...(question.begin(q) as Values), part: 2, meet: 2 }
  expect(note(q, last)).toBe('right')
  expect(drawnPlot(q, last).shapes!.map(({ dashed }) => !!dashed)).toEqual([false, true])
})
