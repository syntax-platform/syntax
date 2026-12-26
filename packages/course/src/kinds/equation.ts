// The live equation of a curve, "y = (x - {V.x:teal})^2 + {V.y:orange}": every number in braces is worked out again for each place the learner drags to, and the sign before it turns with it, so nobody reads "x - -3".
import { shortNumber } from './ratios.js'

const COLOURS = ['blue', 'teal', 'orange', 'violet', 'gray'] as const
export type EquationPiece = { text: string } | { number: string; sign?: '+' | '\u2212'; color?: (typeof COLOURS)[number] }

const HOLE = /(?:([+-])\s*)?\{([^{}:]+)(?::([a-z]+))?\}/g

/** Every formula an equation works out, and the colours it names that are none. */
export const holesOf = (equation: string) => [...equation.matchAll(HOLE)].map(([, , formula, color]) => ({ formula: formula!, wrongColor: color !== undefined && !COLOURS.some(one => one === color) ? color : null }))

export function equationNow(equation: string, work: (formula: string) => number): EquationPiece[] {
  const out: EquationPiece[] = []
  let from = 0
  for (const { index, 0: whole, 1: sign, 2: formula, 3: color } of equation.matchAll(HOLE)) {
    if (index > from) out.push({ text: equation.slice(from, index) })
    from = index + whole.length
    const value = work(formula!)
    const minus = sign === '-' ? value >= 0 : value < 0
    out.push({ number: shortNumber(sign ? Math.abs(value) : value), ...(sign ? { sign: minus ? '\u2212' as const : '+' as const } : {}), ...(color ? { color: color as (typeof COLOURS)[number] } : {}) })
  }
  if (from < equation.length) out.push({ text: equation.slice(from) })
  return out
}

/** The equation as one line, for a reply and to read aloud. */
export const equationInWords = (pieces: readonly EquationPiece[]) =>
  pieces.map(piece => ('text' in piece ? piece.text : `${piece.sign ? `${piece.sign} ` : ''}${piece.number}`)).join('').replace(/\^2/g, '\u00b2').replace(/ - /g, ' \u2212 ')
