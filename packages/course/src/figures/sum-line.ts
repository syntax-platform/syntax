import { sayNumber } from '../said-number.js'
import type { Said } from '../lesson-types.js'

/** A sum as lengths laid end to end from 0: 3 × 4 is three pieces of 4, and what is taken away goes back. */
export interface Walk { pieces: { from: number; to: number }[]; end: number }

const MOST_PIECES = 12
const NUMBER = '\\d+(?:\\.\\d+)?'
const TERM = new RegExp(`([+-]?)(?:(${NUMBER})\\*)?([+-]?${NUMBER})`, 'y')
const exact = (value: number) => Number(value.toPrecision(12))

function walkOf(side: string): Walk | null {
  const pieces: Walk['pieces'] = []
  let at = 0
  let read = 0
  while (read < side.length) {
    TERM.lastIndex = read
    const term = TERM.exec(side)
    // After the first number each one needs its sign.
    if (!term || (read > 0 && !term[1])) return null
    read = TERM.lastIndex
    const count = Number(term[2] ?? 1)
    if (!Number.isInteger(count) || count + pieces.length > MOST_PIECES) return null
    for (let i = 0; i < count; i += 1) {
      const to = exact(at + Number(term[3]) * (term[1] === '-' ? -1 : 1))
      pieces.push({ from: at, to })
      at = to
    }
  }
  return pieces.length ? { pieces, end: at } : null
}

/** The sum in a line such as "3 + 4 = 9", written plainly or as LaTeX: the side with more in it, the left one of two
 *  that are alike. Null where it holds letters, a division, or no "=". */
export function sumIn(said: Said): Walk | null {
  if (typeof said !== 'string') return null
  const plain = said.replace(/\\(?:times|cdot)(?![a-z])|×/g, '*').replace(/−/g, '-').replace(/[${}]/g, ' ')
  if (/\d\s+[\d.]/.test(plain)) return null
  const sides = plain.replace(/\s/g, '').split('=').map(walkOf)
  if (sides.length !== 2 || !sides[0] || !sides[1]) return null
  return sides[1].pieces.length > sides[0].pieces.length ? sides[1] : sides[0]
}

const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

export function sumInWords(walk: Walk, goal: number): string {
  const left = exact(goal - walk.end)
  const sizes = walk.pieces.map(({ from, to }) => exact(to - from))
  const steps = sizes.map((size, i) => `${sayNumber(Math.abs(size))}${size < 0 ? ' back' : i ? ' on' : ''}`)
  const says = sizes.some(size => size < 0) ? `${steps.join(', then ')}, ends at` : `${list(sizes.map(sayNumber))} ${sizes.length > 1 ? 'come' : 'comes'} to`
  return `${says} ${sayNumber(walk.end)}${left === 0 ? '' : `, ${sayNumber(Math.abs(left))} ${left > 0 ? 'short of' : 'past'} ${sayNumber(goal)}`}.`
}
