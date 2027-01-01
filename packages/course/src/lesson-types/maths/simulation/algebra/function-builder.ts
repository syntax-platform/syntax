import { counted, measured, type Inside, type Simulation } from '../../../core/simulation/define.js'

type Step = { operator: string; operandProperty: { value: number } }
const DO: Record<string, (value: number, by: number) => number> = { '+': (a, b) => a + b, '\u2212': (a, b) => a - b, '\u00d7': (a, b) => a * b, '\u00f7': (a, b) => a / b }
/** The functions in the machine, from left to right. */
const stepsIn = ({ model }: Inside): Step[] => model.selectedSceneProperty.value.builder.slots.flatMap((slot: { functionInstance: Step | null }) => slot.functionInstance ?? [])
const becomes = (start: number) => measured(-1000, 1000, `the number that ${start} turns into`, inside => {
  const steps = stepsIn(inside)
  return steps.length ? steps.reduce((now, { operator, operandProperty }) => DO[operator]!(now, operandProperty.value), start) : null
})
const tells = { 'from-1': becomes(1), 'from-2': becomes(2), 'from-5': becomes(5), functions: counted(0, 3, 'the number of functions in the machine', inside => stepsIn(inside).length) }

export const functionBuilder: Simulation = {
  title: 'Function Builder',
  file: { version: '1.2.16', sha256: 'ba6b4b5dcc3a80d64d10f45342fdcc0de522fbc0fec23a49f4468676db22c1b6' },
  about: ['function', 'input and output', 'domain'],
  shows: 'numbers going into a function machine and coming out changed',
  screens: {
    numbers: {
      n: 2, title: 'Numbers',
      opens: 'an empty machine with two places. Drag in functions such as + 2, then a number',
      tells,
    },
    equations: {
      n: 3, title: 'Equations',
      opens: 'an empty machine with three places. Drag in + and - functions, then a number or x',
      tells,
    },
  },
}
