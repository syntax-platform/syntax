// Points on a graph to choose from: one, or every one that fits. A point is known by where it is, so it needs no name.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'
import { plotInputShape, refinePlot, type PlotInput } from './plot.js'

export const choosePointsFixes = {
  'choose-points-same-place': 'Give each point a place of its own.',
  'choose-points-none-right': 'Add "right": true to each point that fits.',
  'choose-points-all-right': 'Leave at least one point without "right".',
}

const { x, y, curves, shapes, grid } = plotInputShape.shape
const Point = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  right: z.boolean().optional().describe('True on each point that fits.'),
  label: z.string().trim().min(1).max(24).optional().describe('Only where the question speaks of names: "May".'),
  hint: z.string().min(1).max(200).optional().describe('On a wrong point: the mistake that leads to it.'),
}).strict()

export const choosePointsShape = z.object({
  prompt: z.string().min(1, 'The question cannot be empty.').max(400),
  x, y, curves, shapes, grid,
  points: z.array(Point).min(3, 'Give at least 3 points.').max(10, 'Give at most 10 points.'),
  why: z.string().max(400).optional(),
}).strict()

export type ChoosePointsInput = z.infer<typeof choosePointsShape>
export type GraphPoint = ChoosePointsInput['points'][number]

const said = (value: number) => String(Math.round(value * 100) / 100).replace('-', '\u2212')
/** What an answer keeps of a point. */
export const placeId = ({ x, y }: { x: number; y: number }): string => `${x},${y}`
export const placeInWords = ({ x, y, label }: GraphPoint): string => label ?? `(${said(x)}, ${said(y)})`
const listed = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '')
const rightOnes = (q: ChoosePointsInput) => q.points.filter(point => point.right)
/** One right point is chosen like one answer: a new press moves the choice. */
export const isOnePoint = (q: ChoosePointsInput): boolean => rightOnes(q).length === 1

/** The graph it is drawn on, where nothing moves. */
export const graphOf = ({ prompt, x, y, curves, shapes, grid, points }: ChoosePointsInput): PlotInput => ({
  prompt, x, y, curves, sliders: [], ...(shapes ? { shapes } : {}), ...(grid === undefined ? {} : { grid }),
  points: points.map((point, i) => ({ name: `P${i}`, x: point.x, y: point.y, drag: 'none', step: 1, ...(point.label ? { label: point.label } : {}) })),
})

export const choosePointsInput = choosePointsShape.superRefine((input, ctx) => {
  const say = (code: keyof typeof choosePointsFixes, message: string) => ctx.addIssue({ code: 'custom', params: advice(choosePointsFixes, code), path: ['points'], message })
  refinePlot(graphOf(input), ctx)
  if (new Set(input.points.map(placeId)).size !== input.points.length) say('choose-points-same-place', 'Two points stand on the same place, so one of them cannot be chosen.')
  const right = rightOnes(input).length
  if (!right) say('choose-points-none-right', 'No point is right. Put "right": true on each point that fits.')
  else if (right === input.points.length) say('choose-points-all-right', 'Every point is right, so there is nothing to choose. Add a point that does not fit.')
})

function reply(q: ChoosePointsInput, picked: readonly string[]): string {
  const wrong = q.points.filter(point => picked.includes(placeId(point)) && !point.right)
  const found = rightOnes(q).filter(point => picked.includes(placeId(point))).length
  const missing = rightOnes(q).length - found
  const hint = wrong.find(point => point.hint)?.hint
  if (hint) return hint
  if (isOnePoint(q)) return `Your point is at ${placeInWords({ ...wrong[0]!, label: undefined })}.`
  return [
    found ? `${found} ${found === 1 ? 'is' : 'are'} right.` : '',
    wrong.length ? `${listed(wrong.slice(0, 2).map(placeInWords))} ${wrong.length === 1 ? 'does' : 'do'} not fit.` : `${missing} ${missing === 1 ? 'is' : 'are'} still missing.`,
  ].filter(Boolean).join(' ')
}

export const choosePointsKind: KindDeclaration<ChoosePointsInput, string[]> = {
  kind: 'choose-points',
  name: 'Choose Points',
  does: 'Choose on a Graph',
  purpose: 'The learner presses the point on a graph that fits, or every point that does.',
  task: 'Choose on the graph',
  warnWithoutWhy: true,
  input: choosePointsInput as unknown as z.ZodType<ChoosePointsInput>,
  question: {
    first: 'Choose a Point First',
    inParts: true,
    answer: z.array(z.string()),
    begin: () => [],
    valid: (q, a) => new Set(a).size === a.length && a.every(id => q.points.some(point => placeId(point) === id)),
    canCheck: (_, a) => a.length > 0,
    judge(q, a) {
      const right = rightOnes(q).map(placeId)
      return a.length === right.length && right.every(id => a.includes(id)) ? { outcome: 'right' } : { outcome: 'wrong', note: reply(q, a) }
    },
    rightWords: q => listed(rightOnes(q).map(placeInWords)),
    rightAnswer: q => rightOnes(q).map(placeId),
    why: q => q.why ?? '',
    everyNote(q) {
      const [right, wrong] = [rightOnes(q).map(placeId), q.points.filter(point => !point.right).map(placeId)]
      const tries = [...wrong.map(id => [id]), ...(isOnePoint(q) ? [] : [right.slice(1), wrong, [...right.slice(1), ...wrong]])].filter(all => all.length)
      return [...new Set(tries.map(all => reply(q, all)))]
    },
  },
  example: {
    prompt: 'Choose every point where $x$ is less than 0.',
    x: { min: -4, max: 4 },
    y: { min: -4, max: 4 },
    curves: [],
    points: [
      { x: -3, y: 2, right: true },
      { x: -1, y: -3, right: true },
      { x: 2, y: 3 },
      { x: 3, y: -2, hint: 'That point is below 0. How far across is it?' },
      { x: 1, y: -1, hint: 'That point is below 0. How far across is it?' },
      { x: -2, y: -1, right: true },
    ],
    why: '$x$ says how far across. Left of the upright axis it is less than 0, however high the point is.',
  },
  advice: [
    'Use it where the answer is a place: where a curve turns, where two lines meet, which months cost more.',
    'Put "right": true on each point that fits. With one right point the learner chooses one, with more they choose every one, so say "every" in the prompt.',
    'Wrong points are the places a real mistake leads to: across and up swapped, the sign lost, the top instead of the crossing.',
    'Points on a curve must lie on it: with the formula x^2, the point at x = 2 has y = 4.',
    'Keep two points at least a tenth of the graph apart, so a finger can choose between them.',
  ],
}
