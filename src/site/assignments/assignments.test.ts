import { describe, expect, it } from 'vitest'
import { asTyped } from '@syntax-platform/course/parts/keypad/entry'
import katex from 'katex'
import { begin, done, goOn } from './drawing/hand'
import { linePath, penPath, thin } from './drawing/ink'
import { holdAt, pulled, turnedPart } from './frame'
import { crossings, endsOf, inside, markAt, moveCorner, nextName, sayAt, snap, type Circle, type Line, type Mark, type Point, type Pt } from './drawing/shapes'
import { mathsLatex, mathsWords, onward, pasteMaths, pressMaths, type Typed } from '../lesson/parts/maths/maths'
import type { Tools } from './tools'
import { changed, redone, startHistory, undone } from './usePaper'
import { assignmentsOf, inOrder, moveBy, newBlock, newPaper, nextNumber, putAfter, whereToOpen, type Question } from './model'

const empty: Typed = { entry: [], cursor: { path: [], at: 0 } }
const type = (text: string, low = false) => [...text].reduce((t, c) => pressMaths(t, c === '/' ? 'fraction' : c === '^' ? 'power' : c, low), empty)
const drawn = (t: Typed) => katex.renderToString(mathsLatex(t.entry, t.cursor), { throwOnError: true, trust: true, strict: false, output: 'html' })

describe('a line of maths', () => {
  it('holds an equation, which the lesson keypad has no need of', () => {
    const t = type('y=3/4 x-2')
    expect(asTyped(t.entry)).toBe('y=3/4x-2')
    expect(mathsLatex(t.entry)).toContain('=')
    expect(drawn(t)).toContain('sx-caret')
  })
  it('turns words into signs, and "sin(35)" typed out into one sine', () => {
    expect(type('sqrt').entry).toEqual([{ box: 'root', rows: [[]] }])
    expect(type('pi').entry).toEqual(['π'])
    expect(type('x<=2').entry).toEqual(['x', '≤', '2'])
    const sine = type('sin(35)+1')
    expect(sine.entry).toEqual([{ box: 'sin', rows: [['3', '5']] }, '+', '1'])
  })
  it('draws small low letters as one run, wherever the cursor is', () => {
    let t = type('m=2')
    t = pressMaths(pressMaths(pressMaths(t, 'home'), 'right'), 'A', true)
    t = pressMaths(t, 'B', true)
    expect(mathsLatex(t.entry)).toContain('_{\\htmlData{place=1}{A}\\htmlData{place=2}{B}}')
    for (const low of [true, false]) {
      for (let at = 0; at <= t.entry.length; at++) {
        const latex = mathsLatex(t.entry, { path: [], at }, low)
        expect(latex.match(/sx-caret/g), latex).toHaveLength(1)
        katex.renderToString(latex, { throwOnError: true, trust: true, strict: false })
      }
    }
    expect(mathsWords(t.entry)).toBe('m sub A sub B equals 2')
  })
  it('goes on from the top of a fraction to its foot, and then out of it', () => {
    let t = pressMaths(type('/'), '1')
    t = pressMaths(onward(t), '2')
    t = pressMaths(onward(t), '+')
    expect(asTyped(t.entry)).toBe(asTyped([{ box: 'fraction', rows: [['1'], ['2']] }, '+']))
    expect(onward(t)).toBe(t)
  })
  it('leaves a fraction for a comma, and for the bracket that closes one outside', () => {
    expect(asTyped(type('M=((1+5)/2,(2+4)/2)').entry)).toBe(asTyped(type('M=((1+5)/2 ,(2+4)/2 )').entry))
    expect(type('(1/2)+3').entry).toEqual(['(', { box: 'fraction', rows: [['1'], ['2']] }, ')', '+', '3'])
    // A bracket that is opened in there is closed in there.
    expect(type('3/(x+1)').entry).toHaveLength(1)
    expect(type('3/(5 - (-3)) ').entry).toEqual(type('3/(5-(-3))').entry)
  })
  it('reads what is pasted, and leaves out what is not maths', () => {
    expect(asTyped(pasteMaths(empty, 'y = 1/2x + 3 @').entry)).toBe('y=1/2x+3')
    expect(asTyped(pasteMaths(type('2'), '(x+1)^2').entry)).toBe('2(x+1)^2')
  })
})

const line = (a: Pt, b: Pt, more: Partial<Line> = {}): Line => ({ id: `${a}-${b}`, t: 'line', colour: 'ink', a, b, whole: false, dashed: false, ...more })
const circle = (c: Pt, through: Pt): Circle => ({ id: `c${c}`, t: 'circle', colour: 'ink', c, through, dashed: false })
const point = (at: Pt, name: string): Point => ({ id: name, t: 'point', colour: 'ink', at, name })

describe('snapping', () => {
  it('goes to the corners of the paper, and to the middle of a square only from close by', () => {
    expect(snap([2.2, 3.1], [], 0.4)).toEqual([2, 3])
    expect(snap([2.3, 3.05], [], 0.4)).toEqual([2, 3])
    expect(snap([2.46, 3.05], [], 0.4)).toEqual([2.5, 3])
  })
  it('meets what is drawn before the paper: an end, then a crossing', () => {
    const marks = [line([0, 0], [3.3, 3.3]), line([0, 3], [3, 0])]
    expect(snap([3.2, 3.2], marks, 0.4)).toEqual([3.3, 3.3])
    expect(snap([1.6, 1.42], marks, 0.4)).toEqual([1.5, 1.5])
  })
  it('finds where lines and circles cross, and only on the parts that are there', () => {
    expect(crossings(line([0, 0], [1, 1]), line([4, 0], [0, 4]))).toEqual([])
    expect(crossings(line([0, 0], [1, 1], { whole: true }), line([4, 0], [0, 4]))).toEqual([[2, 2]])
    expect(crossings(circle([0, 0], [5, 0]), line([3, -9], [3, 9])).map(p => p.map(Math.round))).toEqual([[3, -4], [3, 4]])
    expect(crossings(circle([0, 0], [5, 0]), circle([6, 0], [11, 0])).map(p => p.map(Math.round))).toEqual([[3, 4], [3, -4]])
  })
})

describe('the tools', () => {
  const tools: Tools = { tool: 'line', colour: 'blue', wide: false, whole: false, dashed: false, step: 1, penSeen: false, fingerDraws: true, question: 36 }
  const reach = { near: 0.4 }
  const none = new Set<string>()
  const drag = (tool: Tools['tool'], marks: Mark[], from: Pt, to: Pt, chosen: ReadonlySet<string> = none) => {
    const with_ = { ...tools, tool }
    const start = begin(with_, marks, chosen, null, from, reach)
    return done(goOn(start.doing!, marks, to, reach), marks, with_)
  }
  it('draws a line from corner to corner, and a point with the next letter', () => {
    expect(drag('line', [], [1.1, 1.1], [4.9, 3.1])).toMatchObject([{ t: 'line', a: [1, 1], b: [5, 3], colour: 'blue' }])
    expect(drag('point', [point([1, 1], 'A')], [2, 2], [2.1, 2])).toMatchObject([{ name: 'A' }, { t: 'point', at: [2, 2], name: 'B' }])
    expect(nextName([point([0, 0], 'A'), point([0, 0], 'C')])).toBe('B')
  })
  it('moves a corner with everything that meets there, so a triangle stays one', () => {
    const triangle = [line([0, 0], [4, 0]), line([4, 0], [4, 3]), line([4, 3], [0, 0]), point([4, 0], 'B')]
    const moved = drag('move', triangle, [4, 0], [6, 1]) as [Line, Line, Line, Point]
    expect(moved[0].b).toEqual([6, 1])
    expect(moved[1].a).toEqual([6, 1])
    expect(moved[2]).toEqual(triangle[2])
    expect(moved[3].at).toEqual([6, 1])
    expect(moveCorner([circle([2, 2], [4, 2])], [2, 2], [3, 3])).toMatchObject([{ c: [3, 3], through: [5, 3] }])
  })
  it('rubs out what it passes over, and the axes only when nothing lies on them', () => {
    const marks: Mark[] = [{ id: 'axes', t: 'axes', colour: 'ink', at: [5, 5], step: 1 }, line([5, 5], [9, 5]), line([0, 1], [3, 1])]
    expect(drag('eraser', marks, [7, 5], [7, 5]).map(mark => mark.id)).toEqual(['axes', '0,1-3,1'])
    expect(drag('eraser', [marks[0]!], [7, 5], [7, 5])).toEqual([])
  })
  it('chooses what a frame goes round, and carries it by whole and half squares', () => {
    const marks = [line([1, 1], [2, 2]), line([5, 5], [9, 9])]
    const chosen = new Set(inside(marks, [0, 0], [4, 4]))
    expect([...chosen]).toEqual([marks[0]!.id])
    expect(drag('move', marks, [1.5, 1.5], [3.4, 1.6])[0]).toMatchObject({ a: [3, 1], b: [4, 2] })
  })
  it('says a place as the axes do', () => {
    const axes: Mark = { id: 'x', t: 'axes', colour: 'ink', at: [5, 5], step: 2 }
    expect(sayAt([axes], [3, 4])).toBe('(\u22124, 2)')
    expect(sayAt([], [3, 4])).toBe('')
    expect(markAt([axes, point([5, 5], 'A')], [5.1, 5], 0.3)?.id).toBe('A')
  })
  it('takes a line that goes on to the edges of the paper', () => {
    expect(endsOf(line([1, 1], [2, 2], { whole: true }), 10, 6)).toEqual([[0, 0], [6, 6]])
  })
})

describe('ink', () => {
  const round = Array.from({ length: 200 }, (_, i) => [5 + 3 * Math.cos(i / 20), 5 + 3 * Math.sin(i / 20), 0.5]).flat()
  it('keeps its shape and its ends in far fewer places', () => {
    const less = thin(round)
    expect(less.length).toBeLessThan(round.length / 2)
    expect(less.slice(0, 2)).toEqual([8, 5])
    for (let i = 0; i < less.length; i += 3) expect(Math.hypot(less[i]! - 5, less[i + 1]! - 5)).toBeCloseTo(3, 2)
  })
  it('draws a dot, a stroke and a pressed stroke with no broken numbers', () => {
    for (const pts of [[1, 1, 0.5], [1, 1, 0.5, 2, 2, 0.5], round, [1, 1, 0.5, 1, 1, 0.5, 1, 1, 0.5]]) {
      expect(linePath(pts)).toMatch(/^M/)
      expect(linePath(pts) + penPath(pts, 0.1)).not.toMatch(/NaN|Infinity/)
    }
  })
})

describe('the paper', () => {
  it('takes a word back at once and not letter by letter, and puts it back', () => {
    let history = startHistory(newPaper())
    const write = (text: string, at: number) => { history = changed(history, paper => ({ ...paper, plan: [{ ...paper.plan[0]!, text }] }), 'plan', at) }
    write('F', 1000)
    write('Fi', 1100)
    write('Fin', 5000)
    expect(undone(history).now.plan[0]!.text).toBe('Fi')
    expect(undone(undone(history)).now.plan[0]!.text).toBe('')
    expect(redone(undone(history)).now.plan[0]!.text).toBe('Fin')
    expect(undone(startHistory(history.now)).now).toBe(history.now)
  })
  it('puts a block after another, and moves one no further than the ends', () => {
    const [a, b, c] = [newBlock('maths'), newBlock('words'), newBlock('drawing')]
    expect(putAfter([a, b], a.id, c)).toEqual([a, c, b])
    expect(moveBy([a, b], a.id, -1)).toEqual([a, b])
    expect(moveBy([a, b], a.id, 1)).toEqual([b, a])
  })
})

describe('the frame round one question', () => {
  const size = { wide: 1000, high: 1400 }
  const part = { x: 100, y: 200, w: 600, h: 300, ...size }
  it('is drawn from any corner, stays on the picture, and is not made by a press that only shook', () => {
    expect(pulled(null, 'new', [700, 500], [100, 200], size)).toEqual(part)
    expect(pulled(null, 'new', [900, 1300], [2000, 2000], size)).toEqual({ x: 900, y: 1300, w: 100, h: 100, ...size })
    expect(pulled(part, 'new', [900, 900], [903, 902], size)).toBeNull()
  })
  it('is held by a side, a corner or its middle, and drawn afresh from outside it', () => {
    expect(holdAt(part, 104, 350, 20)).toEqual({ left: true, right: false, top: false, bottom: false })
    expect(holdAt(part, 705, 505, 20)).toEqual({ left: false, right: true, top: false, bottom: true })
    expect(holdAt(part, 400, 350, 20)).toBe('move')
    expect(holdAt(part, 400, 900, 20)).toBe('new')
    expect(holdAt({ ...part, w: 40, h: 40 }, 120, 220, 24)).toBe('move')
  })
  it('moves whole to the edge and no further, and a side never passes the one across from it', () => {
    expect(pulled(part, 'move', [0, 0], [900, -900], size)).toEqual({ ...part, x: 400, y: 0 })
    const narrow = pulled(part, { left: true, right: false, top: false, bottom: false }, [100, 300], [990, 300], size)!
    expect(narrow.x + narrow.w).toBe(700)
    expect(narrow.w).toBeGreaterThan(0)
  })
  it('goes round with the picture, and four turns bring it back', () => {
    expect(turnedPart(part)).toEqual({ x: 900, y: 100, w: 300, h: 600, wide: 1400, high: 1000 })
    expect(turnedPart(turnedPart(turnedPart(turnedPart(part))))).toEqual(part)
  })
})

describe('the questions of an assignment', () => {
  const question = (id: string, more: Partial<Question> = {}, done = false): Question =>
    ({ id, who: '', name: 'Handout 4', words: 'Find the slope.', picture: null, paper: { ...newPaper(), ...(done && { blocks: [{ id: 'w', kind: 'words', text: 'It is 2.' }] }) }, madeAt: 1, changedAt: 1, ...more })
  it('has one from before assignments had several as an assignment by itself', () => {
    const old = [question('a', { name: 'Handout 4, Question 2', changedAt: 5 }), question('b', { name: 'Tent', changedAt: 9 })]
    expect(assignmentsOf(old).map(({ id, name, questions }) => [id, name, questions.length])).toEqual([['b', 'Tent', 1], ['a', 'Handout 4, Question 2', 1]])
  })
  it('puts them in the order of their numbers, and an old one leads those added to it', () => {
    const all = [question('d', { assignment: 'a', number: '10' }), question('c', { assignment: 'a', number: '4b' }), question('b', { assignment: 'a', number: '4a' }), question('a')]
    expect(assignmentsOf(all)[0]!.questions.map(one => one.id)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('says what the next one is called', () => {
    const after = (...numbers: string[]) => nextNumber(numbers.map((number, i) => question(String(i), { number })))
    expect([after(), after('1'), after('2', '9', '10'), after('4a', '4b'), after('Bonus')]).toEqual(['1', '2', '11', '4c', '2'])
  })
  it('opens where the work was left, or at its first', () => {
    const of = (...all: Question[]) => whereToOpen(inOrder(all))?.id
    expect(of(question('b', { number: '2', changedAt: 9 }), question('a', { number: '1' }))).toBe('a')
    expect(of(question('a', { number: '1', changedAt: 3 }, true), question('b', { number: '2', changedAt: 5 }, true), question('c', { number: '3', changedAt: 9 }))).toBe('b')
    expect(of()).toBeUndefined()
  })
})
