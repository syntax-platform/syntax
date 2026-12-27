import { describe, expect, it } from 'vitest'
import { checkCourse, craftProblems, graphInWords, landingOnGraphInWords, landsOnGraph, pictureReply, type CourseDoc, type GraphAnswer, type PageDoc, type PlotInput } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { GraphShown } from '../src/figures/graph.js'
import { TYPED_PAGES } from '../src/plan.js'
import { workPage } from '../src/work/index.js'

const plot: PlotInput = GraphShown.parse({ x: { min: -2, max: 5 }, y: { min: -2, max: 8 }, curves: [{ formula: '2x + 1' }] })
const at = (answer: GraphAnswer, said: Parameters<typeof landsOnGraph>[2]) => landsOnGraph(plot, answer, said)
const height = (said: string) => { const landing = at({ curve: 'answer' }, said); return landing && 'curve' in landing ? landing.curve(3) : null }

describe('an answer on a graph', () => {
  it('lands where it says', () => {
    expect(at({ point: [2, 'answer'] }, 5)).toEqual({ point: [2, 5] })
    expect(at({ point: ['answer', 0] }, -0.5)).toEqual({ point: [-0.5, 0] })
    expect(at({ point: ['answer', 'f(answer)'] }, -1)).toEqual({ point: [-1, -1] })
    expect(at({ point: 'answer' }, '$(1, -3)$')).toEqual({ point: [1, -3] })
    expect(at({ point: 'answer' }, 'Nowhere')).toBeNull()
    expect(at({ point: [2, 'answer'] }, null)).toBeNull()
  })

  it.each([
    ['y = 2x + 1', 7], ['$y = -3x$', -9], ['$y=\\frac{1}{2}x+1$', 2.5], ['f(x) = x²', 9], ['$2 \\cdot x^{2}$', 18], ['y = {2} x + {1}', 7], ['y={\\frac{1}{2}}x', 1.5], ['None of these', null], ['x = 3 or 4', null], ['constructor(x)', null],
  ])('%s is read as a curve', (said, value) => expect(height(said)).toBe(value))

  it('is said aloud, with how far it is', () => {
    expect(landingOnGraphInWords(plot, { point: [2, 'answer'] }, 3)).toBe('At x = 2, the line is higher than 3.')
    expect(landingOnGraphInWords(plot, { point: [2, 'answer'] }, 5)).toBe('At x = 2, the line is at 5.')
    expect(landingOnGraphInWords(plot, { curve: 'answer' }, 'y = 3x + 1')).toBe('At x = 1, y = 3x + 1 is at 4, and the line is at 3.')
    expect(landingOnGraphInWords(plot, { curve: 'answer' }, 'y = {3} x + {1}')).toBe('At x = 1, y = 3x + 1 is at 4, and the line is at 3.')
    expect(landingOnGraphInWords(plot, { curve: 'answer * x + 1' }, 2)).toBe('Your line is the same line.')
    expect(landingOnGraphInWords(plot, { curve: 'answer * x + 1' }, 3)).toBe('At x = 1, your line is at 4, and the line is at 3.')
  })
  it('names the line a point is on, and the one it misses', () => {
    const two = GraphShown.parse({ x: { min: -4, max: 4 }, y: { min: -4, max: 4 }, curves: [{ formula: 'x + 1', label: 'Ann' }, { name: 'g', formula: '3 - x', label: 'Ben' }] })
    expect(landingOnGraphInWords(two, { point: 'answer' }, '(2, 1)')).toBe('(2, 1) is on Ben, but not on Ann.')
    expect(landingOnGraphInWords(two, { point: 'answer' }, '(0, 0)')).toBe('(0, 0) is not on Ann or Ben.')
    expect(landingOnGraphInWords(two, { point: 'answer' }, '(1, 2)')).toBe('(1, 2) is on Ann and Ben.')
    expect(landingOnGraphInWords(two, { point: 'answer' }, '(9, 0)')).toBe('(9, 0) is off this graph.')
  })
  it('tells a learner who hears it where each line goes', () => {
    const two = GraphShown.parse({ x: { min: -4, max: 4 }, y: { min: -4, max: 4 }, curves: [{ formula: 'x + 1' }, { name: 'g', formula: 'x^2' }] })
    expect(graphInWords(two)).toBe('Graph. It goes from −4 to 4 across and −4 to 4 up. The blue line goes through (0, 1) and (2, 3). The orange curve goes through (−4, 16), (0, 0) and (4, 16).')
  })
  it('is the reply to a wrong answer nobody wrote one for', () => {
    const page = { id: 'p', kind: 'keypad', input: {}, before: [{ plot, answer: { point: [2, 'answer'] } }] } as unknown as PageDoc
    expect(pictureReply(page, 9)).toBe('At x = 2, the line is lower than 9.')
    expect(pictureReply(page, null)).toBeNull()
  })
})

const lessonTypes = courseLessonTypes()
const course = (part: object, labels: string[]): CourseDoc => {
  const input = { prompt: 'How high is the line at 2?', choices: labels.map((label, i) => ({ id: `c${i}`, label, hint: 'Go up from 2.' })), answer: 'c0', why: 'Two twos and one.' }
  const checked = checkCourse({ schemaVersion: 1, id: 'c', kind: 'course', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind: 'choose-one', before: [part], input }] }] }, lessonTypes)
  if (!checked.ok) throw new Error(JSON.stringify(checked.problems))
  return checked.course
}
const fault = (answer: GraphAnswer, labels: string[]) => craftProblems(course({ plot, answer }, labels), lessonTypes).find(problem => problem.code === 'picture-false')?.message

describe('a graph that would show something false', () => {
  it('is refused to a maker, and still opens', () => {
    expect(fault({ point: [2, 'answer'] }, ['5', '3'])).toBeUndefined()
    expect(fault({ curve: 'answer' }, ['y = 2x + 1', 'y = x + 2'])).toBeUndefined()
    expect(fault({ point: [2, 'answer'] }, ['4', '3'])).toBe('The right answer lands at (2, 4), and nothing is drawn there: no curve, no point and no corner.')
    expect(fault({ point: [2, 'answer'] }, ['5', '30'])).toBe('A wrong answer, 30, lands off the graph.')
    expect(fault({ curve: 'answer' }, ['y = 2x + 1', 'y = 1 + 2x'])).toContain('just like the right one')
    expect(fault({ curve: 'answer' }, ['y = 3x', 'y = x'])).toContain('is not a curve on this graph')
    expect(fault({ curve: 'answer' }, ['Up', 'Down'])).toContain('cannot be read as one')
  })

  it('opens a graph from before, with words and no answer', () => {
    expect(() => course({ plot: { prompt: 'The line.', curves: [{ formula: 'x' }] } }, ['5', '3'])).not.toThrow()
  })
})

describe('a graph that draws what is typed', () => {
  const page = ({ before, input }: { before: readonly object[]; input: Record<string, unknown> }, kind = 'keypad') => {
    const worked = kind === 'keypad' ? workPage(kind, input) : null
    if (worked && !worked.ok) throw new Error(JSON.stringify(worked))
    const checked = checkCourse({ schemaVersion: 1, id: 'c', kind: 'course', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind, before, input: worked?.ok ? worked.input : input }] }] }, lessonTypes)
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems))
    return craftProblems(checked.course, lessonTypes).filter(problem => problem.code === 'picture-false').map(({ message, fix }) => [message, fix])
  }
  const { side, line } = TYPED_PAGES
  const lines = (patch: object) => [{ plot: { ...line.before[0]!.plot, ...patch } }]
  const sides = (end: string[], shape = 'segment') => [{ plot: { ...side.before[0]!.plot, shapes: [...side.before[0]!.plot.shapes.slice(0, 4), { shape, of: [[0, 0], end] }] } }]

  it('is kept as the guide shows it', () => {
    expect(page(side)).toEqual([])
    expect(page(line)).toEqual([])
  })
  it('needs an answer that is typed', () => {
    const input = { prompt: 'Which line is it?', choices: [{ id: 'a', label: 'y = 2x + 1' }, { id: 'b', label: 'y = x', hint: 'Where does it start?' }], answer: 'a', why: 'It starts at 1.' }
    expect(page({ before: line.before, input }, 'choose-one')).toEqual([['The graph draws "answer", what the learner types, and nothing is typed on this page.', 'Ask it as a keypad page, or write the numbers themselves in the graph in place of "answer".']])
  })
  it('needs a number for a side', () => {
    expect(page({ before: side.before, input: line.input })).toEqual([['A side or an angle is drawn as long or as wide as "answer", and the right answer here is 2x+1, not a number.', 'Ask for a number, or draw the formula as a line: "curves": [{ "formula": "answer" }].']])
  })
  it('shows the right answer where it belongs', () => {
    expect(page({ before: sides(['0.8 * answer', '0.5 * answer']), input: side.input })[0]).toEqual(['With the right answer, 10, the side ends at (8, 5), and there is no corner there.', expect.stringContaining('["0.8 * answer", "0.6 * answer"]')])
    expect(page({ before: lines({ points: [{ name: 'A', x: 2, y: 6, drag: 'none' }] }), input: line.input })[0]![0]).toBe('The line of the right answer, 2x+1, misses the point (2, 6), and a point it misses gets a cross.')
    expect(page({ before: lines({ points: [], y: { min: 40, max: 50 } }), input: line.input })[0]![0]).toBe('The line of the right answer, 2x+1, is off the graph.')
    expect(page({ before: line.before, input: { ...line.input, sameAs: '2t + 1', mistakes: [{ entry: '4t + 1', say: 'It climbs 4 in 2 steps, so how much in one?' }] } })[0]![0]).toBe('The graph cannot draw the right answer, 2t+1, where "answer" stands.')
  })
})
