import { expect, it } from 'vitest'
import { z } from 'zod'
import { checkCourse, courseFixes, type Problem } from '../src/check.js'
import { describeIssue, shapeFixes } from '../src/problems.js'
import { chooseOneFixes } from '../src/lesson-types.js'
import { chooseManyFixes } from '../src/lesson-types/choose-many.js'
import { choosePointsFixes } from '../src/lesson-types/choose-points.js'
import { fillGapsFixes } from '../src/lesson-types/fill-gaps.js'
import { matchPairsFixes } from '../src/lesson-types/match-pairs.js'
import { logicGatesFixes } from '../src/lesson-types/logic-gates.js'
import { driveRoverFixes } from '../src/lesson-types/drive-rover.js'
import { moveShapeFixes } from '../src/lesson-types/move-shape.js'
import { introductionType } from '../src/lesson-types/core/introduction.js'
import { putInOrderFixes } from '../src/lesson-types/put-in-order.js'
import { plotFixes } from '../src/lesson-types/plot.js'
import { changeAndSeeFixes, changeAndSeeType } from '../src/lesson-types/change-and-see.js'
import { problemFixes, problemType } from '../src/lesson-types/problem.js'
import { solveCluesFixes, solveCluesType } from '../src/lesson-types/solve-clues.js'
import { courseLessonTypes, workedFixes } from '../src/parts/index.js'
import { keypadFixes, setWorker } from '../src/parts/keypad/declaration.js'
import { tilesFixes, setSolver } from '../src/parts/build-from-tiles/declaration.js'
import { codeNoteFixes } from '../src/parts/core/code.js'
import { writeCodeFixes, writeCodeType } from '../src/parts/write-code/declaration.js'
import { runCodeFixes } from '../src/lesson-types/run-code.js'
import { workPage } from '../src/work/index.js'
import { worker } from '../src/work/keypad.js'
import { solver } from '../src/work/solve.js'

const tables = [shapeFixes, courseFixes, chooseOneFixes, chooseManyFixes, choosePointsFixes, moveShapeFixes, logicGatesFixes, driveRoverFixes, matchPairsFixes, fillGapsFixes,
  putInOrderFixes, plotFixes, changeAndSeeFixes, solveCluesFixes, workedFixes, keypadFixes, tilesFixes,
  codeNoteFixes, writeCodeFixes, runCodeFixes, problemFixes]
const codes = tables.flatMap(table => Object.keys(table))
const lessonTypes = courseLessonTypes()

it('gives every rule a unique, stable name', () => {
  expect(new Set(codes).size).toBe(codes.length)
  for (const code of codes) expect(code).toMatch(/^[a-z]+(-[a-z]+)+$/)
})

it('returns a code and a fix for each broken example', () => {
  const seen = new Set<string>()
  function check(code: string, problems: Problem[]) {
    const problem = problems.find(p => p.code === code)
    expect.soft(problem?.fix, code + ' got ' + problems.map(p => p.code)).toBeTruthy()
    if (problem) seen.add(code)
  }
  const page = { id: 'q', kind: 'text', input: { body: 'Read.' } }
  const lesson = { id: 'l', name: 'L', pages: [page] }
  const course = { schemaVersion: 1, kind: 'course', id: 'c', name: 'C' }
  const broken = (lessons: unknown[]) => checkCourse({ ...course, lessons }, lessonTypes).problems
  check('empty-course', broken([]))
  check('duplicate-lesson-id', broken([lesson, lesson]))
  check('empty-lesson', broken([{ ...lesson, pages: [] }]))
  check('duplicate-page-id', broken([{ ...lesson, pages: [page, page] }]))
  const one = (kind: string, input: unknown) => checkCourse({ ...course, lessons: [
    { ...lesson, pages: [{ ...page, kind, input }] },
  ] }, lessonTypes)
  const opens = (at: number, more = {}) => checkCourse({ ...course, lessons: [{ ...lesson, pages: [...Array(at).fill(page), { id: 'i', kind: 'introduction', input: introductionType.example, ...more }].map((one, n) => ({ ...one, id: `p${n}` })) }] }, lessonTypes).warnings
  check('introduction-place', opens(1))
  check('introduction-picture', opens(0))
  check('unknown-kind', one('missing', {}).problems)
  const choices = ['a', 'b', 'c'].map(id => ({ id, label: id }))
  const prompt = 'Pick.'
  const duplicate = [...choices, choices[0]]
  const choice = { prompt, choices, answer: 'a' }
  check('missing-why', one('choose-one', choice).warnings)
  check('choose-one-answer-not-an-option', one('choose-one', { ...choice, answer: 'd' }).problems)
  check('choose-one-duplicate-choice', one('choose-one', { ...choice, choices: duplicate }).problems)
  check('choose-one-graphs', one('choose-one', { ...choice, axes: { x: { min: 0, max: 5 } } }).problems)
  check('choose-many-duplicate-choice', one('choose-many', { prompt, choices: duplicate, answers: ['a'] }).problems)
  check('choose-many-answer-not-an-option', one('choose-many', { prompt, choices, answers: ['d'] }).problems)
  check('choose-many-duplicate-answer', one('choose-many', { prompt, choices, answers: ['a', 'a'] }).problems)
  check('choose-many-all-right', one('choose-many', { prompt, choices, answers: ['a', 'b', 'c'] }).problems)
  const places = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]
  check('choose-points-none-right', one('choose-points', { prompt, points: places }).problems)
  check('choose-points-all-right', one('choose-points', { prompt, points: places.map(place => ({ ...place, right: true })) }).problems)
  check('choose-points-same-place', one('choose-points', { prompt, points: [...places, { x: 0, y: 0, right: true }] }).problems)
  const move = { prompt, x: { min: -4, max: 4 }, y: { min: -4, max: 4 }, shape: [[1, 1], [1, 3], [3, 1]] }
  const gates = { prompt, inputs: [{ name: 'A', is: 1 }, { name: 'B', is: 0 }], gates: [{ name: 'g', is: 'AND', of: ['A', 'B'] }], outputs: [{ from: 'g', is: '?' }] }
  const circuit = (more: object) => one('logic-gates', { ...gates, ...more }).problems
  check('logic-gates-unknown-name', circuit({ outputs: [{ from: 'h', is: '?' }] }))
  check('logic-gates-name-twice', circuit({ inputs: [{ name: 'A', is: 1 }, { name: 'A', is: 0 }] }))
  check('logic-gates-count', circuit({ gates: [{ name: 'g', is: 'NOT', of: ['A', 'B'] }] }))
  check('logic-gates-unused', circuit({ gates: [{ name: 'g', is: 'NOT', of: ['A'] }] }))
  check('logic-gates-too-long', circuit({ gates: [{ name: 'a', is: 'AND', of: ['A', 'B'] }, { name: 'b', is: 'NOT', of: ['a'] }, { name: 'c', is: 'NOT', of: ['b'] }, { name: 'g', is: 'NOT', of: ['c'] }] }))
  check('logic-gates-nothing-missing', circuit({ outputs: [{ from: 'g', is: 0 }] }))
  check('logic-gates-mixed', circuit({ inputs: [{ name: 'A', is: '?' }, { name: 'B', is: 0 }] }))
  check('logic-gates-impossible', circuit({ inputs: [{ name: 'A', is: '?' }, { name: 'B', is: 0 }], outputs: [{ from: 'g', is: 1 }] }))
  check('logic-gates-any-answer', circuit({ inputs: [{ name: 'A', is: '?' }, { name: 'B', is: 0 }], outputs: [{ from: 'g', is: 0 }] }))
  const drive = (more: object) => one('drive-rover', { prompt, roads: [[[0, 0], [2, 0], [2, 2]]], start: { at: [0, 0], faces: 'east' }, goals: [[2, 0]], code: 'forward()\n___', answers: ['forward()'], ...more }).problems
  check('rover-road-bent', drive({ roads: [[[0, 0], [2, 1]]] }))
  check('rover-off-road', drive({ goals: [[0, 2]] }))
  check('rover-closed-nowhere', drive({ closed: [[[0, 1], [0, 2]]] }))
  check('rover-no-way', drive({ closed: [[[0, 0], [1, 0]]] }))
  check('rover-program-unread', drive({ code: 'go()\n___' }))
  check('rover-holes-differ', drive({ answers: ['forward()', 'left()'] }))
  check('rover-hole-misplaced', drive({ code: 'forward(___)' }))
  check('rover-program-misses', drive({ answers: ['left()'] }))
  check('rover-any-answer', drive({ goals: [[1, 0]] }))
  check('move-shape-off-graph', one('move-shape', { ...move, moves: [{ slide: [3, 0] }] }).problems)
  check('move-shape-stays', one('move-shape', { ...move, moves: [{ turn: 180 }, { turn: 180 }] }).problems)
  check('move-shape-nothing-to-fill', one('move-shape', { ...move, moves: [{ turn: 180, given: true }] }).problems)
  check('put-in-order-duplicate-item', one('put-in-order', { prompt, items: duplicate }).problems)
  for (const field of ['id', 'left', 'right']) {
    const pairs = choices.map(({ id }) => ({ id, left: id, right: id }))
    Object.assign(pairs[1]!, { [field]: 'a' })
    check('match-pairs-duplicate-' + field, one('match-pairs', { prompt, pairs }).problems)
  }
  const gaps = { prompt, text: 'I ___ a ___.', answers: ['have', 'cat'], extra: ['has'] }
  for (const [code, patch] of [
    ['count', { text: 'I ___ a cat.' }], ['too-long', { text: gaps.text + '\n'.repeat(12) }], ['extra-is-answer', { extra: ['cat'] }],
    ['mistake-tile', { mistakes: [{ put: 'dog', say: 'No.' }] }], ['mistake-is-right', { mistakes: [{ put: 'cat', gap: 2, say: 'No.' }] }],
    ['also', { also: [['cat', 'cat']] }],
    ['lists', { instead: [['dog']] }],
  ] as const) check('fill-gaps-' + code, one('fill-gaps', { ...gaps, ...patch }).problems)
  const axis = { min: -3, max: 3 }
  const slider = { ...axis, name: 'm', label: 'M', step: 1, start: 0 }
  const curve = { name: 'f', formula: 'x' }
  const plot = (code: string, patch: object) => check('plot-' + code, one('plot', {
    prompt, x: axis, y: axis, curves: [curve], sliders: [slider], ...patch,
  }).problems)
  plot('reserved-name', { sliders: [{ ...slider, name: 'x' }] })
  plot('duplicate-name', { sliders: [slider, slider] })
  plot('slider-bounds', { sliders: [{ ...slider, max: -3 }] })
  plot('slider-start', { sliders: [{ ...slider, start: 4 }] })
  plot('slider-step', { sliders: [{ ...slider, step: 0.001 }] })
  plot('point-x', { points: [{ name: 'A', x: 4, y: 0 }] })
  plot('point-y', { points: [{ name: 'A', x: 0, y: 4 }] })
  plot('empty', { curves: [] })
  plot('to', { curves: [{ ...curve, to: 9 }] })
  plot('draw', { curves: [], draw: ['not a line'] })
  const goal = (equals: number) => ({ say: 'Move.', all: [{ value: 'm', equals }] })
  plot('on', { points: [{ name: 'A', x: 0, y: 0, on: 'g' }] })
  plot('place', { points: [{ name: 'A', x: 0, y: 0 }], shapes: [{ shape: 'segment', of: ['A', 'B'] }] })
  plot('corners', { points: [{ name: 'A', x: 0, y: 0 }], shapes: [{ shape: 'polygon', of: ['A', [1, 1]] }] })
  plot('equation-colour', { equation: 'y = {1:pink}x' })
  plot('fixed-goal', { sliders: [], goal: goal(1) })
  plot('goal-met', { goal: goal(0) })
  plot('unreachable-goal', { goal: goal(10) })
  plot('duplicate-curve', { curves: [curve, curve] })
  plot('curve-name', { curves: [{ ...curve, name: 'm' }] })
  for (const [code, formula] of Object.entries({
    formula: 'x+', 'unknown-name': 'q', 'missing-product': 'm(x)', 'unknown-function': 'unknown(x)',
  })) plot(code, { curves: [{ ...curve, formula }] })

  const [meal, tip, delivery] = changeAndSeeType.example.controls
  const [bill] = changeAndSeeType.example.results
  for (const [code, patch] of [
    ['control', { controls: [{ ...meal, max: undefined }, tip, delivery] }],
    ['start', { controls: [{ ...meal, start: 35 }, tip, delivery] }],
    ['stops', { controls: [{ ...meal, step: 0.01 }, tip, delivery] }],
    ['settings', { controls: [{ ...meal, step: 0.2 }, { ...tip, max: 50, step: 0.5 }, delivery] }],
    ['name', { controls: [meal, meal, tip, delivery] }],
    ['formula', { results: [{ ...bill, formula: 'meal + cost' }] }],
    ['unused', { controls: [meal, tip, delivery, { name: 'spare' }] }],
    ['no-value', { results: [{ ...bill, formula: 'meal / tip + delivery' }] }],
    ['unit', { results: [{ ...bill, unit: '1 = yes' }] }],
    ['goal', { goal: 'bill', description: 'Work out a new case alone.' }],
    ['label', { controls: [meal, tip, { ...delivery, label: 'Tip' }] }],
    ['goal-met', { controls: [{ ...meal, start: 30 }, { ...tip, start: 0 }, { ...delivery, start: false }], goal: 'bill < 60' }],
    ['goal-most', { prompt: 'Make the biggest bill.', goal: 'bill > 60' }],
    ['goal-end', { goal: 'most(bill)', description: 'Work out a new case alone.' }],
    ['goal-unreachable', { goal: 'bill = 1', description: 'Work out a new case alone.' }],
    ['play', { play: 'meal' }],
  ] as const) check('change-and-see-' + code, one('change-and-see', { ...changeAndSeeType.example, ...patch }).problems)
  const metals = solveCluesType.example
  for (const [code, patch] of [
    ['count', { places: metals.places.slice(1) }],
    ['same', { things: ['Iron', 'iron', 'Zinc', 'Copper'] }],
    ['unread', { clues: ['Iron rusts', ...metals.clues] }],
    ['false', { clues: ['Iron is 1st', ...metals.clues] }],
    ['open', { clues: metals.clues.slice(1) }],
    ['told', { clues: ['Iron is 3rd', 'Zinc is 2nd', 'Copper is 4th'] }],
  ] as const) check('solve-clues-' + code, one('solve-clues', { ...metals, ...patch }).problems)

  const reads = (more: object) => { const made = workPage('run-code', { prompt: 'What does it print?', language: 'python', code: 'print(3 + 4)', ...more }); return made.ok ? [] : made.problems }
  const hole = { code: 'print(___)', holes: [{ answer: '7', others: [{ put: '8', say: 'It prints 8.' }] }] }
  check('program-does-not-run', reads({ code: 'print(total)' }))
  check('program-prints-more', reads({ code: 'print(3)\nprint(4)' }))
  check('program-asks', reads({ code: 'print(input())' }))
  check('mistake-is-right', reads({ mistakes: [{ entry: '7', say: 'No.' }] }))
  check('mistake-does-the-same', reads({ ...hole, holes: [{ answer: '7', others: [{ put: '7.0 // 1 * 1 and 7', say: 'It prints 7.' }] }] }))
  check('mistakes-with-holes', reads({ ...hole, mistakes: [{ entry: '8', say: 'No.' }] }))
  check('reply-prints-wrong', reads({ code: 'x = ___\nif x > 5:\n    print("Big")\nelse:\n    print("Small")', holes: [{ answer: '9', others: [{ put: '2', say: '2 is not more than 5, so it prints Big.' }] }] }))
  check('program-not-run', one('run-code', { prompt: 'What does it print?', language: 'python', code: 'print(3 + 4)' }).problems)

  const median = problemType.example
  check('problem-plan', one('problem', { ...median, plan: [{ do: 'Find it', slope: 'CM' }] }).problems)
  check('problem-asks', one('problem', { ...median, points: { A: [1, 1], B: [1, 5] }, plan: [{ do: 'Find it', slope: 'AB' }] }).problems)
  check('problem-wrong', one('problem', { ...median, plan: [{ do: 'Find it', slope: 'AB', wrong: [{ answer: '1 and 2', say: 'No.' }] }] }).problems)
  check('problem-graph', one('problem', { ...median, points: { A: [1, 5], B: [-3, 1], C: [3, -1], D: [1, 1], E: [2, 2], F: [3, 3], G: [4, 4] } }).problems)

  const code = 'let a = 1\nlet b = a'
  const note = (name: string, patch: object) => check('code-note-' + name, one('read-code', { language: 'javascript', code, notes: [{ say: 'Here.', ...patch }] }).problems)
  note('not-found', { on: 'let c' })
  note('repeats', { on: 'let' })
  note('line', { on: 3 })
  note('try', { on: 1, try: { put: 'x', see: 'It changes.' } })
  const { worked: _, ...written } = writeCodeType.example
  const wrote = (name: string, patch: object) => {
    const result = workPage('write-code', { ...written, ...patch })
    check('code-' + name, result.ok ? [] : result.problems)
  }
  wrote('test-empty', { tests: [{ run: 'double(1)' }] })
  wrote('test-no-run', { tests: [{ gives: 1 }] })
  wrote('solution-fails', { solution: 'function double(n) {}' })
  wrote('already-right', { code: written.solution, notes: undefined })
  check('code-when-not-above', one('write-code', { ...written, tests: [{ when: { age: 30 }, prints: '8' }], worked: { ran: 'old' } }).problems)
  check('page-test', one('write-code', { ...written, language: 'html', worked: { ran: 'old' } }).problems)
  check('code-not-run', one('write-code', { ...written, worked: { ran: 'old' } }).problems)

  const keypad = { prompt, sameAs: '2' }
  check('answer-not-worked', one('keypad', { ...keypad, worked: {} }).problems)
  function work(code: string, patch: object) {
    const kind = code.startsWith('tiles-') ? 'build-from-tiles' : 'keypad'
    const base = kind === 'keypad' ? keypad : { prompt, line: '? + ? = 3', tiles: ['1', '2', '3'] }
    const result = workPage(kind, { ...base, ...patch })
    check(code, result.ok ? [] : result.problems)
  }
  const mistake = (entry: string, say = 'Try again.') => ({ entry, say })
  work('keypad-markup', { prompt: '$' })
  work('keypad-mistake-markup', { mistakes: [mistake('3', '$')] })
  work('keypad-syntax', { sameAs: '2+' })
  work('keypad-reserved-letter', { sameAs: 'e' })
  work('keypad-letters', { sameAs: 'a+b+c+d' })
  work('keypad-numbers-pad', { sameAs: 'x', pad: 'numbers' })
  work('keypad-expanded-pad', { form: 'expanded', pad: 'numbers' })
  work('keypad-rounded', { sameAs: '12\\sin(35)', form: 'number' })
  work('keypad-form', { sameAs: 'x', form: 'number' })
  work('keypad-mistake-syntax', { mistakes: [mistake('3+')] })
  work('keypad-mistake-letter', { mistakes: [mistake('z')] })
  work('keypad-mistake-key', { mistakes: [mistake('2^2')] })
  work('keypad-duplicate-mistake', { mistakes: [mistake('3'), mistake('3')] })
  work('keypad-correct-mistake', { mistakes: [mistake('2')] })
  work('keypad-mistake-proof', { sameAs: 'x', mistakes: [mistake('x^99-x^99+x')] })
  // Simulate a missing or disagreeing maths engine without relying on a particular library bug.
  try {
    setWorker(null)
    work('keypad-worker', {})
    setWorker({ ...worker, valueAt: () => undefined })
    work('keypad-maths', {})
    setWorker({ ...worker, valueAt: () => 3 })
    work('keypad-ambiguous', {})
    for (const [code, text] of Object.entries({ display: '2+', proof: 'y', 'answer-form': '2(x+1)' })) {
      setWorker({ ...worker, expand: () => text })
      work('keypad-' + code, { sameAs: '2(x+1)', form: 'expanded' })
    }
  } finally {
    setWorker(worker)
  }
  const placement = (tiles: string[], say = 'Try again.') => ({ tiles, say })
  const wrong = placement(['1', '3'])
  work('tiles-no-space', { line: '1=1' })
  work('tiles-spaces', { line: '?+?+?+?+?+?+?=3', copies: 'any' })
  work('tiles-power', { line: '2^?=4' })
  work('tiles-braces', { line: '2^{?}=4' })
  work('tiles-brackets', { line: '\\left(?\\right)=2' })
  work('tiles-missing-equals', { line: '?' })
  work('tiles-extra-equals', { line: '?=1=2' })
  work('tiles-two-targets', { equalTo: '3' })
  work('tiles-target', { line: '?', equalTo: '=' })
  work('tiles-tile', { tiles: ['?', '1'] })
  work('tiles-too-few', { line: '?+?+?+?=4' })
  work('tiles-duplicate-tile', { tiles: ['1', '1'], copies: 'any' })
  work('tiles-markup', { prompt: '$' })
  work('tiles-mistake-markup', { mistakes: [placement(['1', '3'], '$')] })
  work('tiles-syntax', { line: '?)=1' })
  work('tiles-no-answer', { line: '?=5' })
  work('tiles-all-right', { line: '?=1', tiles: ['1', '1'] })
  work('tiles-mistake-length', { mistakes: [placement(['1'])] })
  work('tiles-mistake-tile', { mistakes: [placement(['1', '4'])] })
  work('tiles-mistake-copies', { mistakes: [placement(['1', '1'])] })
  work('tiles-duplicate-mistake', { mistakes: [wrong, wrong] })
  work('tiles-mistake-syntax', { tiles: ['1', '2', '+'], mistakes: [placement(['1', '+'])] })
  work('tiles-correct-mistake', { mistakes: [placement(['1', '2'])] })
  try {
    setSolver(null)
    work('tiles-worker', {})
    setSolver({ ...solver, solve: () => ({ ok: false, why: 'too-many-placings', count: 100000 }) })
    work('tiles-size', {})
    setSolver({ ...solver, solve: () => ({ ok: true, worked: { table: { '0,1': { is: 'undecided', why: 'No proof.' } }, right: [] } }) })
    work('tiles-undecided', {})
  } finally {
    setSolver(solver)
  }

  const unfit = (id: string, help: object) => ({
    id, kind: 'choose-one', input: { prompt: 'Which is more?', choices: [{ id: 'a', label: 'seven' }, { id: 'b', label: 'six' }], answer: 'a', why: 'It is.' },
    help,
  })
  const extras = checkCourse({ schemaVersion: 1, kind: 'course', id: 'a', name: 'A', lessons: [{ id: 'a', name: 'A', pages: [
    unfit('a', { step: 'Count them.', point: 'line 2' }), unfit('c', { step: 'Is it not seven?' }), unfit('b', { step: 'Which one is it?', pick: [{ on: 'line 1' }, { on: 'line 2', say: 'No.' }] }),
  ] }] }, lessonTypes).warnings
  for (const { code } of extras) check(code, extras)

  const shapes: [z.ZodType, unknown][] = [
    [z.string(), 1], [z.literal(true), false], [z.strictObject({}), { a: 1 }],
    [z.string().min(2), 'a'], [z.number().max(1), 2], [z.string().regex(/^a/), 'b'],
    [z.union([z.string(), z.number()]), null], [z.record(z.number(), z.string()), { a: 'a' }],
    [z.map(z.object({}), z.string()), new Map([[{}, 1]])], [z.number().multipleOf(2), 3],
    [z.string().refine(() => false, 'Use another name.'), 'a'],
  ]
  for (const [schema, raw] of shapes) {
    const result = schema.safeParse(raw)
    if (result.success) throw Error('Expected a shape error')
    const issue = result.error.issues[0]!
    const problem = describeIssue(issue, 'field', issue.message)
    check(problem.code, [problem])
  }
  expect([...seen].sort()).toEqual([...codes].sort())
})
