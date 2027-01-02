// The final answer of a question worked out by hand. Each letter asked for has a place of its own, and what is written there
// is a line of the same answer that is typed line by line, so the two ways are checked as one and neither undoes the other.
import { isCurve, workedSolution, type SolutionInput } from '@syntax-platform/course/parts'
import type { Row } from '../maths/maths'

const isOf = (letters: RegExp) => function only(items: Row): boolean { return items.every(item => (typeof item === 'string' ? !letters.test(item) : item.rows.every(only))) }
/** Nothing in it is a letter: it is a value. "x =" stands before its place, so typed once more it is left out. */
export const isValue = isOf(/[a-zA-Z=≠<>≤≥≈]/)
/** The right side of an equation: x and numbers. */
const isEquation = isOf(/[a-wyzA-Z=≠<>≤≥≈]/)

export interface Places {
  /** The letter of each place, in order. A letter with two values has two. */
  letters: readonly string[]
  /** Whether this can stand in a place. */
  takes(items: Row): boolean
}
export const placesOf = (input: SolutionInput): Places => (isCurve(input) ? { letters: input.find, takes: isEquation }
  : { letters: input.find.flatMap(letter => workedSolution(input).values[letter]!.map(() => letter)), takes: isValue })

/** Which line each place is written on, or -1: the last ones that give its letter a value. */
function linesOf({ letters, takes }: Places, lines: readonly Row[]): number[] {
  const left = new Map<string, number[]>()
  for (const letter of new Set(letters)) {
    const its = lines.flatMap((row, i) => (row[0] === letter && row[1] === '=' && takes(row.slice(2)) ? [i] : []))
    left.set(letter, its.slice(-letters.filter(one => one === letter).length))
  }
  return letters.map(letter => left.get(letter)!.shift() ?? -1)
}

export const finalsIn = (places: Places, lines: readonly Row[]): Row[] => linesOf(places, lines).map(at => (at < 0 ? [] : lines[at]!.slice(2)))

/** The lines with this value in its place. Lines typed before stay as they are. */
export function withFinal(places: Places, lines: readonly Row[], place: number, value: Row): Row[] {
  const next = lines.filter(row => row.length)
  const at = linesOf(places, next)
  places.letters.forEach((letter, i) => { if (at[i]! < 0) at[i] = next.push([letter, '=']) - 1 })
  next[at[place]!] = [places.letters[place]!, '=', ...value]
  return next
}
/** The place a line belongs to, or -1. */
export const placeOfLine = (places: Places, lines: readonly Row[], line: number): number => linesOf(places, lines).indexOf(line)
