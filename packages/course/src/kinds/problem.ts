// One problem, solved by a plan, with less and less help: Syntax fills the plan in, then the learner does, and then it
// stays closed until the answer is given. The rules of the plan and its numbers are in ../solving.
import { z } from 'zod'
import type { KindDeclaration } from '../kinds.js'
import { cursorFits, readTyped } from '../parts/keypad/entry.js'
import { entryOf, keypadEntry, type KeypadInput, type KeypadState } from '../parts/keypad/declaration.js'
import { keypadAnswer } from '../parts/keypad/answer.js'
import { GraphShown } from '../figures/graph.js'
import { boxesOf, everyPick, everySlip, hintFor, isTyped, judgeBoxes, judgePicks, pairIn } from '../solving/ask.js'
import { graphOf } from '../solving/draw.js'
import { lettersOf, readEntry, sameForEveryValue, type Node } from '../parts/keypad/judge.js'
import { lineRow, rowOf, same, solvePlan, Unsolved, type Known, type Solved } from '../solving/find.js'
import { problemShape, type ProblemInput } from '../solving/given.js'
import { foundLatex } from '../solving/write.js'

export type { ProblemInput } from '../solving/given.js'

export const problemFixes = {
  'problem-plan': 'Change the line of the plan that is named, so that it can be found from what is known before it.',
  'problem-asks': 'Ask for a point, a number or an equation that can be typed.',
  'problem-wrong': 'Write the wrong answer as the learner would type it.',
  'problem-graph': 'Use fewer points and shapes.',
}

/** Where the learner is. `todo` are the lines still to do, the one being done first. `shown` were given away. */
export interface ProblemAnswer { todo: number[]; boxes: KeypadState[]; /** What is picked, on a line that is answered by a choice. */ picked?: number[]; /** The last picks that were wrong. */ tried?: number[]; shown: number[]; slipped?: true }

export interface Worked { solved: Solved[]; given: Known; known: Known; /** The boxes of each line that is asked for. */ boxes: KeypadInput[][] }
const works = new WeakMap<ProblemInput, Worked>()
export function workedOf(input: ProblemInput): Worked {
  let made = works.get(input)
  if (!made) {
    const all = solvePlan(input)
    const asked = askedIn(input)
    const among = all.solved.filter((_, i) => asked.includes(i))
    works.set(input, made = { ...all, boxes: all.solved.map((solved, i) => (asked.includes(i) ? boxesOf(solved, among) : [])) })
  }
  return made
}
/** The lines that the learner answers. */
export const askedIn = ({ stage, plan }: ProblemInput): number[] => (stage === 'worked' ? [] : plan.flatMap((step, i) => (stage === 'guided' || step.asked || i === plan.length - 1 ? [i] : [])))

/** The boxes that are wrong, of an answer that was checked. */
export function wrongBoxes(page: ProblemInput, a: ProblemAnswer): number[] {
  const { told, boxes } = now(page, a)
  return judgeBoxes(told, boxes, untried(a.boxes))?.wrong ?? []
}

const truePicks = ({ found }: Solved) => (found.is === 'picks' ? found.picks.flatMap((pick, i) => (pick.true ? [i] : [])) : [])

function isRight(found: Solved['found'], pair: ReturnType<typeof pairIn>, typed: Node | null): boolean {
  if (found.is === 'point') return !!pair && same(pair[0], found.place.x) && same(pair[1], found.place.y)
  const target = found.is === 'circle' ? rowOf(found.square) : found.is === 'number' ? found.row : found.is === 'line' ? lineRow(found.line) : null
  return !!target && !!typed && sameForEveryValue(typed, readEntry(target).node!).outcome === 'same'
}

const input = problemShape.superRefine((page, ctx) => {
  const say = (code: keyof typeof problemFixes, path: (string | number)[], message: string, fix = problemFixes[code]) => ctx.addIssue({ code: 'custom', path, message, params: { code, fix } })
  let worked: Worked
  try {
    worked = workedOf(page)
  } catch (error) {
    if (!(error instanceof Unsolved)) throw error
    return say('problem-plan', error.path, error.message, error.fix)
  }
  if (!Object.keys(page.points).length && !Object.keys(page.lines ?? {}).length) say('problem-plan', ['points'], 'A problem on a graph needs a point or a line.')
  for (const i of askedIn(page)) if (worked.solved[i]!.found.is !== 'picks' && !isTyped(worked.solved[i]!)) worked.solved[i]!.more ? say('problem-asks', ['plan', i], 'Three or four answers are too many to type on one line of the plan.', 'Ask for one or two on a line, or use the stage "worked" or "try", where this line is not asked.')
    : say('problem-asks', ['plan', i], 'This slope is undefined, because the line stands upright, so there is no number to type.', 'Choose other points, or use the stage "worked" or "try", where this line is not asked.')
  page.draw?.forEach((names, i) => { for (const name of names) if (!(name in page.points)) say('problem-plan', ['draw', i], `There is no given point ${name}.`, 'Name only points from "points".') })
  page.plan.forEach((step, i) => worked.solved[i]!.found.is === 'picks' && step.wrong ? say('problem-wrong', ['plan', i, 'wrong'], 'A choice has no typed answer.', 'Put what is said in "reply", on the choice itself.') : step.wrong?.forEach(({ answer }, j) => {
    const { found } = worked.solved[i]!
    const pair = found.is === 'point' ? pairIn(answer) : null
    let typed: Node | null = null
    try { typed = found.is === 'point' ? null : readEntry(readTyped(answer)).node } catch { /* said below */ }
    if (!pair && (!typed || lettersOf(typed).some(letter => letter !== 'x' || found.is !== 'line'))) return say('problem-wrong', ['plan', i, 'wrong', j, 'answer'], `"${answer}" cannot be typed here.`, found.is === 'point' ? 'Write a point like "(1, 2)".' : 'Write it like "3/4" or "2x - 1".')
    if (isRight(found, pair, typed)) say('problem-wrong', ['plan', i, 'wrong', j, 'answer'], `"${answer}" is right, so it is not a mistake.`, 'Name an answer that is wrong.')
  }))
  const graph = GraphShown.safeParse(graphOf(page, worked, { done: page.plan.map((_, i) => i), open: page.plan.length - 1, told: true }))
  if (!graph.success) say('problem-graph', ['points'], `This problem cannot be drawn: ${graph.error.issues[0]?.message ?? 'too much is on it'}`)
})

const answer = z.strictObject({
  todo: z.array(z.int().nonnegative()).min(1).max(5),
  boxes: z.array(keypadAnswer).max(2),
  picked: z.array(z.int().min(0).max(3)).max(4).optional(),
  tried: z.array(z.int().min(0).max(3)).max(4).optional(),
  shown: z.array(z.int().nonnegative()).max(5),
  slipped: z.literal(true).optional(),
})

const starting = (page: ProblemInput, todo: number[]): ProblemAnswer => ({ todo, boxes: (workedOf(page).boxes[todo[0]!] ?? []).map(box => keypadEntry.begin(box)), ...(picksAt(page, todo[0]!) ? { picked: [] } : {}), shown: [] })
const picksAt = (page: ProblemInput, at: number) => workedOf(page).solved[at]!.found.is === 'picks'
const sameSet = (a: readonly number[], b: readonly number[] = []) => a.length === b.length && a.every(i => b.includes(i))
const now = (page: ProblemInput, { todo }: ProblemAnswer) => {
  const { solved, known, boxes } = workedOf(page)
  return { told: { solved: solved[todo[0]!]!, known, open: page.stage === 'guided' }, boxes: boxes[todo[0]!]! }
}
/** One box that was changed is a new answer, also where another stands as it was. */
const changed = (boxes: KeypadInput[], states: readonly KeypadState[]) => {
  const at = states.map(state => entryOf(state).at)
  return boxes.length > 0 && at.includes('ready') && at.every(one => one === 'ready' || one === 'tried')
}
const untried = (states: readonly KeypadState[]) => states.map(state => ({ ...state, tried: [] }))
const isLast = (page: ProblemInput, { todo }: ProblemAnswer) => todo[0] === page.plan.length - 1

export const problemKind: KindDeclaration<ProblemInput, ProblemAnswer> = {
  kind: 'problem',
  name: 'Solve a Problem',
  purpose: 'A whole problem on a graph with a numbered plan. Syntax solves it a line at a time, or the learner does, or the learner gives only the answer. Every number is worked out by Syntax.',
  task: 'Solve it',
  input,
  example: {
    prompt: 'Find the equation of the median from C in the triangle A(1, 5), B(-3, 1), C(3, -1).',
    stage: 'guided',
    points: { A: [1, 5], B: [-3, 1], C: [3, -1] },
    plan: [
      { do: 'Find the midpoint M of AB', as: 'M', midpoint: 'AB' },
      { do: 'Find the slope of CM', slope: 'CM' },
      { do: 'Put C and the slope into y = mx + b', line: { through: 'C', slope: 'm' } },
    ],
    why: 'A median goes from a corner to the middle of the side across from it.',
  },
  advice: [
    'Use one plan three times: a worked problem, then a guided one with other numbers, then one to try alone.',
    'Say in each line what is found and from what. Never put a worked-out number in the plan.',
    'Choose points whose midpoint and slope come out as short numbers.',
  ],
  question: {
    first: 'Type an Answer First',
    answer,
    graded: page => page.stage !== 'worked',
    begin: page => (page.stage === 'worked' ? { todo: [0], boxes: [], shown: [] } : starting(page, askedIn(page))),
    valid(page, { todo, boxes, picked, shown }) {
      const asked = askedIn(page), last = page.plan.length
      if (page.stage === 'worked') return true
      return [...todo, ...shown].every(i => i < last && asked.includes(i)) && boxes.length === workedOf(page).boxes[todo[0]!]!.length && boxes.every(box => cursorFits(box.entry, box.cursor)) && (picked !== undefined) === picksAt(page, todo[0]!) && (picked ?? []).every(i => i < page.plan[todo[0]!]!.choose!.length)
    },
    canCheck: (page, a) => (a.picked ? a.picked.length > 0 && !sameSet(a.picked, a.tried) : changed(now(page, a).boxes, a.boxes)),
    whyNoCheck: (page, a) => {
      if (a.picked) return a.picked.length ? 'You tried these already. Change what you picked.' : 'Pick what is true first.'
      const { boxes } = now(page, a)
      const at = boxes.findIndex((box, i) => !keypadEntry.read(box, a.boxes[i]!).canCheck)
      return at < 0 ? '' : keypadEntry.whyNoCheck(boxes[at]!, a.boxes[at]!)
    },
    judge(page, a) {
      const { told, boxes } = now(page, a)
      return a.picked ? judgePicks(told.solved, a.picked) : changed(boxes, a.boxes) ? judgeBoxes(told, boxes, untried(a.boxes))?.verdict ?? null : null
    },
    // Only the box that is wrong may not be checked again as it is.
    retry(page, a) {
      if (a.picked) return { ...a, tried: a.picked }
      const { boxes } = now(page, a)
      const wrong = wrongBoxes(page, a)
      return { ...a, boxes: a.boxes.map((state, i) => (wrong.includes(i) ? keypadEntry.afterWrong(boxes[i]!, state) : state)) }
    },
    reveal: (page, a) => ({ ...a, ...(a.picked ? { picked: truePicks(now(page, a).told.solved) } : {}), boxes: now(page, a).boxes.map((box, i) => keypadEntry.reveal(box, a.boxes[i]!)) }),
    onward(page, a, how) {
      const [at, ...todo] = a.todo
      if (!todo.length) return null
      return { ...starting(page, todo), shown: how === 'shown' ? [...a.shown, at!] : a.shown, ...(a.slipped || how === 'miss' ? { slipped: true as const } : {}) }
    },
    again(page, a, how) {
      const todo = how === 'shown' ? [...a.shown, a.todo[0]!] : a.shown
      return todo.length ? starting(page, todo) : null
    },
    slipped: a => !!a.slipped,
    rightWords(page, a) {
      const solved = workedOf(page).solved[a?.todo[0] ?? page.plan.length - 1]!
      return solved.found.is === 'picks' ? solved.found.picks.filter(pick => pick.true).map(pick => pick.say).join(', ') : `$${foundLatex(solved)}$`
    },
    why: (page, a) => (!a || isLast(page, a) ? page.why ?? '' : ''),
    hints: (page, a) => (page.stage === 'try' ? workedOf(page).solved.map(hintFor) : [hintFor(now(page, a).told.solved)]),
    everyNote(page) {
      const { solved, known, boxes } = workedOf(page)
      return askedIn(page).flatMap(i => [hintFor(solved[i]!), ...everyPick(solved[i]!), ...everySlip({ solved: solved[i]!, known, open: page.stage === 'guided' }, boxes[i]!)])
    },
    act(page, a, call) {
      if (a.picked) {
        const i = Number(call.option) - 1
        if (call.action !== 'pick' || !(i in page.plan[a.todo[0]!]!.choose!)) return { ok: false, fix: 'This line is answered with "pick" and "option", the number of what is true, counted from 1.' }
        return { ok: true, value: { ...a, picked: a.picked.includes(i) ? a.picked.filter(one => one !== i) : [...a.picked, i].sort() } }
      }
      const { boxes } = now(page, a)
      const at = call.box === 'second' ? 1 : 0
      if (!boxes[at]) return { ok: false, fix: 'This line has one box. Leave "box" out.' }
      const done = keypadEntry.act(boxes[at], a.boxes[at]!, call)
      return done.ok ? { ok: true, value: { ...a, boxes: a.boxes.map((state, i) => (i === at ? done.value : state)) } } : done
    },
    offers(page, a) {
      const choose = a.picked && page.plan[a.todo[0]!]!.choose!
      if (choose) return [{ action: 'pick', purpose: `Pick what is true, or take a pick back. ${choose.map(({ say }, i) => `${i + 1}: ${say}`).join('; ')}.`, args: { option: { purpose: 'Its number.', oneOf: choose.map((_, i) => String(i + 1)) } } }]
      const { boxes } = now(page, a)
      return boxes.flatMap((box, i) => keypadEntry.offers(box, a.boxes[i]!).map(offer => (boxes.length < 2 ? offer
        : { ...offer, args: { ...offer.args, box: { purpose: 'Which of the two boxes. A point has x in the first.', oneOf: [i ? 'second' : 'first'] } } })))
    },
  },
}
