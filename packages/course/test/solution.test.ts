import { describe, expect, it } from 'vitest'
import { checkCourse, craftProblems, offeredOf, typesFor, type CourseDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { readEntry } from '../src/parts/keypad/judge.js'
import { makeFraction, readTyped } from '../src/parts/keypad/entry.js'
import { givenIn, readLine, toldOfLines, type Truth } from '../src/lesson-types/solution-lines.js'
import { slipIn, solutionType, type SolutionInput } from '../src/lesson-types/solution.js'

const node = (text: string) => readEntry(readTyped(text)).node!
const truth = (values: Record<string, string>): Truth => Object.fromEntries(Object.entries(values).map(([letter, text]) => [letter, node(text)]))
const told = (lines: string[], ...truths: Record<string, string>[]) => toldOfLines(lines.map(readLine), truths.map(truth))
const system: SolutionInput = solutionType.example
const question = solutionType.question!
const sheet = (...lines: string[]) => ({ lines: lines.map(readLine) })
const judged = (page: SolutionInput, ...lines: string[]) => question.judge(page, sheet(...lines))
const problems = (change: Partial<SolutionInput>) => { const read = solutionType.input.safeParse({ ...system, ...change }); return read.success ? [] : read.error.issues.map(({ message, params }: any) => [params?.code, message, params?.fix]) }

describe('what a line says', () => {
  const at = { x: '2', y: '3' }
  it('holds a line that comes from any two before it, and finds one that cannot be true', () => {
    expect(told(['3x + 2(2x - 1) = 12', '7x - 2 = 12', '7x = 14', 'x = 14/7 = 2', '7x = 10', 'y = 2x + 1'], at)).toEqual(['true', 'true', 'true', 'true', 'wrong', 'wrong'])
    expect(told(['3 = y', '3(2) + 2(3) = 12', '12 = 12', '16 ≠ 12', 'x < 5', 'x > 5'], at)).toEqual(['true', 'true', 'true', 'true', 'true', 'wrong'])
  })
  it('says nothing of what it cannot know', () => {
    // A letter of their own, words, half a line, nothing, and a line with no claim in it.
    expect(told(['m = 7', 'let x be adult', '3x + = 4', '', '3x + 2y', 'S = 3(2) + 2(3)'], at)).toEqual(Array(6).fill('unknown'))
  })
  it('reads several things on a line, therefore, and a line that goes on from the last', () => {
    expect(told(['∴ x = 2, y = 3', 'x = 2, y = 4', '3x + 2(2x - 1)', '= 3x + 4x - 2', '= 7x - 1'], at)).toEqual(['true', 'wrong', 'unknown', 'true', 'wrong'])
    const spaced = (...parts: string[]) => parts.flatMap((part, i) => [...(i ? [' '] : []), ...readLine(part)])
    expect(toldOfLines([spaced('x = 2', 'y = 3'), spaced('3', 'x = 6'), spaced('x = 2', 'or', 'x = 9')], [truth(at)])).toEqual(['true', 'true', 'wrong'])
    expect(told(['x = 1,200', 'x + 1 = 1,201'], { x: '1200' })).toEqual(['true', 'true'])
  })
  it('takes either root, and either sign', () => {
    const roots = [{ x: '3' }, { x: '-1' }]
    expect(told(['x^2 - 2x - 3 = 0', '(x - 3)(x + 1) = 0', 'x - 3 = 0', 'x = -1', 'x = 1 ± 2', 'x = 1', '(x + 3)(x - 1) = 0'], ...roots)).toEqual(['true', 'true', 'true', 'true', 'true', 'wrong', 'wrong'])
  })
  it('takes a formula with ± under a fraction', () => {
    expect(told(['x = (2 ± sqrt(16))/2', 'x = ±3', 'x = (2 ± sqrt(4))/2'], { x: '3' }, { x: '-1' })).toEqual(['true', 'true', 'wrong'])
  })
  it('still finds a slip in a line of money, and lets a number rounded early pass', () => {
    expect(told(['0.05x + 0.1(50 - x) = 3.5', '5 - 0.05x = 3.5', '5 + 0.05x = 3.5', '0.05x = 2.5'], { x: '30' })).toEqual(['true', 'true', 'wrong', 'wrong'])
    expect(told(['300x - 99 = 0'], { x: '1/3' })).not.toContain('wrong')
  })
  it('never calls a rounded line wrong', () => {
    const ladder = { h: '5sin(72)' }
    expect(told(['sin(72) = h/5', '0.95 = h/5', '0.951 = h/5', 'h = 4.8', 'h = 4.755', 'h = 5', 'h ≈ 4.76', 'h^2 = 22.6'], ladder)).not.toContain('wrong')
    expect(told(['h = 5cos(72)', 'h = 1.5', 'h = 6', 'cos(72) = h/5'], ladder)).toEqual(Array(4).fill('wrong'))
    expect(told(['0.33 = x', '3x = 1', '3x = 0.99', 'x = 0.5'], { x: '1/3' })).toEqual(['unknown', 'true', 'unknown', 'wrong'])
    // Whole numbers are what they say.
    expect(told(['200x = 201'], { x: '1' })).toEqual(['wrong'])
  })
  it('finds the value of a letter only once nothing is left to do', () => {
    const given = (text: string, ...letters: string[]) => givenIn([readLine(text)], letters).map(one => one.letter)
    expect([given('x = 28/7', 'x'), given('x = 14/7 = 2', 'x'), given('2 = x', 'x'), given('x = 2/3', 'x'), given('x = 1 + 1', 'x'), given('x = 2y', 'x'), given('(2, 3)', 'x', 'y')]).toEqual([[], ['x'], ['x'], ['x'], [], [], ['x', 'y']])
  })
})

describe('light in a science course', () => {
  const lens: SolutionInput = { prompt: 'Where is the image, and how tall is it?', given: ['1/10 = 1/30 + 1/d', 'h/4 = -d/30'], find: ['d', 'h'], solution: ['1/d = 1/10 - 1/30', '1/d = 2/30', 'd = 15', 'h = -4(15)/30 = -2'], why: 'The minus says it is upside down.' }
  const near: SolutionInput = { prompt: 'Where is the image?', given: ['1/10 = 1/6 + 1/d'], find: ['d'], solution: ['1/d = 1/10 - 1/6', '1/d = -2/30', 'd = -15'], why: 'The minus says it is in front of the lens.' }
  const bend: SolutionInput = { prompt: 'What is the angle in the glass, to one decimal place?', given: ['1sin(40) = 1.52sin(r)'], find: ['r'], solution: ['sin(r) = sin(40)/1.52', 'sin(r) = 0.423', 'r = 25.0'], why: 'Light slows down in glass.' }
  const all = courseLessonTypes()
  it('is offered as a sheet, and goes through the checker', () => {
    expect(typesFor('science')).toHaveProperty('solution')
    const pages = [lens, near, bend].map((input, i) => ({ id: `p${i}`, kind: 'solution', input }))
    const course = { schemaVersion: 1, kind: 'course', id: 'light', name: 'Light', subject: 'Science', lessons: [{ id: 'l', name: 'Lenses', pages }] } as unknown as CourseDoc
    expect(checkCourse(course, all)).toMatchObject({ ok: true })
    expect(craftProblems(course, all, offeredOf(all)).filter(({ code }) => code === 'kind-not-offered')).toEqual([])
  })
  it('finds a wrong sign on the line where it happened', () => {
    expect(slipIn(lens, sheet('1/d = 1/10 + 1/30', 'd = 7.5').lines)).toMatchObject({ line: 0 })
    expect(slipIn(lens, sheet('1/d = 1/10 - 1/30', 'd = 15', 'h = 4(15)/30 = 2').lines)).toMatchObject({ line: 2 })
    expect(slipIn(near, sheet('1/d = 1/10 - 1/6', 'd = 15').lines)).toMatchObject({ line: 1 })
    expect(slipIn(bend, sheet('sin(r) = 1.52sin(40)').lines)).toMatchObject({ line: 0 })
    expect([judged(lens, 'd = 15', 'h = -2'), judged(near, 'd = -15'), judged(bend, 'r = 25')]).toEqual(Array(3).fill({ outcome: 'right' }))
  })
  it('reads a number times a bracket over another as one fraction, typed or with the fraction key', () => {
    expect(readEntry(readTyped('4(15)/30')).node).toEqual(readEntry(readTyped('(4(15))/30')).node)
    const onTop = { entry: readTyped('4(15)'), cursor: { path: [], at: 5 } }
    expect(makeFraction(onTop)).toEqual({ entry: [{ box: 'fraction', rows: [readTyped('4(15)'), []] }], cursor: { path: [0, 1], at: 0 } })
    expect(readTyped('(15)/30')).toEqual(readTyped('15/30'))
  })
})

describe('a solution', () => {
  it('is right when every letter has its value, with working or without', () => {
    expect(judged(system, 'x = 2')).toBeNull()
    expect(judged(system, 'x = 2', 'y = 3')).toEqual({ outcome: 'right' })
    expect(judged(system, '(2, 3)')).toEqual({ outcome: 'right' })
    expect(judged(system, 'x = 5', 'x = 2', 'y = 3')).toEqual({ outcome: 'right' })
  })
  it('shows the first line that went wrong, in the words of the author where there are any', () => {
    expect(slipIn(system, sheet('3x + 2(2x - 1) = 12', '3x + 4x - 1 = 12', '7x = 13').lines)).toEqual({ line: 1, say: system.mistakes![0]!.say })
    expect(slipIn(system, sheet('12 = 3x + 4x - 1').lines)?.say).toBe(system.mistakes![0]!.say)
    expect(slipIn(system, sheet('3x + 2(2x - 1) = 12', 'm = 3', '7x = 12').lines)).toEqual({ line: 2, say: 'Line 1 is right and line 3 is not, so look at the step between them.' })
  })
  it('does not tell a guess apart until it is checked, unless there is working over it', () => {
    expect(slipIn(system, sheet('x = 5').lines)).toBeNull()
    expect(slipIn(system, sheet('x = 5').lines, true)).toMatchObject({ line: 0 })
    expect(slipIn(system, sheet('7x = 14', 'x = 5').lines)).toMatchObject({ line: 1 })
  })
  it('puts a wrong answer back into the question', () => {
    expect(judged(system, 'm = 7', 'x = 1', 'y = 1')).toEqual({ outcome: 'wrong', note: 'Put $x = 1$ and $y = 1$ into $3x+2y=12$. The left side is $5$ and the right side is $12$.' })
  })
  it('says which equation the numbers miss, and never a line, when there are only final values', () => {
    const note = (...lines: string[]) => judged(system, ...lines)?.note
    expect(note('x = 3', 'y = 5')).toBe('$x = 3$ and $y = 5$ fit the first equation, but not the second.')
    expect(note('x = 4', 'y = 0')).toBe('$x = 4$ and $y = 0$ fit the second equation, but not the first.')
    expect(note('x = 9', 'y = 9')).toBe('$x = 9$ and $y = 9$ do not fit the first equation.')
    // One letter is right. Neither that nor the value of the other is told.
    expect(note('x = 2', 'y = 8')).toBe('$x = 2$ and $y = 8$ do not fit the first equation.')
  })
  it('names the only equation there is, the value that misses it, and the mistake the author knows', () => {
    const roots: SolutionInput = { prompt: 'Solve.', given: ['x^2 - 2x - 3 = 0'], find: ['x'], solution: ['(x - 3)(x + 1) = 0', 'x = 3, x = -1'], mistakes: [{ line: 'x = 1', say: 'Look at the signs in the brackets.' }], why: 'Either bracket can be zero.' }
    expect(solutionType.input.safeParse(roots).success).toBe(true)
    expect(judged(roots, 'x = 3', 'x = 5')?.note).toBe('$x = 5$ does not fit $x^{2}-2x-3=0$.')
    expect(judged(roots, 'x = 3', 'x = 1')?.note).toBe('Look at the signs in the brackets.')
  })
  it('only says that they do not fit where no equation is given, as in a story', () => {
    const story: SolutionInput = { prompt: 'A play sold 10 tickets for 70 dollars, at 9 and 5 dollars. Find a and s.', find: ['a', 's'], solution: ['a + s = 10', '9a + 5s = 70', '4a = 20', 'a = 5', 's = 5'], why: 'Two facts, two equations.' }
    expect(solutionType.input.safeParse(story).success).toBe(true)
    expect(judged(story, 'a = 5', 's = 8')).toEqual({ outcome: 'wrong', note: 'Those numbers do not fit the question. Look through your working once more.' })
  })
  it('keeps what it says of typed working', () => {
    expect(judged(system, '3x + 2(2x - 1) = 12', '7x = 12', 'x = 1', 'y = 1')?.note).toBe('Line 1 is right and line 2 is not, so look at the step between them.')
    expect(judged(system, 'x + y = 50', 'x = 1', 'y = 1')?.note).toBe('Line 1 does not agree with the question. Read it once more.')
    expect(judged(system, '7x = 14', 'x = 14/7 = 2', 'y = 8')?.note).toBe('Line 2 is right and line 3 is not, so look at the step between them.')
  })
  it('asks for the values, or for other ones, in words that fit how it is worked out', () => {
    const why = (...lines: string[]) => question.whyNoCheck!(system, sheet(...lines))
    expect(why('x = 2')).toBe('Write what $x$ and $y$ are.')
    expect(why('7x = 14')).toBe('Write what $x$ and $y$ are, each on a line.')
    expect(why('x = 1', 'y = 1')).toBe('You tried that answer already. Look through your working once more.')
    expect(why('7x = 7', 'x = 1', 'y = 1')).toBe('You tried that answer already. Find the line that went wrong.')
  })
  it('wants both roots, and takes another answer that fits all that is given', () => {
    const roots: SolutionInput = { prompt: 'Solve.', given: ['x^2 - 2x - 3 = 0'], find: ['x'], solution: ['(x - 3)(x + 1) = 0', 'x = 3, x = -1'], why: 'Either bracket can be zero.' }
    expect(solutionType.input.safeParse(roots).success).toBe(true)
    expect(judged(roots, 'x = 3')).toEqual({ outcome: 'wrong', note: 'That is right, and $x$ has another value too.' })
    expect(judged(roots, 'x = -1', 'x = 3')).toEqual({ outcome: 'right' })
    expect(judged({ ...roots, solution: ['(x - 3)(x + 1) = 0', 'x = 3'] }, 'x = -1')).toEqual({ outcome: 'right' })
  })
  it('takes a rounded answer, and says when it was rounded too soon', () => {
    const ladder: SolutionInput = { prompt: 'What is its height h, to one decimal place?', find: ['h'], solution: ['sin(72) = h/5', 'h = 5sin(72) = 4.8'], why: 'Sine is the side across over the ladder.' }
    expect(solutionType.input.safeParse(ladder).success).toBe(true)
    expect([judged(ladder, 'h = 4.8'), judged(ladder, 'h = 4.755')].map(one => one?.outcome)).toEqual(['right', 'right'])
    expect(judged(ladder, 'h = 4.7')).toMatchObject({ outcome: 'wrong', note: expect.stringContaining('round only then') })
  })
  it('may be checked again only once it says something else', () => {
    const wrong = question.retry!(system, sheet('x = 1', 'y = 1'))
    expect(question.canCheck(system, wrong)).toBe(false)
    expect(question.canCheck(system, { ...wrong, lines: sheet('x = 2', 'y = 1').lines })).toBe(true)
    expect(question.answer.safeParse(JSON.parse(JSON.stringify(question.reveal!(system, wrong)))).success).toBe(true)
    expect(question.judge(system, question.reveal!(system, wrong))).toEqual({ outcome: 'right' })
  })
  it('can be written by an AI, a line at a time', () => {
    const one = question.act!(system, sheet('7x = 14'), { action: 'write', line: '2', text: 'x = 2' })
    expect(one).toEqual({ ok: true, value: sheet('7x = 14', 'x = 2') })
    expect(question.act!(system, sheet(''), { action: 'write', line: '9', text: 'x' }).ok).toBe(false)
  })
})

describe('what an author sends', () => {
  it('is refused with what to do about it', () => {
    expect(problems({})).toEqual([])
    expect(problems({ solution: ['3x + 2(2x - 1) = 12', '7x = 10', 'x = 2', 'y = 3'] })).toEqual([['solution-wrong', '"7x = 10" is not true for x = 2 and y = 3.', expect.stringContaining('Work this line out again')]])
    expect(problems({ given: ['y = 2x - 1', '3x + 2y = 13'] })).toEqual([['solution-wrong', '"3x + 2y = 13" is not true for x = 2 and y = 3.', expect.stringContaining('Change what is given')]])
    expect(problems({ solution: ['7x = 14', 'x = 2'] })).toEqual([['solution-find', 'The solution never says what y is.', expect.stringContaining('End "solution"')]])
    expect(problems({ solution: ['Replace y with 2x - 1!', 'x = 2', 'y = 3'] })).toEqual([['solution-line', '"Replace y with 2x - 1!" cannot be read as a line of maths.', expect.stringContaining('one line of maths')]])
    expect(problems({ mistakes: [{ line: '7x = 14', say: 'No.' }] })).toEqual([['solution-mistake', expect.stringContaining('is not wrong'), expect.any(String)]])
  })
})

describe('equations the learner writes too', () => {
  const invest: SolutionInput = {
    prompt: 'You invest \\$8000, part at 3% and the rest at 5%, and earn \\$340 in a year. Let $x$ be the amount at 3% and $y$ the amount at 5%.',
    given: ['x + y = 8000', '0.03x + 0.05y = 340'], hideGiven: true, find: ['x', 'y'],
    solution: ['x = 8000 - y', '0.03(8000 - y) + 0.05y = 340', '240 + 0.02y = 340', 'y = 5000', 'x = 8000 - 5000 = 3000'], why: 'It fits both.',
  }
  it('never says what they are in a reply, for an answer alone and for a whole sheet', () => {
    for (const lines of [['x = 5000', 'y = 3000'], ['x + y = 8000', 'x = 5000', 'y = 3000'], ['x = 1', 'y = 1']]) {
      const said = judged(invest, ...lines) as { outcome: string; note: string }
      expect(said.outcome).toBe('wrong')
      expect(said.note).not.toMatch(/0\.03|first equation|second equation|left side/)
    }
    expect((judged(invest, 'x = 5000', 'y = 3000') as { note: string }).note).toBe('Put $x = 5000$ and $y = 3000$ into your own equations. If they fit, an equation is wrong. If not, the mistake is in your solving.')
    expect(judged(invest, 'x = 3000', 'y = 5000')).toEqual({ outcome: 'right' })
  })
  it('needs equations to hide, and a question that names its letters by itself', () => {
    expect(solutionType.input.safeParse(invest).success).toBe(true)
    expect(problems({ hideGiven: true, given: undefined }).map(([code]) => code)).toContain('solution-hidden')
    expect(problems({ hideGiven: true }).map(([code]) => code)).toEqual(['solution-letter', 'solution-letter'])
  })
})
