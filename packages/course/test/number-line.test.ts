import { describe, expect, it } from 'vitest'
import { checkCourse, craftProblems, landingInWords, lineInWords, pictureReplies, standsOn, walkOn, type CourseDoc, type NumberLine, type PageDoc } from '../src/index.js'
import { numberIn } from '../src/said-number.js'
import { courseKinds } from '../src/parts/index.js'
import { lineReply, lineTrouble } from '../src/figures/number-line.js'

const kinds = courseKinds()
const line: NumberLine = { type: 'number-line', low: -5, high: 6, step: 1, marks: [{ at: -3, name: 'Dawn' }, { at: 4, name: 'Noon' }], hop: { from: -3, to: 4 } }

describe('what an answer says', () => {
  it.each([
    ['7 degrees', 7], ['12 degrees', 12], ['−3', -3], ['$-3$', -3], ['1,200 people', 1200], ['0.5', 0.5], ['1/2', 0.5], ['$\\frac{3}{4}$', 0.75], ['7°', 7], ['5cm', 5], ['Apollo-7', 7],
    ['7 or 8', null], ['3x', null], ['x2', null], ['seven', null], ['3 + 4', null], ['3-4', null], ['', null],
  ])('%s says %s', (label, value) => expect(numberIn(label)).toBe(value))

  it('is the whole line that is built from tiles, once it is full', () => {
    const tiles = kinds.get('build-from-tiles')!, input = tiles.input.parse(tiles.example)
    const built = tiles.question!.reveal!(input, tiles.question!.begin(input))
    expect(tiles.question!.says!(input, tiles.question!.begin(input))).toBe(null)
    expect(tiles.question!.says!(input, built)).toMatch(/=/)
  })

  it('is asked of the kind, whichever way the answer was given', () => {
    const choose = kinds.get('choose-one')!, keypad = kinds.get('keypad')!
    expect(choose.question!.says!({ prompt: 'p', choices: [{ id: 'a', label: '4 degrees' }, { id: 'b', label: '7' }], answer: 'b' }, 'a')).toBe(4)
    expect(choose.question!.says!(choose.example, '')).toBe(null)
    expect(choose.question!.says!({ prompt: 'p', choices: [{ id: 'a', label: '$y = 2x$' }, { id: 'b', label: '7' }], answer: 'b' }, 'a')).toBe('$y = 2x$')
    const typed = (text: string) => keypad.question!.says!(keypad.example, { entry: [...text], cursor: { path: [], at: text.length }, tried: [text] })
    expect(typed('-2')).toBe(-2)
    expect(typed('3+4')).toBe(7)
    expect(typed('3+')).toBe(null)
    expect(typed('2x+1')).toBe('2x+1')
  })
})

describe('the number line', () => {
  it('says where an answer lands', () => {
    expect(lineInWords(line)).toBe('Number line from −5 to 6. Dawn is at −3. Noon is at 4. A hop goes from Dawn to Noon.')
    expect(landingInWords(line, 1)).toBe('A hop of 1 from Dawn lands on −2, 6 short of Noon.')
    expect(landingInWords(line, 7)).toBe('A hop of 7 from Dawn lands on Noon.')
    expect(landingInWords(line, 9)).toBe('A hop of 9 from Dawn lands on 6, 2 past Noon.')
    expect(landingInWords({ ...line, hop: { from: 4, to: -3 } }, 3)).toBe('A hop of 3 from Noon lands on 1, 4 short of Dawn.')
    expect(landingInWords(line, null)).toBe('')
  })

  it('knows the places that several answers say', () => {
    const cities: NumberLine = { type: 'number-line', low: -5, high: 5, step: 1, marks: [{ at: -4, name: 'Oslo' }, { at: 3, name: 'Rome' }] }
    expect(standsOn(cities, ['Rome', 2])).toEqual({ stands: [{ at: 3, name: 'Rome' }, { at: 2 }], inTurn: false, against: [] })
    expect(standsOn(cities, ['Rome', 'Lima'])).toBeNull()
    expect(standsOn(cities, 3)).toBeNull()
    expect(landingInWords(cities, { inTurn: ['Rome', 'Oslo'] })).toBe('On the line you go from Rome at 3, then to Oslo at −4.')
    expect(lineTrouble(cities, { inTurn: ['Rome', 'Oslo'] })).toBeNull()
    expect(lineTrouble(cities, ['Rome', 'Lima'])).toBe('The line has a place for some of the answers, and none for "Lima".')
    expect(lineTrouble(cities, ['red', 'blue'])).toBeNull()
  })

  it('draws a place between two others as a length to each', () => {
    const halfway: NumberLine = { type: 'number-line', low: -5, high: 5, step: 1, marks: [], spot: { at: -1, shown: false, between: { from: -4, to: 2 } } }
    expect(walkOn(halfway, -2)).toEqual({ pieces: [{ from: -4, to: -2 }, { from: -2, to: 2 }], end: -2 })
    expect(landingInWords(halfway, -2)).toBe('−2 is 2 from −4 and 4 from 2.')
    expect(landingInWords(halfway, -1)).toBe('−1 is 3 from both −4 and 2.')
    expect(lineTrouble(halfway, -1, [-2, 3])).toBeNull()
    expect(lineTrouble({ ...halfway, spot: { at: 4, shown: false, between: { from: -4, to: 2 } } }, 4)).toBe('4 does not lie between −4 and 2.')
  })

  it('replies with what the picture shows, and never with the answer', () => {
    expect(lineReply(line, 1)).toBe('From −3, 1 step gets to −2, not to 4.')
    expect(lineReply({ ...line, marks: [] }, 9)).toBe('From −3, 9 steps get to 6, not to 4.')
    expect(lineReply(line, 7.5)).toBe('From −3, 7.5 gets to 4.5, not to 4.')
    const cities: NumberLine = { type: 'number-line', low: -5, high: 5, step: 1, marks: [{ at: -4, name: 'Oslo' }, { at: 3, name: 'Rome' }] }
    expect(lineReply(cities, 'Rome')).toBe('Rome is at 3.')
    expect(lineReply(cities, { inTurn: ['Rome', 'Oslo'], against: [0] })).toBe('The step from Rome, 3, to Oslo, −4, goes the wrong way.')
    expect(lineReply({ ...cities, spot: { at: 2, shown: true } }, 3)).toBeNull()
  })

  it('says beforehand the longest it may reply, so its place is kept', () => {
    const page = (figure: object, input: object) => ({ id: 'p', kind: 'choose-one', before: [{ figure }], input }) as unknown as PageDoc
    expect(pictureReplies(page(line, { choices: [{ id: 'a' }] }), () => 3)).toContain(lineReply(line, 3))
    expect(pictureReplies(page({ ...line, hop: undefined }, {}))).toContain(lineReply({ ...line, hop: undefined }, { inTurn: ['Dawn', 'Noon'], against: [0] }))
    expect(pictureReplies(page({ type: 'number-line', low: 0, high: 12, step: 1, marks: [], sum: 5 }, {}))).toEqual(['12, then 11 back, ends at 1, 4 short of 5.'])
    expect(pictureReplies({ id: 'p', kind: 'text' } as unknown as PageDoc)).toEqual([])
  })

  it('takes a built sum for an answer', () => {
    const asked: NumberLine = { type: 'number-line', low: 0, high: 12, step: 1, marks: [], sum: 9 }
    expect(walkOn(asked, '3 + 4 = 9')).toEqual({ pieces: [{ from: 0, to: 3 }, { from: 3, to: 7 }], end: 7 })
    expect(landingInWords(asked, '3 + 4 = 9')).toBe('3 and 4 come to 7, 2 short of 9.')
    expect(landingInWords(asked, 'x + 4 = 9')).toBe('')
  })

  it('takes a place for an answer', () => {
    const asked: NumberLine = { type: 'number-line', low: -5, high: 5, step: 1, marks: [], numbers: [0, 5], spot: { at: -2, shown: true } }
    expect(lineInWords(asked)).toBe('Number line from −5 to 5. One place on it is marked with a question mark.')
    expect(landingInWords(asked, 2)).toBe('2 is marked on the line, 4 to the right of the question mark.')
    expect(landingInWords(asked, -2)).toBe('−2 is marked on the line, where it was asked for.')
    expect(landingInWords({ ...asked, spot: { at: -2, shown: false } }, 2)).toBe('2 is marked on the line.')
    expect(faults(asked, ['2', '−2'])).toEqual([])
    expect(faults(asked, ['2', '−3'])[0]!.message).toBe('The place asked for is on −2, and the right answer, −3, lands on −3.')
    expect(faults({ ...asked, numbers: [-2, 0] }, ['2', '−2'])[0]!.message).toContain('is written at its place')
  })

  const course = (figure: object, labels = ['1 degree', '4 degrees', '7 degrees']): CourseDoc => {
    const input = { prompt: 'How much warmer did it get?', choices: labels.map((label, i) => ({ id: `c${i}`, label, hint: 'Start at dawn.' })), answer: `c${labels.length - 1}`, why: 'Three to zero, then four.' }
    const checked = checkCourse({ schemaVersion: 1, id: 'c', kind: 'course', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind: 'choose-one', before: [{ figure }], input }] }] }, kinds)
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems))
    return checked.course
  }
  const faults = (...given: Parameters<typeof course>) => craftProblems(course(...given), kinds).filter(problem => problem.code === 'picture-false')

  it('is refused to a maker when it would show something false, and still opens', () => {
    expect(faults(line)).toEqual([])
    expect(faults({ type: 'number-line', low: 0, high: 5 })).toEqual([])
    expect(faults({ ...line, hop: { from: -3, to: 3 } })).toMatchObject([{ at: 'lessons[0].pages[0].before', message: 'The hop ends on 3, and the right answer, 7, lands on 4.' }])
    expect(faults({ ...line, marks: [{ at: 9, name: 'Noon' }] })[0]!.message).toContain('9 is not a place on this line')
    expect(faults(line, ['30 degrees', '7 degrees'])[0]!.message).toBe('An answer lands on 27, off the end of the line.')
    expect(faults(line, ['Less', 'More'])[0]!.message).toContain('not one number')
  })

  it('has answers that are all written alike', () => {
    const unalike = (...labels: string[]) => craftProblems(course(line, labels), kinds).some(problem => problem.code === 'answers-unalike')
    expect(unalike('1', '4 degrees', '7 degrees')).toBe(true)
    expect(unalike('1 degree', '4 degrees', '7 degrees')).toBe(false)
    expect(unalike('1', '4', '7')).toBe(false)
    expect(unalike('None', '4 degrees', '7')).toBe(false)
  })
})

it('checks a line over tiles and over a keypad as an author writes them', () => {
  for (const kind of ['build-from-tiles', 'keypad']) {
    const course = { schemaVersion: 1, levelSize: 5, id: 'c', kind: 'course', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind, before: [{ figure: line }], input: kinds.get(kind)!.example }] }] } as CourseDoc
    expect(() => craftProblems(course, kinds)).not.toThrow()
  }
})
