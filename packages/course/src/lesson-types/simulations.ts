// Every subject's simulations in one place, for whoever has a page and not its subject. A subject is added here and nowhere else.
import { mentions } from '../course-types.js'
import { controlsOfScreen, lineOfScreen, screenIn, type SimulationInput } from './core/simulation/index.js'
import type { Screen, Simulation, Simulations } from './core/simulation/define.js'
import { mathsSimulation } from './maths/simulation/index.js'
import { scienceSimulation } from './science/simulation/index.js'

export const SIMULATIONS = { maths: mathsSimulation, science: scienceSimulation }
export type WithSimulations = keyof typeof SIMULATIONS

const all = Object.values(SIMULATIONS)
/** No two subjects have one of the same name. */
export const ALL_SIMULATIONS: Simulations = Object.assign({}, ...all.map(({ simulations }) => simulations))

/** The simulations of a lesson type, or nothing when it is another kind of page. */
export const simulationsOfKind = (kind: unknown) => all.find(({ type }) => type.kind === kind)
/** The simulations of a subject that are about this topic, for the AI that writes the course. */
export const simulationsAbout = (subject: string, topic: string): [string, Simulation][] =>
  Object.entries(SIMULATIONS[subject as WithSimulations]?.simulations ?? {}).filter(([, { about }]) => mentions(topic, about))

export function simulationAt(page: Pick<SimulationInput, 'name' | 'screen'> & Partial<SimulationInput>): { title: string; version: string; screen: Screen; /** PhET's own screen, where its drawing can stand alone. */ whole: boolean } | undefined {
  const screen = screenIn(ALL_SIMULATIONS, page), known = ALL_SIMULATIONS[page.name]
  return screen && known && { title: known.title, version: known.file.version, screen, whole: !screen.stage && !!screenIn(ALL_SIMULATIONS, { name: page.name, screen: page.screen })!.stage }
}
/** What stands under the picture of a page to be typed or chosen. */
export const controlsOn = (input: SimulationInput) => controlsOfScreen(simulationAt(input)!.screen, input)
export const lineOn = (input: SimulationInput) => lineOfScreen(simulationAt(input)!.screen, input)
