// Every kind of question in every state, beside the graph, so each can be judged against it. The
// first frame of each row is the real thing with the lesson's own rules; the others are held still.
import { useEffect, useRef, useState } from 'react'
import { LessonEngine, newCourse, programMark, startValues, type PageDoc, type PlotInput } from '@syntax-platform/course'
import { workedSolution, type SolutionInput } from '@syntax-platform/course/parts'
import { EXAMPLE_LESSONS } from '@syntax-platform/course/plan'
import { canDrawPage, pageContext, renderPage } from '../course/pages'
import { EMPTY_ANSWER, type PageAnswer } from '../course/pageTypes'
import { siteLessonTypes } from '../course/lessonTypes'
import type { PageContext, PageTurn, PageWork } from '../course/pageTypes'
import { saveCourse } from '../courses/saved'
import { noteFor } from '../lesson/screen/Note'
import { TurnFoot } from '../lesson/parts/passage/TurnFoot'
import { buildFromTiles, tileId, type BuildFromTilesInput } from '../lesson/parts/build-from-tiles'
import { keypadEntry, type KeypadInput } from '../lesson/parts/keypad'
import { rulesOf } from '@syntax-platform/course/languages'
import { workspaceSignature, type WorkspaceInput } from '@syntax-platform/course/parts/workspace/declaration'
import { markOfFiles, solvedFiles } from '@syntax-platform/course/parts/workspace/run'
import type { WriteCodeInput } from '@syntax-platform/course/parts/write-code/declaration'
import { Key } from '../ui/key'
import './devParts.css'

type State = 'chosen' | 'right' | 'wrong'
/** A page with nothing to answer has no states to hold still. */
interface Type { id: string; name: string; page: PageDoc; answers?: Record<State, PageAnswer>; after?: PageDoc[] }

const example = (kind: string) => structuredClone(siteLessonTypes.get(kind)!.example)
const page = (kind: string): PageDoc => ({ id: `parts-${kind}`, kind, input: example(kind) })
const held = (value: unknown): PageAnswer => ({ value, evaluation: 'unsubmitted' })
const right = (value: unknown): PageAnswer => ({ value, evaluation: 'correct' })
const wrong = (value: unknown): PageAnswer => ({ value, evaluation: 'incorrect-retry' })

/** Points that are held on a graph: values of a rule, where two lines meet, and a line that hangs on two points. */
const POINTS: { id: string; name: string; input: PlotInput; good: Record<string, number>; bad: Record<string, number> }[] = [
  { id: 'point', name: 'Points of a Rule', good: { 'A.y': 1, 'B.y': 3, 'C.y': 7 }, bad: { 'A.y': 1, 'B.y': 2, 'C.y': 5 }, input: {
    prompt: 'Place the three points on $y = 2x - 1$.', x: { min: -1, max: 5 }, y: { min: -3, max: 8 }, curves: [{ name: 'f', formula: '2x - 1', after: true }],
    sliders: [], points: [{ name: 'A', x: 1, y: 0, drag: 'y', step: 1 }, { name: 'B', x: 2, y: 0, drag: 'y', step: 1 }, { name: 'C', x: 4, y: 0, drag: 'y', step: 1 }],
    goal: { say: 'The heights are 1, 3 and 7.', all: [{ value: 'A.y', equals: 1 }, { value: 'B.y', equals: 3 }, { value: 'C.y', equals: 7 }] }, hint: 'Put the number across into the rule.', why: 'Double it, then take 1 away.' } },
  { id: 'meet', name: 'Where Two Lines Meet', good: { 'P.x': 1, 'P.y': 2 }, bad: { 'P.x': 2, 'P.y': 1 }, input: {
    prompt: 'Put the point where both lines meet.', x: { min: -4, max: 4 }, y: { min: -4, max: 4 }, curves: [{ name: 'f', formula: 'x + 1' }, { name: 'g', formula: '3 - x' }],
    sliders: [], points: [{ name: 'P', x: -2, y: -2, drag: 'both', step: 1 }],
    goal: { say: 'They meet at (1, 2).', all: [{ value: 'P.x', equals: 1 }, { value: 'P.y', equals: 2 }] }, hint: 'The point must be on both lines.', why: 'Both lines go through 1 across, 2 up.' } },
  { id: 'line', name: 'A Line on Two Points', good: { 'A.y': 1, 'B.y': 5 }, bad: { 'A.y': 1, 'B.y': 4 }, input: {
    prompt: 'Make the line start at 1 and climb 2 each step.', x: { min: -2, max: 5 }, y: { min: -2, max: 8 }, curves: [{ name: 'f', formula: 'A.y + (B.y - A.y) / 2 * x' }],
    sliders: [], points: [{ name: 'A', x: 0, y: 3, drag: 'y', step: 1 }, { name: 'B', x: 2, y: 3, drag: 'y', step: 1 }],
    goal: { say: 'It starts at 1, and two steps on it is at 5.', all: [{ value: 'A.y', equals: 1 }, { value: 'B.y', equals: 5 }] }, hint: 'Two steps climb 4.', why: 'Up 2 for every 1 across.' } },
]

/** Lines drawn from their equations: the first of two, and where they meet. */
const DRAWN = { prompt: 'Graph both lines. Where do they meet?', x: { min: -3, max: 7 }, y: { min: -4, max: 6 }, draw: ['2x + 3y = 12', 'y = x - 1'], curves: [], sliders: [], points: [], hint: 'Pick a number for x and work out y.', why: 'Both equations are true at (3, 2).' } satisfies PlotInput
const DRAWN_START = { 'A.x': 1, 'A.y': -2, 'B.x': 4, 'B.y': -2, 'P.x': 2, 'P.y': -2, part: 0, meet: 0 }

function tiles(input: BuildFromTilesInput, key: string) {
  const spaces = buildFromTiles.begin(input).spaces.map((_, i) => {
    const at = key.split('.')[i]
    return at === undefined ? null : tileId(Number(at))
  })
  return { spaces, tried: [] }
}
function typed(input: KeypadInput, entry: string[]) {
  return { ...keypadEntry.begin(input), entry, cursor: { path: [], at: entry.length } }
}

const CIRCUIT = {
  prompt: 'Light only the kitchen.',
  controls: [{ name: 'main' }, { name: 'left' }, { name: 'right' }],
  results: [{ name: 'kitchen', formula: 'main and left' }, { name: 'hall', formula: 'main and right' }],
  circuit: true, goal: 'kitchen and not hall', why: 'Current needs one unbroken way round, from the battery through the lamp and back.',
}

const CHANCE = {
  prompt: 'Put in 2 red balls or more, and make red exactly 25% likely.', controls: [{ name: 'red', min: 1, max: 5 }, { name: 'blue', min: 1, max: 9 }],
  results: [{ name: 'win', label: 'Chance of red', formula: '100 * red / (red + blue)', unit: '%' }], play: 'win', goal: 'win = 25 and red >= 2',
  why: 'The share of red sets the chance. The chance holds still, and the count still changes from one go to the next.',
}

const LENS: PageDoc = { id: 'lens', kind: 'solution', input: {
  prompt: 'A candle is 4 cm tall. It stands 30 cm in front of a lens with a focal length of 10 cm. Let $d$ be the distance of the image in cm. Let $h$ be its height in cm. Where is the image, and how tall is it?', find: ['d', 'h'],
  solution: ['1/d = 1/10 - 1/30', '1/d = 2/30', 'd = 15', 'h = -4(15)/30 = -2'],
  mistakes: [{ line: '1/d = 1/10 + 1/30', say: 'Take $\\frac{1}{30}$ from both sides. It is taken away on the left too, not added.' }, { line: 'h = 4(15)/30 = 2', say: 'Is the image the right way up? The sign of $h$ says so.' }],
  why: 'The image is 15 cm behind the lens and 2 cm tall. The minus says it is upside down.',
} }
const LENS_LINES = workedSolution(LENS.input as SolutionInput).lines

/** Answers are worked out where courses are made, which a browser cannot do. */
const reads = (id: string, code: string, prints: string, input: object): PageDoc => ({ id, kind: 'run-code', input: { ...input, language: 'python', code, worked: { prints, ran: programMark(code) } } })

const POLE = { prompt: 'A 12 m wire runs from the top of a pole to the ground.\nHow tall is the pole?', before: 'h =', after: '\\text{m}', sameAs: '12 \\sin(35^\\circ)', form: 'rounded', to: 1, mistakes: [], whyRight: 'The pole is opposite the angle, so $\\sin(35^\\circ) = \\frac{h}{12}$.',
  worked: { target: ['1', '2', { box: 'sin', rows: [['3', '5']] }], shown: ['1', '2', { box: 'sin', rows: [['3', '5']] }], letters: [], pad: 'calculator', extra: ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'] } }
const POLE_DRAWN: Extract<NonNullable<PageDoc['before']>[number], { figure: unknown }>['figure'] = { type: 'drawing', says: 'A right triangle: the ground, the pole h, and a wire of 12 metres that makes 35 degrees with the ground.', values: {}, draw: [
  { type: 'line', from: [0, 0], to: ['12 * cos(35)', 0] },
  { type: 'line', from: ['12 * cos(35)', 0], to: ['12 * cos(35)', '12 * sin(35)'], name: 'h', color: 'blue' },
  { type: 'line', from: [0, 0], to: ['12 * cos(35)', '12 * sin(35)'], name: '12 m' },
  { type: 'angle', at: [0, 0], from: 0, to: 35 }, { type: 'angle', at: ['12 * cos(35)', 0], from: 90, to: 180 },
] }
const digits = (text: string) => [...text]
/** Typed answers that the picture draws as they are typed: a side of a triangle, and a line on a graph. */
const SIDE = { prompt: 'How long is side $c$?', before: 'c =', sameAs: '\\sqrt{8^2 + 6^2}', form: 'number', mistakes: [{ entry: '14', say: '8 + 6 is the way along the two short sides. Straight across is shorter.' }, { entry: '100', say: '100 is $c^2$. What number times itself is 100?' }], whyRight: '$8^2 + 6^2 = 100$, and $10^2 = 100$ too.',
  worked: { target: [{ box: 'root', rows: [['8', { box: 'power', rows: [['2']] }, '+', '6', { box: 'power', rows: [['2']] }]] }], shown: digits('10'), letters: [], pad: 'numbers' } } as unknown as KeypadInput
const SIDE_DRAWN = { x: { min: -0.9, max: 11.9 }, y: { min: -0.9, max: 8.9 }, axes: false as const, shapes: [
  { shape: 'polygon' as const, of: [[0, 0], [8, 0], [8, 6]] as [number, number][], color: 'gray' as const }, { shape: 'angle' as const, of: [[0, 0], [8, 0], [8, 6]] as [number, number][], color: 'gray' as const },
  { shape: 'segment' as const, of: [[0, 0], [8, 0]] as [number, number][], color: 'gray' as const, label: '8' }, { shape: 'segment' as const, of: [[8, 0], [8, 6]] as [number, number][], color: 'gray' as const, label: '6' },
  { shape: 'segment' as const, of: [[0, 0], [8, 6]] as [number, number][], color: 'gray' as const, dashed: true, label: 'c' },
  { shape: 'segment' as const, of: [[0, 0], ['0.8 * answer', '0.6 * answer']] as [number | string, number | string][], color: 'blue' as const, measure: true },
] }
const LINE = { prompt: 'Which line goes through both points?', before: 'y =', sameAs: '2x + 1', mistakes: [{ entry: 'x + 1', say: 'It starts at 1, as it should. From one point to the other it must climb 4 in 2 steps.' }, { entry: '4x + 1', say: 'It climbs 4 in 2 steps, so how much in one?' }], whyRight: 'It starts at 1 and climbs 2 for every step.',
  worked: { target: digits('2x+1'), shown: digits('2x+1'), letters: ['x'], pad: 'expressions' } } as unknown as KeypadInput
const LINE_DRAWN = { x: { min: -3, max: 5 }, y: { min: -3, max: 7 }, curves: [{ name: 'f', formula: 'answer', color: 'blue' as const }], points: [{ name: 'A', x: 0, y: 1, drag: 'none' as const }, { name: 'B', x: 2, y: 5, drag: 'none' as const }] }
const RUG = { prompt: 'A round rug has a radius of 4 m.\nHow many square metres of floor does it cover?', sameAs: '\\pi \\times 4^2', form: 'rounded', to: 1, mistakes: [],
  worked: { target: ['π', '×', '4', { box: 'power', rows: [['2']] }], shown: ['π', '×', '4', { box: 'power', rows: [['2']] }], letters: [], pad: 'calculator', extra: ['pi'] } }

const LOOP_SAID: PageDoc = {
  id: 'run-said', kind: 'text',
  before: [{ figure: { type: 'program', language: 'python', code: 'height = 0\nfor turn in range(10):\n    height = height + 5\n    print(height)' } }],
  input: { parts: [
    { say: 'A **`for` loop** runs the lines inside it again and again.', on: 'for turn in range(10):\n    height = height + 5\n    print(height)' },
    { say: 'Here, lines 3 and 4 run 10 times.', on: 'height = height + 5\n    print(height)' },
    { say: 'The loop also makes a **loop variable**, `turn`. It starts at 0 and stops at 9.', on: 'for turn in range(10):' },
  ] },
}

const MEDIAN: SolutionInput = {
  prompt: 'A triangle has corners $A(-4, 1)$, $B(2, 5)$ and $C(4, -2)$. What is the equation of the median from $C$?', graph: ['ABC'], find: ['y'],
  solution: ['M = ((-4 + 2)/2, (1 + 5)/2) = (-1, 3)', 'm = (-2 - 3)/(4 - (-1)) = -1', '-2 = -1(4) + b', 'b = 2', 'y = -x + 2'],
  why: 'The median goes from $C$ to $M(-1, 3)$, the middle of $AB$.',
}

/** Every type of question there is, with the pages States opens (core/dev/devStates.ts). */
export function types(): Type[] {
  const written = (id: string, name: string, input: SolutionInput, last: string): Type => {
    const linesOf = (lines: string[]) => ({ lines: workedSolution({ ...input, solution: lines }).lines })
    return { id, name, page: { id: `parts-${id}`, kind: 'solution', input }, answers: { chosen: held(linesOf(input.solution.slice(0, 1))), right: right(linesOf(input.solution)), wrong: wrong(linesOf([...input.solution.slice(0, -1), last])) } }
  }
  const plot = page('plot')
  const start = startValues(plot.input as PlotInput)
  const tile = page('build-from-tiles')
  const tileInput = tile.input as BuildFromTilesInput & { worked: { right: string[]; table: Record<string, { is: string }> } }
  const miss = Object.keys(tileInput.worked.table).find(key => tileInput.worked.table[key]!.is === 'wrong')!
  const pad = page('keypad')
  const padInput = pad.input as KeypadInput
  const work = page('workspace')
  const workInput = work.input as WorkspaceInput
  const solved = solvedFiles(workInput)
  const write = page('write-code')
  const { solution } = write.input as WriteCodeInput
  const slip = solution.replace('n * 2', 'n + 2')
  return [
    { id: 'graph', name: 'Graph', page: plot, answers: { chosen: held({ ...start, m: 0.5 }), right: right({ ...start, m: 1, b: 1 }), wrong: wrong({ ...start, m: 0.5 }) } },
    { id: 'pick', name: 'Choose Points', page: page('choose-points'), answers: { chosen: held(['-3,2', '2,3']), right: right(['-3,2', '-1,-3', '-2,-1']), wrong: wrong(['-3,2', '2,3']) } },
    { id: 'pick-one', name: 'Choose One Point', page: { id: 'pick-one', kind: 'choose-points', input: {
      prompt: 'Choose the month that earned the most for what it spent.', x: { min: 0, max: 30, label: 'Spent (£)' }, y: { min: 0, max: 30, label: 'Earned (£)' }, curves: [],
      points: [{ x: 7, y: 16, label: 'Feb', right: true }, { x: 13, y: 9, label: 'Jan', hint: 'January earned less than it spent.' }, { x: 18, y: 22, label: 'April' }, { x: 26, y: 16, label: 'March' }, { x: 23, y: 27, label: 'May', hint: 'May earned the most. It also spent £23.' }],
      why: 'February earned £9 more than it spent. No other month is that far up for so little across.' } }, answers: { chosen: held(['23,27']), right: right(['7,16']), wrong: wrong(['23,27']) } },
    { id: 'draw-lines', name: 'Draw Two Lines', page: { id: 'draw-lines', kind: 'plot', input: DRAWN }, answers: { chosen: held({ ...DRAWN_START, 'A.x': 0, 'A.y': 4 }), right: right({ ...DRAWN_START, 'P.x': 3, 'P.y': 2, part: 2 }), wrong: wrong({ ...DRAWN_START, 'A.x': 0, 'A.y': 4, 'B.x': 3, 'B.y': 1 }) } },
    ...POINTS.map(({ id, name, input, good, bad }) => ({ id, name, page: { id, kind: 'plot', input }, answers: { chosen: held({ ...startValues(input), ...bad }), right: right({ ...startValues(input), ...good }), wrong: wrong({ ...startValues(input), ...bad }) } })),
    { id: 'rover', name: 'Drive the Rover', page: page('drive-rover'), answers: { chosen: held(['forward()', 'left()', null]), right: right(['forward()', 'left()', 'forward()']), wrong: wrong(['forward()', 'right()', 'forward()']) } },
    { id: 'rover-loop', name: 'Rover, a Loop', page: { id: 'rover-loop', kind: 'drive-rover', input: {
      prompt: 'The road is long, and the program is short.\nBring the rover to the ring.', roads: [[[0, 0], [4, 0], [4, 3], [0, 3], [0, 0]], [[2, 0], [2, 3]]], start: { at: [0, 0], faces: 'east' }, goals: [[4, 2]],
      code: 'while ___:\n    forward()\n___\nwhile not at_goal():\n    forward()', answers: ['road_ahead()', 'left()'], why: '`road_ahead()` is asked again at every corner, so the loop drives as far as the road goes.',
    } }, answers: { chosen: held(['road_ahead()', null]), right: right(['road_ahead()', 'left()']), wrong: wrong(['road_ahead()', 'right()']) } },
    { id: 'rover-if', name: 'Rover, a Condition', page: { id: 'rover-if', kind: 'drive-rover', input: {
      prompt: 'Two roads are closed.\nFinish the program so that the rover finds its way.', roads: [[[0, 0], [4, 0], [4, 3], [0, 3], [0, 0]], [[0, 1], [4, 1]], [[0, 2], [4, 2]], [[1, 0], [1, 3]], [[2, 0], [2, 3]], [[3, 0], [3, 3]]],
      closed: [[[3, 0], [4, 0]], [[3, 2], [3, 3]]], start: { at: [0, 0], faces: 'east' }, goals: [[1, 2]],
      code: 'while not at_goal():\n    if ___:\n        forward()\n    else:\n        ___', answers: ['road_ahead()', 'left()'], why: 'It looks before it drives. Where the road is closed it turns left, and looks again.',
    } }, answers: { chosen: held(['road_ahead()', null]), right: right(['road_ahead()', 'left()']), wrong: wrong(['road_ahead()', 'right()']) } },
    { id: 'move', name: 'Move a Shape', page: page('move-shape'), answers: { chosen: held(['1:90']), right: right(['1:180']), wrong: wrong(['1:90']) } },
    { id: 'move-two', name: 'Two Mirrors', page: { id: 'move-two', kind: 'move-shape', input: {
      prompt: 'Two mirrors can do what half a turn does. Choose the second one.', x: { min: -5, max: 5 }, y: { min: -4, max: 4 }, shape: [[1, 1], [1, 3], [4, 1]],
      moves: [{ mirror: ['y', 0], given: true }, { mirror: ['x', 0] }], why: 'One mirror swaps up and down, the other left and right.',
    } }, answers: { chosen: held(['1:x', null]), right: right(['1:x', '2:0']), wrong: wrong(['1:y', '2:0']) } },
    { id: 'move-slide', name: 'Slide a Shape', page: { id: 'move-slide', kind: 'move-shape', input: {
      prompt: 'Slide the shape to the dashed outline.', x: { min: -5, max: 5 }, y: { min: -4, max: 4 }, shape: [[1, 1], [1, 3], [4, 1]],
      moves: [{ slide: [-4, -2] }], why: 'Every corner goes 4 left and 2 down.',
    } }, answers: { chosen: held(['1:-4', null]), right: right(['1:-4', '2:-2']), wrong: wrong(['1:-4', '2:-3']) } },
    { id: 'gates', name: 'Logic Gates', page: page('logic-gates'), answers: { chosen: held(['1:1']), right: right(['1:1']), wrong: wrong(['1:0']) } },
    { id: 'gates-out', name: 'Logic Gates, Three Outputs', page: { id: 'gates-out', kind: 'logic-gates', input: {
      prompt: 'Two sensors go to one alarm.\nWhat does each lamp show?', inputs: [{ name: 'A', is: 1 }, { name: 'B', is: 0 }, { name: 'C', is: 0 }, { name: 'D', is: 1 }],
      gates: [{ name: 'top', is: 'OR', of: ['A', 'B'] }, { name: 'low', is: 'AND', of: ['C', 'D'] }, { name: 'both', is: 'AND', of: ['top', 'low'] }],
      outputs: [{ from: 'top', is: '?' }, { from: 'both', is: '?' }, { from: 'low', is: '?' }], why: 'The OR gate needs one 1. Each AND gate needs two.',
    } }, answers: { chosen: held(['1:1', null, null]), right: right(['1:1', '2:0', '3:0']), wrong: wrong(['1:1', '2:1', '3:0']) } },
    { id: 'gates-in', name: 'Logic Gates, Missing Inputs', page: { id: 'gates-in', kind: 'logic-gates', input: {
      prompt: 'What has to go in to get these outputs?', inputs: [{ name: 'A', is: '?' }, { name: 'B', is: 0 }, { name: 'C', is: '?' }],
      gates: [{ name: 'flip', is: 'NOT', of: ['B'] }, { name: 'top', is: 'AND', of: ['A', 'flip'] }, { name: 'end', is: 'XOR', of: ['top', 'C'] }],
      outputs: [{ from: 'top', is: 1 }, { from: 'end', is: 0 }], why: 'The NOT gate turns the 0 into 1, so the AND gate only waits for the top input. Two 1s make an XOR gate give 0.',
    } }, answers: { chosen: held(['1:1', null]), right: right(['1:1', '2:1']), wrong: wrong(['1:0', '2:1']) } },
    { id: 'gates-big', name: 'Logic Gates, Five Inputs', page: { id: 'gates-big', kind: 'logic-gates', input: {
      prompt: 'The alarm has five sensors. What does each lamp show?', inputs: [{ name: 'A', is: 1 }, { name: 'B', is: 0 }, { name: 'C', is: 1 }, { name: 'D', is: 1 }, { name: 'E', is: 0 }],
      gates: [{ name: 'a', is: 'NAND', of: ['A', 'B'] }, { name: 'b', is: 'XOR', of: ['C', 'D'] }, { name: 'c', is: 'NOT', of: ['E'] }, { name: 'd', is: 'OR', of: ['a', 'b'] }, { name: 'e', is: 'AND', of: ['b', 'c'] }, { name: 'f', is: 'NOR', of: ['d', 'e'] }], outputs: [{ from: 'f', is: '?' }, { from: 'e', is: '?' }], why: 'The two 1s cancel in the XOR gate, so its wire carries 0.',
    } }, answers: { chosen: held(['1:0', null]), right: right(['1:0', '2:0']), wrong: wrong(['1:1', '2:0']) } },
    { id: 'gates-pick', name: 'Logic Gates, Missing Gates', page: { id: 'gates-pick', kind: 'logic-gates', input: {
      prompt: 'Choose the gates that turn the output on.', inputs: [{ name: 'A', is: 1 }, { name: 'B', is: 0 }, { name: 'C', is: 1 }],
      gates: [{ name: 'first', is: '?', of: ['A', 'B'] }, { name: 'last', is: '?', of: ['first', 'C'] }], outputs: [{ from: 'last', is: 1 }], choices: ['AND', 'OR', 'NOR'], why: 'Two 1s pass through an AND gate. One 1 is enough for an OR gate.',
    } }, answers: { chosen: held(['1:OR', null]), right: right(['1:OR', '2:AND']), wrong: wrong(['1:AND', '2:AND']) } },
    { id: 'one', name: 'Choose One', page: page('choose-one'), answers: { chosen: held('two'), right: right('half'), wrong: wrong('two') } },
    { id: 'many', name: 'Choose Many', page: page('choose-many'), answers: { chosen: held(['two']), right: right(['two', 'four']), wrong: wrong(['two', 'three']) } },
    { id: 'match', name: 'Match Pairs', page: page('match-pairs'), answers: { chosen: held({ half: 'one' }), right: right({ half: 'half', one: 'one', two: 'two' }), wrong: wrong({ half: 'one', one: 'half', two: 'two' }) } },
    { id: 'gaps', name: 'Fill the Gaps', page: page('fill-gaps'), answers: { chosen: held(['t2', null]), right: right(['t2', 't3']), wrong: wrong(['t1', 't3']) } },
    { id: 'sentence', name: 'Gaps in a Sentence', page: { id: 'sentence', kind: 'fill-gaps', input: {
      prompt: 'You are at a café. Ask for a coffee, please.', text: '___ un café, ___.', answers: ['Quisiera', 'por favor'], extra: ['Gracias', 'Buenos días'],
      mistakes: [{ put: 'Gracias', say: 'That is what you say after you get it.' }], why: '**Quisiera** is a polite "I would like".',
    } }, answers: { chosen: held(['t4', null]), right: right(['t4', 't3']), wrong: wrong(['t2', 't3']) } },
    { id: 'order', name: 'Put in Order', page: page('put-in-order'), answers: { chosen: held(['rise', 'warm', 'cool', 'fall']), right: right(['warm', 'rise', 'cool', 'fall']), wrong: wrong(['rise', 'warm', 'cool', 'fall']) } },
    { id: 'tiles', name: 'Build From Tiles', page: tile, answers: { chosen: held(tiles(tileInput, tileInput.worked.right[0]!.split('.')[0]!)), right: right(tiles(tileInput, tileInput.worked.right[0]!)), wrong: wrong(tiles(tileInput, miss)) } },
    { id: 'keypad', name: 'Keypad', page: pad, answers: { chosen: held(typed(padInput, ['2', '1'])), right: right(typed(padInput, padInput.worked.shown as string[])), wrong: wrong(typed(padInput, ['3', '0'])) } },
    { id: 'workspace', name: 'Workspace', page: work, answers: { chosen: held({ files: solved }), right: right({ files: solved, ran: { of: markOfFiles(solved), right: true, note: '' } }), wrong: wrong({ files: solved, ran: { of: markOfFiles(solved), right: false, note: '' } }) } },
    { id: 'workspace-java', name: 'Workspace in Java', page: { ...work, input: { ...rulesOf('java').example, worked: { ran: workspaceSignature(rulesOf('java').example) } } } },
    written('solution', 'Work It Out on Paper', example('solution') as SolutionInput, 'y = 2(2) - 1 = 5'),
    written('solution-graph', 'Work It Out Beside a Graph', MEDIAN, 'y = -x + 6'),
    { id: 'write', name: 'Write Code', page: write, answers: { chosen: held({ code: solution }), right: right({ code: solution, ran: { code: solution, right: true, note: '' } }), wrong: wrong({ code: slip, ran: { code: slip, right: false, note: '' } }) } },
    { id: 'run', name: 'Say What It Prints', page: page('run-code'), answers: { chosen: held({ put: [], typed: '2' }), right: right({ put: [], typed: '22' }), wrong: wrong({ put: [], typed: '18' }) } },
    { id: 'run-loop', name: 'Say What a Loop Prints', page: reads('run-loop', 'savings = 50\nfor week in range(4):\n    savings = savings + 15\nprint(savings)', '110', {
      prompt: 'You save $15 a week for 4 weeks. What does this program print?', mistakes: [{ entry: '65', say: 'That is after one week. The line inside the loop runs 4 times.' }], why: 'savings starts at 50 and grows by 15 four times: 65, 80, 95, 110.',
    }) },
    { id: 'run-words', name: 'Say What an If Prints', page: reads('run-words', 'age = 15\nif age >= 16:\n    print("You can drive")\nelse:\n    print("Not yet")', 'Not yet', {
      prompt: 'You are 15. What does this program print?', mistakes: [{ entry: 'You can drive', say: 'Is 15 at least 16? The first `print` only runs when it is.' }], why: '15 is less than 16, so only the `else` part runs.',
    }) },
    { id: 'run-hole', name: 'Finish a Program', page: { id: 'run-hole', kind: 'run-code', input: {
      prompt: 'The part under `for` runs again and again.\nHow many times must it run to reach 50?', language: 'python', code: 'height = 0\nfor turn in range(___):\n    height = height + 5\n    print(height)',
      holes: [{ answer: '10', others: [{ put: '9', say: 'It ran 9 times and stopped at 45, one run of 5 short of 50.' }, { put: '11', say: 'It ran 11 times and went on to 55, one run past 50.' }] }],
      why: 'Each run adds 5, and ten fives are 50.',
    } }, after: [LOOP_SAID] },
    { id: 'said', name: 'Words That Light a Picture', page: LOOP_SAID },
    { id: 'run-two', name: 'Finish a Program, Two Holes', page: { id: 'run-two', kind: 'run-code', input: {
      prompt: 'Count down from 20 to 0, 4 at a time.', language: 'python', code: 'steps = 20\nwhile steps > ___:\n    steps = steps - ___\n    print(steps)',
      holes: [
        { answer: '0', others: [{ put: '4', say: 'It stops as soon as `steps` is 4 or less.' }] },
        { answer: '4', others: [{ put: '5', say: 'Each run took 5 away, not 4.' }, { put: '2', say: 'Each run took 2 away, not 4.' }] },
      ], why: 'The last run takes 4 from 4. Then `steps` is 0, and 0 is not more than 0.',
    } } },
    { id: 'run-if', name: 'Finish a Program, With If', page: { id: 'run-if', kind: 'run-code', input: {
      prompt: 'Every floor has room for 10 people.\nPut the café on floor 3.', language: 'python',
      code: 'people = 0\nfor floor in range(1, 7):\n    if floor == ___:\n        print("Café")\n    else:\n        print("Office")\n    people = people + 10\nprint(people)',
      holes: [{ answer: '3', others: [{ put: '2', say: 'The café is on floor 2. Here `range` starts at 1, not at 0.' }, { put: '4', say: 'The café is on floor 4.' }] }],
      why: '`floor` is 3 in the third run, so only that run prints `Café`.',
    } } },
    { id: 'asked', name: 'Ask About a Program', page: { id: 'asked', kind: 'choose-one', before: [{ text: 'A shop\'s program. Somebody spends 25.' }, { figure: { type: 'program', language: 'python', code: 'total = 25\nif total > 20:\n    print("Free delivery")\nprint("Thank you")' } }], input: {
      prompt: 'What does the screen show?', answer: 'both',
      choices: [
        { id: 'both', label: 'Free delivery, then Thank you' },
        { id: 'thanks', label: 'Only Thank you', hint: 'You skipped the line under `if`. Is 25 more than 20?' },
        { id: 'free', label: 'Only Free delivery', hint: 'You stopped after the `if`. The last line is not pushed in under it.' },
      ],
      why: '25 is more than 20, so Free delivery shows. The last line runs too.',
    } } },
    { id: 'typed-side', name: 'Type a Side', page: { id: 'typed-side', kind: 'keypad', before: [{ plot: SIDE_DRAWN }], input: SIDE } as unknown as PageDoc, answers: { chosen: held(typed(SIDE, ['7'])), right: right(typed(SIDE, digits('10'))), wrong: wrong(typed(SIDE, digits('14'))) } },
    { id: 'typed-line', name: 'Type a Line', page: { id: 'typed-line', kind: 'keypad', before: [{ plot: LINE_DRAWN }], input: LINE } as unknown as PageDoc, answers: { chosen: held(typed(LINE, digits('2x'))), right: right(typed(LINE, digits('2x+1'))), wrong: wrong(typed(LINE, digits('x+1'))) } },
    { id: 'rounded', name: 'Work Out a Side', page: { id: 'rounded', kind: 'keypad', before: [{ figure: POLE_DRAWN }], input: POLE }, answers: { chosen: held(typed(POLE as unknown as KeypadInput, ['1', '2'])), right: right(typed(POLE as unknown as KeypadInput, POLE.worked.shown as string[])), wrong: wrong(typed(POLE as unknown as KeypadInput, ['9', '.', '8'])) } },
    { id: 'rounded-circle', name: 'Work Out an Area', page: { id: 'rounded-circle', kind: 'keypad', input: RUG }, answers: { chosen: held(typed(RUG as unknown as KeypadInput, ['5'])), right: right(typed(RUG as unknown as KeypadInput, RUG.worked.shown as string[])), wrong: wrong(typed(RUG as unknown as KeypadInput, ['1', '6'])) } },
    { id: 'lens', name: 'Work Out a Lens', page: LENS, answers: { chosen: held({ lines: LENS_LINES.slice(0, 2) }), right: right({ lines: LENS_LINES }), wrong: wrong({ lines: [...LENS_LINES.slice(0, 3), LENS_LINES[3]!.filter(item => item !== '-')] }) } },
    { id: 'see', name: 'Change and See', page: page('change-and-see'), answers: { chosen: held({ meal: 40, tip: 10, delivery: true }), right: right({ meal: 50, tip: 10, delivery: true }), wrong: wrong({ meal: 40, tip: 10, delivery: true }) } },
    { id: 'circuit', name: 'A Circuit', page: { id: 'circuit', kind: 'change-and-see', input: CIRCUIT }, answers: { chosen: held({ main: true, left: false, right: false }), right: right({ main: true, left: true, right: false }), wrong: wrong({ main: true, left: true, right: true }) } },
    { id: 'chance', name: 'A Chance', page: { id: 'chance', kind: 'change-and-see', input: CHANCE }, answers: { chosen: held({ red: 2, blue: 3 }), right: right({ red: 2, blue: 6 }), wrong: wrong({ red: 2, blue: 3 }) } },
    { id: 'maths-simulation', name: 'Maths Simulation', page: page('maths-simulation'), answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { x1: 0, y1: 0, slope: 1.5 }, touched: true }), wrong: wrong({ now: { x1: 0, y1: 0, slope: 2 }, touched: true }) } },
    { id: 'science-simulation', name: 'Science Simulation', page: page('science-simulation'), answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { 'angle-under': 30 }, touched: true }), wrong: wrong({ now: { 'angle-under': 19 }, touched: true }) } },
    { id: 'optics', name: 'Science Simulation, Drawing Alone', page: { id: 'optics', kind: 'science-simulation', input: { prompt: 'How far from the lens is the arrow when its image is the same height?', name: 'geometric-optics', screen: 'lens', set: { 'focal-length': 60, distance: 170 }, steps: ['The focal length is 60 cm.'], goal: { magnification: 1 }, hint: 'The image is as tall as the arrow when both are equally far from the lens.', why: 'With $d_o = d_i$, $\\frac{1}{60} = \\frac{2}{d_o}$, so $d_o = 120$ cm.' } }, answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { distance: 120, magnification: 1 }, touched: true }), wrong: wrong({ now: { distance: 150, magnification: 0.67 }, touched: true }) } },
    { id: 'mirror', name: 'Science Simulation, a Mirror', page: { id: 'mirror', kind: 'science-simulation', input: { prompt: 'How far from the mirror is the pencil when its image is twice as tall?', name: 'geometric-optics', screen: 'mirror', set: { mirror: 'concave', object: 'pencil', 'focal-length': 60, distance: 170 }, steps: ['Focal length 60 cm, image upside down.'], goal: { magnification: 2, image: 'real' }, hint: 'The image is twice as tall when it is twice as far away: $d_i = 2d_o$.', why: 'With $d_i = 2d_o$, $\\frac{1}{60} = \\frac{1}{d_o} + \\frac{1}{2d_o}$, so $d_o = 90$ cm.' } }, answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { distance: 90, magnification: 2, image: 'real' }, touched: true }), wrong: wrong({ now: { distance: 150, magnification: 0.67, image: 'real' }, touched: true }) } },
    { id: 'balance', name: 'Science Simulation, an Equation', page: { id: 'balance', kind: 'science-simulation', input: { prompt: 'Balance the equation for burning ethane.', name: 'balancing-chemical-equations', set: { reaction: 'C2H6 + O2 -> CO2 + H2O' }, steps: ['Use the smallest whole numbers.'], goal: { lowest: true }, hint: 'Start with carbon. Leave oxygen for last, because it stands alone in O₂.', why: 'With 2 C₂H₆ there are 4 carbon and 12 hydrogen atoms, which make 4 CO₂ and 6 H₂O. Those hold 14 oxygen atoms, so it takes 7 O₂.' } }, answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { reaction: 'C2H6 + O2 -> CO2 + H2O', first: 2, second: 7, third: 4, fourth: 6, balanced: true, lowest: true }, touched: true }), wrong: wrong({ now: { reaction: 'C2H6 + O2 -> CO2 + H2O', first: 1, second: 1, third: 2, fourth: 3, balanced: false, lowest: false }, touched: true }) } },
    { id: 'ammonia', name: 'Science Simulation, Ammonia', page: { id: 'ammonia', kind: 'science-simulation', input: { prompt: 'Balance the equation for making ammonia.', name: 'balancing-chemical-equations', set: { reaction: 'ammonia' }, steps: ['Use the smallest whole numbers.'], goal: { lowest: true }, hint: 'Start with nitrogen: how many NH₃ does one N₂ make?', why: 'One N₂ has the nitrogen for 2 NH₃. Those need 6 hydrogen atoms, which is 3 H₂.' } }, answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { reaction: 'ammonia', first: 1, second: 3, third: 2, balanced: true, lowest: true }, touched: true }), wrong: wrong({ now: { reaction: 'ammonia', first: 1, second: 1, third: 2, balanced: false, lowest: false }, touched: true }) } },
    { id: 'ph', name: 'Science Simulation, pH', page: { id: 'ph', kind: 'science-simulation', input: { prompt: 'How much water brings 100 mL of orange juice to pH 4.5?', name: 'ph-scale', set: { liquid: 'orange juice', amount: 100 }, steps: ['It starts at pH 3.5.'], goal: { ph: 4.5 }, hint: 'Each step up in pH is ten times less acid in each mL.', why: 'At pH 4.5 each mL has ten times less acid, so 100 mL has to become 1000 mL. 900 mL of that is water.' } }, answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { ph: 4.4988, volume: 1 }, touched: true }), wrong: wrong({ now: { ph: 4.54, volume: 1.1 }, touched: true }) } },
    { id: 'light', name: 'Science Simulation, Light', page: { id: 'light', kind: 'science-simulation', input: { prompt: 'What is the first whole angle that lets no light out?', name: 'bending-light', screen: 'tools', set: { above: 'glass', below: 'air', angle: 20, angles: true }, steps: ['Glass has an index of refraction of 1.5, and air 1.'], goal: { limit: true }, hint: 'Just before that, the light in the air is at 90°.', why: 'Light at 90° in the air comes from 41.8° in the glass: $1.5 \\times \\sin(41.8°) = 1$. The first whole angle past that is 42°.' } }, answers: { chosen: held({ now: {}, touched: true }), right: right({ now: { angle: 42, 'angle-under': null, 'goes-through': false, limit: true, below: 'air' }, touched: true }), wrong: wrong({ now: { angle: 35, 'angle-under': 59.3, 'goes-through': true, limit: false, below: 'air' }, touched: true }) } },
    { id: 'clues', name: 'Solve the Clues', page: page('solve-clues'), answers: { chosen: held([null, null, 'Iron', 'Copper']), right: right(['Magnesium', 'Zinc', 'Iron', 'Copper']), wrong: wrong(['Zinc', 'Magnesium', 'Iron', 'Copper']) } },
    { id: 'introduction', name: 'Introduction', page: page('introduction') },
    { id: 'passage', name: 'Read a Passage', page: page('passage') },
    { id: 'read', name: 'Notes in Code', page: page('read-code') },
  ]
}

/** The real thing: the lesson's own rules, its Check and Try Again, and what it says back. */
function Live({ doc }: { doc: PageDoc }) {
  const [engine, setEngine] = useState(() => new LessonEngine([doc], siteLessonTypes, { drawable: canDrawPage }))
  const [reading, setReading] = useState(() => engine.read())
  const send = (action: Parameters<LessonEngine['send']>[0]) => setReading(engine.send(action))
  const words = noteFor(reading)
  const work = useRef<PageWork | null>(null)
  const [turn, setTurn] = useState<PageTurn | null>(null)
  const [host] = useState<Pick<PageContext, 'beforeCheck' | 'onTurn'>>({ beforeCheck: next => { work.current = next }, onTurn: setTurn })
  const press = async () => {
    if (turn?.next) return turn.next()
    if (reading.button === 'Check') {
      const doing = work.current?.()
      if (doing && !(await doing)) return
      send({ type: 'check' })
    }
    else if (reading.button === 'Try Again') send({ type: 'try-again' })
    else {
      const fresh = new LessonEngine([doc], siteLessonTypes, { drawable: canDrawPage })
      setEngine(fresh)
      setReading(fresh.read())
    }
  }
  const label = turn?.next ? (turn.place === null ? 'Continue' : 'Next Page') : reading.button === 'Check' || reading.button === 'Try Again' ? reading.button : 'Start Again'
  return (
    <>
      <div className="sx-lesson-page" key={reading.visit}>{reading.page ? renderPage(reading.page, pageContext(reading, send, host)) : null}</div>
      <div className="sx-parts-say" data-tone={words?.tone} role="status">
        {words ? <><b>{words.title}</b> {words.body}</> : null}
      </div>
      <TurnFoot turn={turn} />
      <Key width="full" size="small" tone={reading.phase === 'right' ? 'right' : 'ink'} waiting={reading.button === 'Check' && !reading.canCheck} onClick={() => void press()}>{label}</Key>
    </>
  )
}

const STATES: { id: 'rest' | State; name: string }[] = [
  { id: 'rest', name: 'At Rest' }, { id: 'chosen', name: 'Chosen' }, { id: 'right', name: 'Right' }, { id: 'wrong', name: 'Not Yet' },
]

/** Puts every kind in one course, the one asked for first, and says where it opens as a learner meets it. */
export function saveLessonOf(all: Type[], first: Type): string | null {
  const lessons = [first, ...all.filter(type => type !== first)].map(type => ({ id: type.id, name: type.name, pages: [type.page, ...type.after ?? []] }))
  const doc = { ...newCourse('every-question', 'Every Question'), lessons }
  return saveCourse({ id: doc.id, name: doc.name, doc }).ok ? `/course/${doc.id}/lesson/${first.id}` : null
}

function openLesson(all: Type[], first: Type, how: 'assign' | 'replace' = 'assign') {
  const route = saveLessonOf(all, first)
  if (route) window.location[how](route)
  return route !== null
}

/** The lesson that is shown to every AI that writes a course on programs, as a learner meets it. */
function openExample() {
  const { name, pages } = EXAMPLE_LESSONS.coding
  const doc = { ...newCourse('free-delivery', name), lessons: [{ id: 'free-delivery', name, pages: pages.map((page, i) => ({ ...page, id: `p${i + 1}`, input: page.kind === 'run-code' && !page.input.holes ? { ...page.input, worked: { prints: '7', ran: programMark(page.input.code as string) } } : page.input }) as PageDoc) }] }
  const saved = saveCourse({ id: doc.id, name: doc.name, doc })
  if (saved.ok) window.location.replace(`/course/${doc.id}/lesson/free-delivery`)
  return saved.ok
}

export function DevPartsPage() {
  const [all] = useState(types)
  // `/dev/parts?lesson=run` is an address for one kind, open as a learner meets it. The list is not drawn on the way there:
  // all its live pages cost Firefox 15 seconds.
  const [asked] = useState(() => new URLSearchParams(window.location.search).get('lesson'))
  const [leaving, setLeaving] = useState(asked === 'free-delivery' || all.some(type => type.id === asked))
  useEffect(() => {
    if (asked === 'free-delivery') return setLeaving(openExample())
    const first = all.find(type => type.id === asked)
    if (first) setLeaving(openLesson(all, first, 'replace'))
  }, [all, asked])
  if (leaving) return null
  return (
    <main className="sx-parts" data-testid="page-dev-parts">
      <h1>Questions</h1>
      <p className="sx-parts-lead">Every kind of question, beside the graph. The first frame of each row can be played, and Open in a Lesson shows it as a learner meets it.</p>
      {all.map(type => (
        <section key={type.id} className="sx-parts-type" aria-labelledby={`parts-${type.id}`}>
          <div className="sx-parts-head">
            <h2 id={`parts-${type.id}`}>{type.name}</h2>
            <Key size="small" width="words" tone="quiet" data-testid={`parts-${type.id}-open`} onClick={() => openLesson(all, type)}>Open in a Lesson</Key>
          </div>
          <div className="sx-parts-row">
            <figure className="sx-parts-cell" data-testid={`parts-${type.id}-live`}>
              <figcaption>Try It</figcaption>
              <Live doc={type.page} />
            </figure>
            {type.answers && STATES.map(state => (
              <figure key={state.id} className="sx-parts-cell" data-testid={`parts-${type.id}-${state.id}`} inert>
                <figcaption>{state.name}</figcaption>
                <div className="sx-lesson-page">
                  {renderPage(type.page, {
                    answer: state.id === 'rest' ? EMPTY_ANSWER : type.answers![state.id],
                    tried: state.id === 'wrong' ? [type.answers!.wrong.value] : [],
                    setAnswer: () => {},
                    act: () => {},
                  })}
                </div>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}
