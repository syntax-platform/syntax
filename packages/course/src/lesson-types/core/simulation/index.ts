// A page where the learner changes a PhET simulation until it shows what is asked, and Syntax looks inside it on Check.
// This is what every one of them shares. Each subject makes a lesson type of its own from it, with its own simulations and
// example (../../<subject>/simulation), and ../../simulations.ts holds them all.
import { z } from 'zod'
import type { LessonType } from '../../../lesson-types.js'
import { readingsOf, wholeOf, type Screen, type Simulations, type Thing } from './define.js'
import { cannotWant, factsInWords, goalInWords, meets, missInWords, nameOf } from './goal.js'
import { controlsIn } from './steady.js'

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
/** A chemical equation has four numbers, and is balanced. More than that is more than one thing to find out. */
const MOST_GOALS = 5

const Wanted = z.union([z.number(), z.string(), z.boolean(), z.strictObject({ from: z.number().optional(), to: z.number().optional() })])
const Reading = z.union([z.number(), z.string(), z.boolean(), z.null()])
const shape = z.strictObject({
  prompt: z.string().trim().min(1).max(200).describe('What the learner has to make it show, in one sentence they work out first: "Make the slope half as steep."'),
  name: z.string().describe('The simulation, from the list for this topic.'),
  screen: z.string().optional().describe('The screen it opens on, such as "prisms". Left out, its first.'),
  set: z.record(z.string(), z.union([z.boolean(), z.number(), z.string(), z.array(z.number())])).optional().describe('How it stands when it opens, so the learner starts at what matters: { "below": "glass", "laser": true }. Each screen lists its own.'),
  hide: z.array(z.string()).optional().describe('What to leave out because these steps do not use it: ["tools"]. Each screen lists its own.'),
  steps: z.array(z.string().trim().min(1).max(LONGEST_STEP)).min(1).max(MOST_STEPS).describe('How to go about it, in order. One action in each, starting with what to do: "Drag the yellow point." None gives the answer away.'),
  goal: z.record(z.string(), Wanted).describe('What it must show to be right, by the names its screen lists under "goal": { "slope": 1.5 }, or a span: { "slope": { "from": 1, "to": 2 } }. It is not so when the page opens.'),
  hint: z.string().trim().min(1).max(200).optional().describe('How to work it out, without the answer.'),
  why: z.string().trim().min(1).max(400).optional().describe('Why it is so, once it is right.'),
})
export type SimulationInput = z.infer<typeof shape>

/** The screen a page opens on: the one it names, or else the first. */
export const screenIn = (simulations: Simulations, { name, screen, ...page }: { name: string; screen?: string } & Partial<SimulationInput>): Screen | undefined => {
  const known = simulations[name], opens = known && (screen === undefined ? Object.values(known.screens)[0] : known.screens[screen])
  const words = [page.prompt, ...page.steps ?? [], page.hint, page.why].filter(Boolean).join('\n')
  return opens?.stage?.lacks({ words, set: page.set ?? {}, goal: page.goal ?? {} }) ? wholeOf(opens) : opens
}

const inputFor = (simulations: Simulations) => shape.superRefine((input, ctx) => {
  const wrong = (path: PropertyKey[], message: string) => ctx.addIssue({ code: 'custom', path, message })
  const known = simulations[input.name]
  if (!known) return wrong(['name'], `There is no simulation "${input.name}". Those there are: ${Object.keys(simulations).join(', ')}.`)
  const screen = screenIn(simulations, input)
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
    const never = thing.never?.({ ...screen.starts, ...input.set })
    if (never) wrong(['goal', name], never)
    const start = input.set?.[name]
    if (start === undefined || Array.isArray(start) || trouble || !meets(thing, wanted, start)) opensThere = false
  }
  if (opensThere) wrong(['goal'], '"set" opens it at the goal, so there is nothing to do. Open it somewhere else.')
})

/** What an AI sent, with the slips that have one meaning put right: a span told as "min" and "max", more goals than may
 *  be asked for where some only say what "set" does already, and a part left out that is not there, or that the learner has to use. */
const tidied = (simulations: Simulations) => <Sent extends Record<string, unknown>>(sent: Sent): Sent => {
  const { goal, set, hide } = sent
  const screen = screenIn(simulations, { name: String(sent.name), screen: sent.screen as string | undefined })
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

/** Something a learner types or chooses under the picture, in the words of a learner. */
export type Control = { name: string; label: string } & ({ unit: string; from: number; to: number } | { of: readonly string[] })
export const controlsOfScreen = (screen: Screen, input: SimulationInput): Control[] => screen.stage?.line ? [] : controlsIn(screen, input).flatMap((name): Control[] => {
  const thing = screen.set![name]!
  const said = { name, label: (thing.called?.({ ...screen.starts, ...input.set }) ?? nameOf(thing)).replace(/^the (.)/, (_, letter: string) => letter.toUpperCase()) }
  return thing.kind === 'number' ? [{ ...said, unit: thing.unit.trim(), from: thing.from, to: thing.to }] : thing.kind === 'choice' ? [{ ...said, of: thing.of }] : []
})

/** The line under the picture, where the screen has one. Each number in it goes from 0 to what its own setting allows. */
export const lineOfScreen = ({ stage, starts, set: things = {} }: Screen, { set }: SimulationInput) =>
  stage?.line?.({ ...starts, ...set }).map(part => ('sign' in part ? part : { ...part, to: (things[part.name] as Thing & { kind: 'number' }).to }))
export type SimulationLine = NonNullable<ReturnType<typeof lineOfScreen>>

/** `now` is what stood in it at the last look. `touched`: it was changed since it opened, or since it was last wrong. */
export const SimulationAnswer = z.strictObject({ now: z.record(z.string(), Reading), touched: z.boolean() })
export type SimulationAnswer = z.infer<typeof SimulationAnswer>

interface OfSubject {
  kind: string
  name: string
  purpose: string
  simulations: Simulations
  example: SimulationInput
  /** What this subject's pages need besides what all of them do. */
  advice: string
}
/** The lesson type of one subject: these simulations and no others. */
export function simulationFor({ simulations, advice, ...own }: OfSubject) {
  const goalsOf = (input: SimulationInput) => {
    const readings = readingsOf(screenIn(simulations, input)!)
    return Object.entries(input.goal).map(([name, wanted]) => ({ name, wanted, thing: readings[name]! }))
  }
  const type: LessonType<SimulationInput, SimulationAnswer> = {
    ...own,
    does: 'Change a Simulation',
    task: 'Change the simulation',
    warnWithoutWhy: true,
    input: inputFor(simulations),
    question: {
      first: 'Change the Simulation First',
      answer: SimulationAnswer,
      begin: () => ({ now: {}, touched: false }),
      canCheck: (_, { touched }) => touched,
      judge(input, { now }) {
        const goals = goalsOf(input)
        if (!goals.some(({ name }) => name in now)) return { outcome: 'undecided', note: 'The simulation did not answer. Press Check again.' }
        const missed = goals.find(({ name, wanted, thing }) => !meets(thing, wanted, now[name]))
        return missed ? { outcome: 'wrong', note: missed.thing.misses?.(now) ?? missInWords(missed.thing, missed.wanted, now[missed.name]) } : { outcome: 'right' }
      },
      retry: (_, answer) => ({ ...answer, touched: false }),
      rightWords: input => factsInWords(goalsOf(input).map(({ thing, wanted }) => goalInWords(thing, wanted))),
      why: input => input.why ?? '',
      everyNote: input => goalsOf(input).map(({ thing, wanted }) => missInWords(thing, wanted, thing.kind === 'number' ? thing.from : thing.kind === 'choice' ? [...thing.of].sort((a, b) => b.length - a.length)[0]! : thing.kind === 'sum' ? thing.like : false)),
    },
    advice: [
      'At most one in a lesson. The prompt asks for something they work out before they touch it, never "drag until it fits". It asks for the same thing that is set, such as how far away the pencil is, and not for what follows from it.',
      '"goal" holds what the prompt asks for, by the names its screen lists. Ask for whole numbers where you can. For "about", give a span: { "from": 33, "to": 38 }.',
      advice,
      '"set" does what is only preparation, and never opens at the goal.',
      '"steps" say how to go about it, name only what is on that screen, and never give the answer. Nothing the question says already: one short step is often enough, such as "The focal length is 60 cm."',
    ],
  }
  return { type, simulations, tidied: tidied(simulations) }
}
