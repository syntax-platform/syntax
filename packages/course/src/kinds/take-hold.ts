// Take hold of a drawing: the learner brings it to a state, and whatever meets the goal is right.
import { z } from 'zod'
import { evaluate, namesIn } from './formula.js'
import type { KindDeclaration } from '../kinds.js'
import { drawingFaults } from '../drawing/check.js'
import { beginDoing, fillWords, meetsGoal, rangesOf, ruleOf, solve, stopsOf, tapsOf, worthOf, type Doing, type Found } from '../drawing/machine.js'
import { hangsOn } from '../drawing/lights.js'
import { drawingShape } from '../drawing/schema.js'
import { drawingInWords } from '../drawing/words.js'
import { sayNumber } from '../said-number.js'

const Reply = z.strictObject({
  if: z.string().trim().min(1).max(160).optional().describe('A test of the values: "a < 90". Left out, it answers everything else.'),
  say: z.string().trim().min(1).max(220).describe('One sentence about what the learner has done. {a} writes a value.'),
})
const shape = z.strictObject({
  prompt: z.string().trim().min(1, 'The question cannot be empty.').max(200).describe('What to bring about, in about ten words. The picture shows the setting.'),
  picture: z.strictObject(drawingShape),
  goal: z.string().trim().min(1).max(160).describe('A test that is true when it is right: "a = 90", "n = 6", "x * 2 = 12 and y > 1".'),
  wrong: z.array(Reply).max(6).optional().describe('What to say to a wrong answer. The first whose "if" is true is said.'),
  why: z.string().trim().max(400).optional().describe('Said when it is right: because of what.'),
  hint: z.string().trim().max(200).optional(),
})
export type TakeHoldInput = z.infer<typeof shape>

const input = shape.superRefine((page, ctx) => {
  const faults = drawingFaults(page.picture, page.goal, [
    ...(page.wrong ?? []).map((reply, i) => ({ path: ['wrong', i], text: reply.say, rule: reply.if })), { path: ['why'], text: page.why },
  ])
  for (const { path, code, message, fix } of faults) ctx.addIssue({ code: 'custom', path, message, params: { code, fix } })
})

const solved = new WeakMap<TakeHoldInput, Found>()
function solvedOf(page: TakeHoldInput): Found {
  let found = solved.get(page)
  if (!found) solved.set(page, found = solve(page.picture, page.goal))
  return found
}
/** What the goal asks about. A row that is only there to be tried answers nothing by itself. */
function askedOf({ picture, goal }: TakeHoldInput, doing: Doing): Doing {
  const { names } = namesIn(ruleOf(goal))
  const asked = Object.entries(doing).filter(([name]) => [...names].some(one => one === name || one.replace(/_\d+$/, '') === name || (one in picture.values && hangsOn(one, name, picture))))
  return asked.length ? Object.fromEntries(asked) : doing
}
const said = (page: TakeHoldInput, doing: Doing, text: string) => fillWords(text, worthOf(page.picture, doing, { checked: true }))

export const takeHoldKind: KindDeclaration<TakeHoldInput, Doing> = {
  kind: 'take-hold',
  name: 'Take Hold',
  does: 'Move the Picture',
  purpose: 'The learner takes hold of a drawing and brings it to what is asked: turns a line, slides a weight, pulls a row longer, taps the parts.',
  task: 'Move it',
  input,
  inWords: () => drawingInWords(input),
  example: {
    prompt: 'Make the two angles equal.',
    picture: {
      says: 'A ray stands on a straight line and makes an angle on each side.',
      values: { a: { from: 30, to: 150, step: 5, start: 50, name: 'Right angle', unit: '°' } },
      draw: [
        { type: 'angle', at: [0, 0], from: 0, to: 'a', color: 'blue' },
        { type: 'angle', at: [0, 0], from: 'a', to: 180, color: 'pink' },
        { type: 'line', from: [-5, 0], to: [5, 0] },
        { type: 'line', from: [0, 0], to: { angle: 'a', far: 5 }, hold: 'a', color: 'ink' },
      ],
    },
    goal: 'a = 90',
    wrong: [{ say: 'One is {a}° and the other {180 - a}°. What one gains, the other loses.' }],
    why: 'Together they always make a half turn, 180°. Half of that is 90°.',
  },
  advice: [
    'The picture is the question: ask in about ten words, and let nothing in words that the picture can show.',
    'What the learner holds is the thing itself, never a slider beside it.',
    'Say in "wrong" what the learner did, with its numbers: "2 × {x} pulls on your side, and 12 on the other."',
  ],
  question: {
    first: 'Move It First',
    inParts: true,
    answer: z.record(z.string(), z.union([z.number(), z.array(z.int().nonnegative())])),
    begin: page => beginDoing(page.picture),
    valid({ picture }, doing) {
      const ranges = rangesOf(picture), taps = tapsOf(picture)
      return Object.keys(doing).length === ranges.length + taps.length
        && ranges.every(([name, range]) => typeof doing[name] === 'number' && stopsOf(range).some(stop => Math.abs(stop - (doing[name] as number)) < 1e-6))
        && taps.every(({ name, count, one }) => Array.isArray(doing[name]) && (doing[name] as number[]).every(piece => piece < count) && (!one || (doing[name] as number[]).length <= 1))
    },
    // Where a beam is held at first is an answer like any other: the check lets it go.
    canCheck: (page, doing) => page.picture.draw.some(thing => thing.type === 'beam') || JSON.stringify(askedOf(page, doing)) !== JSON.stringify(askedOf(page, beginDoing(page.picture))),
    judge(page, doing) {
      if (meetsGoal(page.picture, page.goal, doing)) return { outcome: 'right' }
      const worth = worthOf(page.picture, doing, { checked: true })
      const reply = page.wrong?.find(one => !one.if || evaluate(ruleOf(one.if), worth) === true)
      return { outcome: 'wrong', note: reply ? said(page, doing, reply.say) : page.hint }
    },
    // The learner goes on from where they were: they can see what was wrong with it.
    retry: (_, doing) => doing,
    reveal: (page, doing) => (meetsGoal(page.picture, page.goal, doing) ? doing : solvedOf(page).right ?? doing),
    rightWords(page) {
      const right = solvedOf(page).right
      if (!right) return ''
      const words = rangesOf(page.picture).map(([name, range]) => `${sayNumber(right[name] as number)}${range.unit ? (/^[°%]/.test(range.unit) ? range.unit : ` ${range.unit}`) : ''}`)
      return words.length === 1 && !tapsOf(page.picture).length ? words[0]! : [...words, ...tapsOf(page.picture).map(({ name }) => `${(right[name] as number[]).length} tapped`)].join(', ')
    },
    why: page => page.why ?? '',
    everyNote: page => [...(page.wrong ?? []).flatMap(({ say }) => [beginDoing(page.picture), solvedOf(page).right].flatMap(doing => (doing ? said(page, doing, say) : []))), page.hint ?? ''],
  },
}
