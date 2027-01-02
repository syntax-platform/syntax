import { describe, expect, it } from 'vitest'
import { graphInWords, builtInLessonTypes, checkCourse, judgePlot, missInWords, pointsMet, putIn, dragEnds, newCourse, parseFormula, plotInput, ratiosAt, solvePlot, startValues, curvesAt, type PlotInput } from '../src/index.js'

const lessonTypes = builtInLessonTypes()
const example = lessonTypes.get('plot')!.example as PlotInput

function problems(input: unknown): string[] {
  const parsed = plotInput.safeParse(input)
  return parsed.success ? [] : parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`)
}

describe('the plot calculator', () => {
  const at = (formula: string, values: Record<string, number> = {}) => {
    const input = plotInput.parse({ ...example, goal: undefined, curves: [{ name: 'f', formula }], sliders: [], points: [{ name: 'A', x: 1, y: 2 }] })
    return curvesAt(input, { ...startValues(input), ...values }).f!(values.x ?? 0)
  }
  it('reads ordinary school formulas', () => {
    expect(at('2x + 1', { x: 3 })).toBe(7)
    expect(at('3(x + 1)', { x: 1 })).toBe(6)
    expect(at('-x^2', { x: 3 })).toBe(-9)
    expect(at('2^3^2')).toBe(512)
    expect(at('(x + 1)(x - 1)', { x: 3 })).toBe(8)
    expect(at('sqrt(16) + abs(-2)')).toBe(6)
    expect(at('A.y * x', { x: 4 })).toBe(8)
    expect(at('x \u2212 1', { x: 4 })).toBe(3)
    expect(at('max(x, 2)', { x: 1 })).toBe(2)
    expect(Math.abs(at('sin(pi / 2)') - 1)).toBeLessThan(1e-12)
  })
  it('refuses what it cannot read, in plain words', () => {
    expect(() => parseFormula('2 + ')).toThrow(/ends too early/)
    expect(() => parseFormula('(x + 1')).toThrow(/not closed/)
    expect(() => parseFormula('x; drop')).toThrow(/cannot be used/)
    expect(() => parseFormula('')).toThrow(/empty/)
  })
})

describe('the plot page', () => {
  it('takes its own example', () => {
    expect(problems(example)).toEqual([])
  })

  it('judges the goal: the line through (2, 3)', () => {
    const input = plotInput.parse(example)
    expect(judgePlot(input, startValues(input)).right).toBe(false)
    expect(judgePlot(input, { ...startValues(input), m: 1, b: 1 }).right).toBe(true)
    expect(judgePlot(input, { ...startValues(input), m: 0.5, b: 2 }).right).toBe(true)
    expect(judgePlot(input, { ...startValues(input), m: 2, b: 2 }).right).toBe(false)
  })

  it('finds a setting that meets the goal, for showing the answer', () => {
    const solved = solvePlot(plotInput.parse(example))
    expect(solved.complete).toBe(true)
    expect(solved.values!.m! * 2 + solved.values!.b!).toBe(3)
  })

  it('refuses a goal met at the start, or one nothing can reach', () => {
    const free = { ...example, sliders: [{ ...example.sliders[0]!, start: 1 }, { ...example.sliders[1]!, start: 1 }] }
    expect(problems(free).join(' ')).toMatch(/already met at the start/)
    const never = { ...example, goal: { say: 'Up high.', all: [{ value: 'f(2)', equals: 40 }] } }
    expect(problems(never).join(' ')).toMatch(/No setting of the sliders and points meets the goal/)
  })

  it('names unknown names, a goal with x, and m(x) meant as times', () => {
    expect(problems({ ...example, curves: [{ name: 'f', formula: 'k*x' }] }).join(' ')).toMatch(/"k" is not a slider/)
    expect(problems({ ...example, goal: { say: 'x.', all: [{ value: 'x', equals: 1 }] } }).join(' ')).toMatch(/A goal cannot use x/)
    expect(problems({ ...example, curves: [{ name: 'f', formula: 'm(x + 1)' }] }).join(' ')).toMatch(/Write m\*\( \) to multiply/)
  })

  it('can drag a point to a goal', () => {
    const input = {
      prompt: 'Drag A onto the curve where x is 2.',
      curves: [{ name: 'f', formula: 'x^2 / 2' }],
      points: [{ name: 'A', x: -3, y: -3 }],
      goal: { say: 'A sits at (2, 2) on the curve.', all: [{ value: 'A.x', equals: 2 }, { value: 'A.y', equals: 2 }] },
      why: 'At x = 2 the curve is 2 squared over 2, which is 2.',
    }
    expect(problems(input)).toEqual([])
    const parsed = plotInput.parse(input)
    expect(judgePlot(parsed, { 'A.x': 2, 'A.y': 2 })).toMatchObject({ right: true, met: 2, of: 2 })
    expect(judgePlot(parsed, { 'A.x': 2, 'A.y': 1 })).toMatchObject({ right: false, met: 1 })
  })

  it('a course with a plot page passes the course checker', () => {
    const course = { ...newCourse('lines', 'Lines'), lessons: [{ id: 'one', name: 'One', pages: [{ id: 'p', kind: 'plot', input: example }] }] }
    expect(checkCourse(course, lessonTypes).ok).toBe(true)
  })
})

describe('points judged one by one', () => {
  const rule = plotInput.parse({
    prompt: 'Place the values of 2x.', x: { min: 0, max: 5 }, y: { min: 0, max: 10 },
    curves: [{ formula: '2x', after: true }],
    points: [{ name: 'A', x: 1, y: 0, drag: 'y', step: 1 }, { name: 'B', x: 3, y: 0, drag: 'y', step: 1 }],
    goal: { say: 'At 1 it is 2, at 3 it is 6.', all: [{ value: 'A.y', equals: 2 }, { value: 'B.y - f(3)', equals: 0 }] },
  })
  const at = (a: number, b: number) => pointsMet(rule, { 'A.x': 1, 'A.y': a, 'B.x': 3, 'B.y': b })
  it('keeps the right one and leaves the wrong one', () => {
    expect(at(2, 1)).toEqual(['A'])
    expect(at(0, 6)).toEqual(['B'])
    expect(at(2, 6)).toEqual(['A', 'B'])
  })
  const line = { ...rule, curves: [{ name: 'f', formula: 'A.y + (B.y - A.y) * x' }] as PlotInput['curves'] }
  const two = { 'A.x': 1, 'A.y': 2, 'B.x': 3, 'B.y': 5 }
  it('keeps an end of a line that is right by itself', () => {
    expect(pointsMet({ ...line, goal: { say: 's', all: [{ value: 'A.y', equals: 2 }, { value: 'B.y', equals: 6 }] } }, two)).toEqual(['A'])
  })
  it('keeps none where the goal asks the line that both ends hold', () => {
    expect(pointsMet({ ...line, goal: { say: 's', all: [{ value: 'f(0)', equals: 2 }, { value: 'B.y', equals: 6 }] } }, two)).toEqual([])
  })
  it('keeps none where two only matter together', () => {
    expect(pointsMet({ ...rule, goal: { say: 's', all: [{ value: 'A.y + B.y', equals: 8 }] } }, { 'A.x': 1, 'A.y': 2, 'B.x': 3, 'B.y': 6 })).toEqual([])
  })
})

describe('what the graph shows of a wrong point', () => {
  const place = (extra: object) => plotInput.parse({ prompt: 'Place it.', x: { min: -4, max: 4 }, y: { min: -4, max: 4 }, ...extra })
  const meet = place({ curves: [{ formula: 'x + 1' }, { name: 'g', formula: '3 - x' }], points: [{ name: 'P', x: -2, y: -2, step: 1 }], goal: { say: '(1, 2)', all: [{ value: 'P.x', equals: 1 }, { value: 'P.y', equals: 2 }] } })
  const at = (x: number, y: number) => missInWords(meet, { 'P.x': x, 'P.y': y })
  it('names the line it is on and the one it is not', () => {
    expect(at(2, 1)).toBe('Your point is on the orange line, and not on the blue line.')
    expect(at(0, 1)).toBe('Your point is on the blue line, and not on the orange line.')
    expect(at(0, 0)).toBe('Your point is on neither line.')
    expect(at(1, 2)).toBeNull()
  })
  const rule = (formula: string, goal: number, after = true) => place({ y: { min: -4, max: 12 }, curves: [{ formula, after }], points: [{ name: 'A', x: 2, y: 0, drag: 'y', step: 1 }], goal: { say: 's', all: [{ value: 'A.y', equals: goal }] } })
  it('puts the number into a rule and does not work it out', () => {
    expect(missInWords(rule('2x - 1', 3), { 'A.x': 2, 'A.y': 2 })).toBe('Your point is at height 2. When x is 2, the rule gives 2 × 2 − 1.')
    expect(missInWords(rule('2x - 1', 3, false), { 'A.x': 2, 'A.y': 2 })).toBe('At 2, your point is below the line.')
    expect(missInWords(rule('2x - 1', 5), { 'A.x': 2, 'A.y': 2 })).toBeNull()
  })
  it('calls points by their letters, and says how a line runs between two', () => {
    const line = place({ y: { min: -2, max: 8 }, curves: [{ formula: 'A.y + (B.y - A.y) / 2 * x' }], points: [{ name: 'A', x: 0, y: 3, drag: 'y', step: 1 }, { name: 'B', x: 2, y: 3, drag: 'y', step: 1 }], goal: { say: 's', all: [{ value: 'A.y', equals: 1 }, { value: 'B.y', equals: 5 }] } })
    const says = (a: number, b: number) => lessonTypes.get('plot')!.question!.judge(line, { 'A.x': 0, 'A.y': a, 'B.x': 2, 'B.y': b })
    expect(says(1, 4)).toEqual({ outcome: 'wrong', note: 'A is right. From A to B your line climbs 3 in two steps.' })
    expect(says(3, 3)).toEqual({ outcome: 'wrong', note: 'From A to B your line stays level.' })
    expect(says(2, 6)).toEqual({ outcome: 'wrong', note: '' })
  })
  it('tells the page of its longest replies, so there is room for them', () => {
    const two = place({ y: { min: -2, max: 8 }, curves: [{ formula: '2x - 1', after: true }], points: [{ name: 'A', x: 1, y: 0, drag: 'y', step: 1 }, { name: 'B', x: 2, y: 0, drag: 'y', step: 1 }], goal: { say: 's', all: [{ value: 'A.y', equals: 1 }, { value: 'B.y', equals: 3 }] } })
    expect(lessonTypes.get('plot')!.question!.everyNote!(two)).toContain('A is right. B is at height 0. When x is 2, the rule gives 2 × 2 − 1.')
    expect(lessonTypes.get('plot')!.question!.everyNote!(meet)).toEqual(['Your point is on neither line.', 'Your point is on the blue line, and not on the orange line.', 'Your point is on the orange line, and not on the blue line.'])
  })
  it.each([['2x - 1', 2, '2 × 2 − 1'], ['(x-3)^2+1', 1, '(1 − 3)² + 1'], ['x^2', -3, '(−3)²'], ['-x + 4', 2, '−2 + 4'], ['3*x', -1, '3 × (−1)'], ['x', 2, null], ['sin(x)', 2, null], ['x^5', 2, null], ['4', 2, null]])('%s at %i', (formula, x, said) => expect(putIn(formula, x)).toBe(said))
})

describe('the live maths of a graph', () => {
  const page = (extra: object = {}) => ({ prompt: 'Drag P.', x: { min: 0, max: 10 }, y: { min: 0, max: 10 }, curves: [{ formula: '0.75 * x' }], points: [{ name: 'P', x: 4, y: 3, on: 'f', step: 1, min: 1.5, max: 8.5 }], goal: { say: 's', all: [{ value: 'P.x', equals: 8 }] }, ...extra })
  const ratios = [{ label: 'tan A', over: { value: 'P.y', name: 'opposite', color: 'orange', equals: 6 }, under: { value: 'P.x', name: 'adjacent' } }, { over: { value: 'P.x' }, under: { value: '3' }, equals: 2 }]
  const at = (x: number) => ratiosAt(plotInput.parse(page({ ratios })), { 'P.x': x, 'P.y': 3 })
  it('works out each ratio where the point is, and says when it is the one asked for', () => {
    expect(at(8).map(({ words }) => words)).toEqual(['tan A = opposite 6 over adjacent 8 = 0.75', '8 over 3 ≈ 2.67'])
    expect(at(8)[0]).toMatchObject({ sign: '=', over: { text: '6', color: 'orange', met: true }, under: { text: '8', met: false }, result: { text: '0.75' } })
    expect([4, 6].map(x => at(x)[1]!.result.met)).toEqual([false, true])
  })
  it('says the angle of the moment in the name of a ratio', () => {
    const named = (label: string) => page({ ratios: [{ ...ratios[0], label }] })
    const input = plotInput.parse(named('tan {round(atan(P.y / P.x) * 1800 / pi) / 10}°'))
    expect(ratiosAt(input, { 'P.x': 8, 'P.y': 3 })[0]!.label).toBe('tan 36.9°')
    // 36.9° was rounded, and 60° was not.
    expect(ratiosAt(input, { 'P.x': 8, 'P.y': 3 })[0]).toMatchObject({ named: '≈', sign: '=', words: 'tan 36.9° ≈ opposite 6 over adjacent 8 = 0.75' })
    const half = plotInput.parse(page({ ratios: [{ label: 'cos 60°', over: { value: '5' }, under: { value: '10' } }] }))
    expect(ratiosAt(half, { 'P.x': 8, 'P.y': 3 })[0]!.named).toBe('=')
    expect(problems(named('tan {Q.x}°'))[0]).toMatch(/^ratios\.0\.label: /)
  })
  it('refuses a formula that cannot be read, in a ratio and in a wrong answer', () => {
    expect(problems(page({ ratios: [{ over: { value: 'Q.x' }, under: { value: '3' } }] }))[0]).toMatch(/^ratios\.0\.over\.value: /)
    expect(problems(page({ wrong: 'It is {Q.x}.' }))[0]).toMatch(/^wrong: /)
  })
  it('draws up to six lines, and stops one where its author says', () => {
    const lines = Array.from({ length: 6 }, (_, i) => ({ name: `l${i}`, formula: `x + ${i}` }))
    expect(problems(page({ curves: lines, points: [{ name: 'P', x: 4, y: 3 }], shapes: undefined, goal: undefined })).filter(one => one.startsWith('curves'))).toEqual([])
    expect(problems(page({ curves: [{ name: 'f', formula: 'x', to: 900 }] }))[0]).toMatch(/^curves\.0\.to: The line has to stop/)
    const stops = plotInput.parse({ ...example, x: { min: 0, max: 8 }, goal: undefined, sliders: [], points: [], shapes: undefined, curves: [{ name: 'f', formula: '2x', to: 3 }] })
    expect(graphInWords(stops)).toContain('goes through (0, 0) and (3, 6), and stops there.')
  })
  it('keeps a point between its ends, on its own grid', () => {
    const input = plotInput.parse(page())
    expect(dragEnds(input, input.points[0]!, 'x')).toEqual({ min: 2, max: 8 })
    expect(problems(page({ goal: { say: 's', all: [{ value: 'P.x', equals: 9 }] } }))).not.toEqual([])
    const { valid } = lessonTypes.get('plot')!.question!
    expect([1, 2, 8, 9].map(x => valid(input, { 'P.x': x, 'P.y': 3 }))).toEqual([false, true, true, false])
  })
  it('takes an answer at the very end, also where a step has no end to its decimals', () => {
    const step = Math.sqrt(3)
    const input = plotInput.parse(page({ x: { min: 0, max: 13 }, points: [{ name: 'P', x: 4 * step, y: 4, on: 'f', step, min: 3 * step, max: 7 * step }], goal: { say: 's', all: [{ value: 'P.x', equals: 6 * step }] } }))
    const { min, max } = dragEnds(input, input.points[0]!, 'x')
    const { valid } = lessonTypes.get('plot')!.question!
    expect([min, max, max + step].map(x => valid(input, { 'P.x': x, 'P.y': 4 }))).toEqual([true, true, false])
  })
  it('says what a wrong answer is and what it should be', () => {
    expect(lessonTypes.get('plot')!.question!.judge(plotInput.parse(page({ wrong: 'Opposite is {P.y}, and it should be 6.' })), { 'P.x': 6, 'P.y': 3 })).toEqual({ outcome: 'wrong', note: 'Opposite is 4.5, and it should be 6.' })
  })
})
