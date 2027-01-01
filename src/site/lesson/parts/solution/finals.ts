// The final answer of a question worked out by hand. Each letter asked for has a place of its own, and what is written there
// is a line of the same answer that is typed line by line, so the two ways are checked as one and neither undoes the other.
import { workedSolution, type SolutionInput } from '@syntax-platform/course/parts'
import type { Row } from '../maths/maths'

/** Nothing in it is a letter: it is a value. */
export const isValue = (items: Row): boolean => items.every(item => (typeof item === 'string' ? !/[a-zA-Z]/.test(item) : item.rows.every(isValue)))

/** The letter of each place, in order. A letter with two values has two. */
export const placesOf = (input: SolutionInput): string[] => input.find.flatMap(letter => workedSolution(input).values[letter]!.map(() => letter))

/** Which line each place is written on, or -1: the last ones that give its letter a value. */
function linesOf(places: readonly string[], lines: readonly Row[]): number[] {
  const left = new Map<string, number[]>()
  for (const letter of new Set(places)) {
    const its = lines.flatMap((row, i) => (row[0] === letter && row[1] === '=' && isValue(row.slice(2)) ? [i] : []))
    left.set(letter, its.slice(-places.filter(one => one === letter).length))
  }
  return places.map(letter => left.get(letter)!.shift() ?? -1)
}

export const finalsIn = (places: readonly string[], lines: readonly Row[]): Row[] => linesOf(places, lines).map(at => (at < 0 ? [] : lines[at]!.slice(2)))

/** The lines with this value in its place. Lines typed before stay as they are. */
export function withFinal(places: readonly string[], lines: readonly Row[], place: number, value: Row): Row[] {
  const next = lines.filter(row => row.length)
  const at = linesOf(places, next)
  places.forEach((letter, i) => { if (at[i]! < 0) at[i] = next.push([letter, '=']) - 1 })
  next[at[place]!] = [places[place]!, '=', ...value]
  return next
}
/** The place a line belongs to, or -1. */
export const placeOfLine = (places: readonly string[], lines: readonly Row[], line: number): number => linesOf(places, lines).indexOf(line)
