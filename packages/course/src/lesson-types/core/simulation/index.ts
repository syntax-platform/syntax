// A simulation as a figure of a page: one screen of one of PhET's, set the way the lesson needs it, and what to do with it.
import { z } from 'zod'
import { mentions } from '../../../course-types.js'
import type { Screen, Setting, Simulation, Simulations } from './define.js'
import { MATHS_SIMULATIONS } from './maths/index.js'
import { SCIENCE_SIMULATIONS } from './science/index.js'

/** Which simulations each subject has. A subject that is not here has none. */
export const SIMULATIONS: Readonly<Record<string, Simulations>> = { maths: MATHS_SIMULATIONS, science: SCIENCE_SIMULATIONS }
export const ALL_SIMULATIONS: Simulations = Object.assign({}, ...Object.values(SIMULATIONS))

/** The simulations of a subject that are about this topic, for the AI that writes the course. */
export const simulationsAbout = (subject: string, topic: string): [string, Simulation][] =>
  Object.entries(SIMULATIONS[subject] ?? {}).filter(([, { about }]) => mentions(topic, about))

const named = (names: Iterable<string>) => [...names].map(name => `"${name}"`).join(', ')
/** What a setting can be, as an author writes it. */
export const valuesOf = (setting: Setting): string =>
  setting.kind === 'list' ? `up to ${setting.most} whole numbers from ${setting.from} to ${setting.to}, in [ ]` : setting.kind === 'switch' ? 'true or false' : setting.kind === 'choice' ? setting.of.map(word => `"${word}"`).join(', ') : `${setting.from} to ${setting.to}${setting.whole ? '' : ', decimals too'}`
function fits(setting: Setting, value: unknown): boolean {
  if (setting.kind === 'switch') return typeof value === 'boolean'
  if (setting.kind === 'choice') return setting.of.includes(value as string)
  const within = (one: unknown, whole: boolean) => typeof one === 'number' && one >= setting.from && one <= setting.to && (!whole || Number.isInteger(one))
  if (setting.kind === 'list') return Array.isArray(value) && value.length <= setting.most && value.every(one => within(one, true))
  return within(value, setting.whole)
}

/** As many as are remembered while the hand is on the simulation, each short enough to read in one look. */
const MOST_STEPS = 4
const LONGEST_STEP = 110

export const SimulationFigure = z.strictObject({
  type: z.literal('simulation'),
  name: z.string().describe('The simulation, from the list for the course\'s subject, such as "bending-light".'),
  screen: z.string().optional().describe('The screen it opens on, such as "prisms". Left out, its first.'),
  set: z.record(z.string(), z.union([z.boolean(), z.number(), z.string(), z.array(z.number())])).optional().describe('How it stands when it opens, so the learner starts at what matters: { "below": "glass", "laser": true }. Each screen lists its own.'),
  hide: z.array(z.string()).optional().describe('What to leave out because these steps do not use it: ["tools"]. Each screen lists its own.'),
  steps: z.array(z.string().trim().min(1).max(LONGEST_STEP)).min(1).max(MOST_STEPS).describe('What the learner does, in order. One action in each, starting with what to do: "Drag the laser down to 60°." The last says what to look at.'),
}).superRefine((figure, ctx) => {
  const wrong = (path: PropertyKey[], message: string) => ctx.addIssue({ code: 'custom', path, message })
  const known = ALL_SIMULATIONS[figure.name]
  if (!known) return wrong(['name'], `There is no simulation "${figure.name}". Those there are: ${Object.keys(ALL_SIMULATIONS).join(', ')}.`)
  const screen = figure.screen === undefined ? Object.values(known.screens)[0]! : known.screens[figure.screen]
  if (!screen) return wrong(['screen'], `"${figure.name}" has no screen "${figure.screen}". It has: ${Object.keys(known.screens).join(', ')}.`)
  const { set = {}, hide = {} } = screen
  for (const [name, value] of Object.entries(figure.set ?? {})) {
    if (!set[name]) wrong(['set', name], Object.keys(set).length ? `"${screen.title}" cannot set "${name}". It can set: ${named(Object.keys(set))}.` : `Nothing can be set on "${screen.title}". Leave "set" out.`)
    else if (!fits(set[name], value)) wrong(['set', name], `"${name}" is ${set[name].says}: ${valuesOf(set[name])}.`)
  }
  figure.hide?.forEach((name, i) => {
    if (!hide[name]) wrong(['hide', i], Object.keys(hide).length ? `"${screen.title}" cannot hide "${name}". It can hide: ${named(Object.keys(hide))}.` : `Nothing can be hidden on "${screen.title}". Leave "hide" out.`)
  })
}).describe('A PhET simulation the learner drags and changes. It stands over the words that explain it, and is never the question.')
export type SimulationFigure = z.infer<typeof SimulationFigure>

export function simulationAt({ name, screen }: Pick<SimulationFigure, 'name' | 'screen'>): { title: string; version: string; screen: Screen } | undefined {
  const known = ALL_SIMULATIONS[name]
  const at = known && (screen === undefined ? Object.values(known.screens)[0] : known.screens[screen])
  return at && { title: known.title, version: known.file.version, screen: at }
}
