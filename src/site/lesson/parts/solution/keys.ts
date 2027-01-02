// Which keys belong to one question: few, and only what its lines are made of.
import { isCurve, workedSolution, type SolutionInput } from '@syntax-platform/course/parts'
import type { Row } from '../maths/maths'

const ANGLES = /(^|[^a-z])(sin|cos|tan|angles?|degrees?|theta)([^a-z]|$)|triangle|[°θ]/i
const SINES = /(^|[^a-z])(sin|cos|tan)([^a-z]|$)/i
/** What stands in one row over the numbers. */
const MOST_OWN = 5
const ONE_ROW = 6

function lettersIn(rows: readonly Row[], into: Set<string>): Set<string> {
  for (const item of rows.flat()) {
    if (typeof item !== 'string') lettersIn(item.rows, into)
    else if (/^[a-zA-Z]$/.test(item)) into.add(item)
  }
  return into
}

export interface Keys {
  /** Beside a keyboard, in groups. */
  signs: string[][]
  letters: string[]
  own: string[]
  /** One row over the numbers for everything this question is made of. What it has no room for is under More. */
  row?: string[]
}

export function keysOf(input: SolutionInput): Keys {
  const { given, lines } = workedSolution(input)
  const text = JSON.stringify([input.prompt, input.given, input.solution])
  // A triangle on a graph is about places and slopes.
  const angles = (input.graph ? SINES : ANGLES).test(text), has = (...any: string[]) => any.some(one => text.includes(one))
  const letters = [...lettersIn([...given, ...lines], new Set(isCurve(input) ? ['x', 'y'] : input.find))]
  for (const more of ['x', 'y']) if (letters.length < 2 && !letters.includes(more)) letters.push(more)
  const few = [...letters, ...(has('sqrt', '√') ? ['root'] : []), ...(input.graph ? [','] : []), ...(has('^2', '²') ? ['squared'] : [])]
  const turn = angles ? ['sin', 'cos', 'tan', ...(has('θ', 'theta') ? ['θ'] : []), '°'] : []
  return {
    signs: [
      ['fraction', ...(has('^2', '²') ? ['squared'] : []), ...(has('^3', '^4', '^(', '^x') ? ['power'] : []), ...(has('sqrt', '√') ? ['root'] : [])],
      ['×', ...(has('±', 'sqrt', '√') ? ['±'] : []), ...(has('π', 'pi') ? ['π'] : [])],
      ...(turn.length ? [turn] : []),
    ],
    ...(!angles && letters.length > 2 ? { row: few.slice(0, ONE_ROW) } : {}),
    letters: letters.slice(0, 2),
    own: [...turn, ...letters.slice(2, input.graph ? MOST_OWN + 1 : undefined), ...(input.graph ? [','] : [])].slice(0, MOST_OWN),
  }
}
