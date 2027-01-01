// A page where the learner changes a PhET simulation until it shows what is asked, and Syntax looks inside it on Check.
import { z } from 'zod'
import { mentions } from '../../../course-types.js'
import type { LessonType } from '../../../lesson-types.js'
import { readingsOf, type Screen, type Simulation, type Simulations, type Thing } from './define.js'
import { cannotWant, factsInWords, goalInWords, meets, missInWords, nameOf } from './goal.js'
import { typedIn } from './steady.js'
import { MATHS_SIMULATIONS } from './maths/index.js'
import { SCIENCE_SIMULATIONS } from './science/index.js'

/** Which simulations each subject has. A subject that is not here has none. */
export const SIMULATIONS: Readonly<Record<string, Simulations>> = { maths: MATHS_SIMULATIONS, science: SCIENCE_SIMULATIONS }
export const ALL_SIMULATIONS: Simulations = Object.assign({}, ...Object.values(SIMULATIONS))

/** The simulations of a subject that are about this topic, for the AI that writes the course. */
export const simulationsAbout = (subject: string, topic: string): [string, Simulation][] =>
  Object.entries(SIMULATIONS[subject] ?? {}).filter(([, { about }]) => mentions(topic, about))

const named = (names: Iterable<string>) => [...names].map(name => `"${name}"`).join(', ')
/** What a thing can be, as an author writes it. */
export const valuesOf = (thing: Thing): string =>
  thing.kind === 'list' ? `up to ${thing.most} whole numbers from ${thing.from} to ${thing.to}, in [ ]` : thing.kind === 'switch' ? 'true or false' : thing.kind === 'choice' ? thing.of.map(word => `"${word}"`).join(', ') : thing.kind === 'sum' ? `such as "${thing.like}"` : `${thing.from} to ${thing.to}${thing.unit}${thing.whole ? ', whole' : ''}`
function fits(thing: Thing, value: unknown): boolean {
  if (thing.kind === 'switch') return typeof value === 'boolean'
  if (thing.kind === 'choice') return thing.of.includes(value as string)
  if (thing.kind === 'sum') return false
  const within = (one: unknown, whole: boolean) => typeof one === 'number' && one >= thing.from && one <= thing.to && (!whole || Number.isInteger(one))
  if (thing.kind === 'list') return Array.isArray(value) && value.length <= thing.most && value.every(one => within(one, true))
  return within(value, thing.whole)
}

/** As many as are remembered while the hand is on the simulation, each short enough to read in one look. */
const MOST_STEPS = 4
const LONGEST_STEP = 110
/** More than this is more than one thing to find out. */
/** A chemical equation has four numbers, and is balanced. */
const MOST_GOALS = 5

const Wanted = z.union([z.number(), z.string(), z.boolean(), z.strictObject({ from: z.number().optional(), to: z.number().optional() })])
const Reading = z.union([z.number(), z.string(), z.boolean(), z.null()])
const shape = z.strictObject({
  prompt: z.string().trim().min(1).max(200).describe('What the learner has to make it show, in one sentence they work out first: "Make the slope half as steep."'),
  name: z.string().describe('The simulation, from the list for this topic, such as "bending-light".'),
  screen: z.string().optional().describe('The screen it opens on, such as "prisms". Left out, its first.'),
  set: z.record(z.string(), z.union([z.boolean(), z.number(), z.string(), z.array(z.number())])).optional().describe('How it stands when it opens, so the learner starts at what matters: { "below": "glass", "laser": true }. Each screen lists its own.'),
  hide: z.array(z.string()).optional().describe('What to leave out because these steps do not use it: ["tools"]. Each screen lists its own.'),
  steps: z.array(z.string().trim().min(1).max(LONGEST_STEP)).min(1).max(MOST_STEPS).describe('How to go about it, in order. One action in each, starting with what to do: "Drag the yellow point." None gives the answer away.'),
  goal: z.record(z.string(), Wanted).describe('What it must show to be right, by the names its screen lists under "goal": { "slope": 1.5 }, or a span: { "slope": { "from": 1, "to": 2 } }. It is not so when the page opens.'),
  hint: z.string().trim().min(1).max(200).optional().describe('How to work it out, without the answer.'),
  why: z.string().trim().min(1).max(400).optional().describe('Why it is so, once it is right.'),
})
export type SimulationInput = z.infer<typeof shape>

export function simulationAt({ name, screen }: Pick<SimulationInput, 'name' | 'screen'>): { title: string; version: string; screen: Screen } | undefined {
  const known = ALL_SIMULATIONS[name]
  const at = known && (screen === undefined ? Object.values(known.screens)[0] : known.screens[screen])
  return at && { title: known.title, version: known.file.version, screen: at }
}

const SimulationInput = shape.superRefine((input, ctx) => {
  const wrong = (path: PropertyKey[], message: string) => ctx.addIssue({ code: 'custom', path, message })
  const known = ALL_SIMULATIONS[input.name]
  if (!known) return wrong(['name'], `There is no simulation "${input.name}". Those there are: ${Object.keys(ALL_SIMULATIONS).join(', ')}.`)
  const screen = input.screen === undefined ? Object.values(known.screens)[0]! : known.screens[input.screen]
  if (!screen) return wrong(['screen'], `"${input.name}" has no screen "${input.screen}". It has: ${Object.keys(known.screens).join(', ')}.`)
  const { set = {}, hide = {} } = screen
  for (const [name, value] of Object.entries(input.set ?? {})) {
    if (!set[name]) wrong(['set', name], Object.keys(set).length ? `"${screen.title}" cannot set "${name}". It can set: ${named(Object.keys(set))}.` : `Nothing can be set on "${screen.title}". Leave "set" out.`)
    else if (!fits(set[name], value)) wrong(['set', name], `"${name}" is ${set[name].says}: ${valuesOf(set[name])}.`)
  }
  input.hide?.forEach((name, i) => {
    if (!hide[name]) return wrong(['hide', i], Object.keys(hide).length ? `"${screen.title}" cannot hide "${name}". It can hide: ${named(Object.keys(hide))}.` : `Nothing can be hidden on "${screen.title}". Leave "hide" out.`)
    const needed = hide[name].holds?.find(held => held in input.goal)
    if (needed) wrong(['hide', i], `The learner changes "${needed}" in "${name}", and the goal asks for it. Do not hide it.`)
  })
  const readings = readingsOf(screen)
  const goals = Object.entries(input.goal)
  if (!goals.length || goals.length > MOST_GOALS) wrong(['goal'], `Give 1 to ${MOST_GOALS} things it must show. "${screen.title}" can be checked for: ${named(Object.keys(readings))}.`)
  let opensThere = goals.length > 0
  for (const [name, wanted] of goals) {
    const thing = readings[name]
    if (!thing) { opensThere = false; wrong(['goal', name], `"${screen.title}" cannot be checked for "${name}". It can be checked for: ${named(Object.keys(readings))}.`); continue }
    const trouble = cannotWant(thing, wanted)
    if (trouble) { opensThere = false; wrong(['goal', name], `"${name}", ${thing.says}, ${trouble}.`) }
    const start = input.set?.[name]
    if (start === undefined || Array.isArray(start) || trouble || !meets(thing, wanted, start)) opensThere = false
  }
  if (opensThere) wrong(['goal'], '"set" opens it at the goal, so there is nothing to do. Open it somewhere else.')
})

/** What an AI sent, with the slips that have one meaning put right: a span told as "min" and "max", more goals than may
 *  be asked for where some only say what "set" does already, and a part left out that is not there, or that the learner has to use. */
export function simulationTidied<Sent extends Record<string, unknown>>(sent: Sent): Sent {
  const { goal, set, hide } = sent
  const screen = simulationAt({ name: String(sent.name), screen: sent.screen as string | undefined })?.screen
  if (!screen || !goal || typeof goal !== 'object') return sent
  const spans = Object.entries(goal).map(([name, wanted]): [string, unknown] => {
    if (!wanted || typeof wanted !== 'object') return [name, wanted]
    const { min, max, from = min, to = max, ...rest } = wanted as Record<string, unknown>
    return [name, { ...rest, ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) }]
  })
  const asSet = spans.filter(([name, wanted]) => wanted === (set as Record<string, unknown> | undefined)?.[name]).map(([name]) => name)
  const left = new Set(asSet.slice(0, Math.max(0, spans.length - MOST_GOALS)))
  const goals = Object.fromEntries(spans.filter(([name]) => !left.has(name)))
  const canGo = (part: unknown) => { const known = screen.hide?.[String(part)]; return !!known && !known.holds?.some(held => held in goals) }
  return { ...sent, goal: goals, ...(Array.isArray(hide) ? { hide: hide.filter(canGo) } : {}) }
}

/** What can be typed on a page whose question needs a decimal, in the learner's words, or nothing. */
export function typedOn({ name, screen, goal, hide }: SimulationInput): { label: string; unit: string; from: number; to: number } | undefined {
  const at = simulationAt({ name, screen })!.screen, thing = at.set?.[typedIn(at, goal, hide) ?? '']
  return thing?.kind === 'number' ? { label: nameOf(thing).replace(/^the (.)/, (_, letter: string) => letter.toUpperCase()), unit: thing.unit.trim(), from: thing.from, to: thing.to } : undefined
}

const goalsOf = (input: SimulationInput) => {
  const readings = readingsOf(simulationAt(input)!.screen)
  return Object.entries(input.goal).map(([name, wanted]) => ({ name, wanted, thing: readings[name]! }))
}
/** `now` is what stood in it at the last look. `touched`: it was changed since it opened, or since it was last wrong. */
export const SimulationAnswer = z.strictObject({ now: z.record(z.string(), Reading), touched: z.boolean() })
export type SimulationAnswer = z.infer<typeof SimulationAnswer>

export const simulationType: LessonType<SimulationInput, SimulationAnswer> = {
  kind: 'simulation',
  name: 'Simulation',
  does: 'Change a Simulation',
  purpose: 'The learner changes a PhET simulation until it shows what is asked, and Syntax looks inside it to check.',
  task: 'Change the simulation',
  warnWithoutWhy: true,
  input: SimulationInput,
  question: {
    first: 'Change the Simulation First',
    answer: SimulationAnswer,
    begin: () => ({ now: {}, touched: false }),
    canCheck: (_, { touched }) => touched,
    judge(input, { now }) {
      const goals = goalsOf(input)
      if (!goals.some(({ name }) => name in now)) return { outcome: 'undecided', note: 'The simulation did not answer. Press Check again.' }
      const missed = goals.find(({ name, wanted, thing }) => !meets(thing, wanted, now[name]))
      return missed ? { outcome: 'wrong', note: missInWords(missed.thing, missed.wanted, now[missed.name]) } : { outcome: 'right' }
    },
    retry: (_, answer) => ({ ...answer, touched: false }),
    rightWords: input => factsInWords(goalsOf(input).map(({ thing, wanted }) => goalInWords(thing, wanted))),
    why: input => input.why ?? '',
    everyNote: input => goalsOf(input).map(({ thing, wanted }) => missInWords(thing, wanted, thing.kind === 'number' ? thing.from : thing.kind === 'choice' ? [...thing.of].sort((a, b) => b.length - a.length)[0]! : thing.kind === 'sum' ? thing.like : false)),
  },
  example: {
    prompt: 'Make the line half as steep. Move only the yellow point.',
    name: 'graphing-lines',
    screen: 'slope',
    set: { x1: 0, y1: 0, x2: 2, y2: 6 },
    steps: ['Work out the slope now: how far up, divided by how far across.', 'Work out half of that.', 'Drag the yellow point to where the slope is that.'],
    goal: { x1: 0, y1: 0, slope: 1.5 },
    hint: 'Up 6 over 2 across is a slope of 3.',
    why: 'The slope was 6 over 2, which is 3. Half of 3 is 1.5, which is up 3 over 2.',
  },
  advice: [
    'At most one in a lesson. The prompt asks for something they work out before they touch it, never "drag until it fits".',
    '"goal" holds what the prompt asks for, by the names its screen lists, and what it forbids: for "move only the yellow point", where the other one is. Ask for whole numbers where you can: a hand clicks from one to the next. For a decimal a box to type in comes by itself. For "about", give a span: { "from": 33, "to": 38 }.',
    '"set" does all that is only preparation. It never opens at the goal.',
    '"steps" say how to go about it, name only what is on that screen, and never give the answer.',
  ],
}
