import { fencedCode } from '@syntax-platform/course/parts/core/text'

// Where a long answer is cut. Everything here is told which line each word stands on, as the screen has it, so an
// answer that fits is never touched and one is never cut by counting letters.

/** A word, with what belongs to it: a formula, a piece of code or a bold phrase is never cut through. */
const UNIT = /(?:\$[^$]+\$|``(?:[^`]|`(?!`))+``|`[^`]+`|\*\*[^*]+\*\*|\[\[[^\]]+\]\]|\S)+\s*/gu

export const unitsOf = (text: string): string[] => text.match(UNIT) ?? []

/** Code of several lines as a piece for each line, so it can be cut between two of them. */
const splitCode = (code: string): string => code.split('\n').map(line => {
  if (!line.trim()) return ''
  const marks = line.includes('`') ? '``' : '`'
  return `${marks}${line}${marks}`
}).join('\n')

export const codeLines = (text: string): string => {
  const fenced = fencedCode(text)
  if (fenced !== undefined) return splitCode(fenced)
  return text.replace(/``((?:[^`]|`(?!`))+)``|`([^`]+)`/g, (_, longer: string | undefined, code: string) => splitCode(longer ?? code))
}

/** The first words of an answer, ending in dots and not in a comma and dots. */
export const cutTo = (text: string, count: number): string => `${unitsOf(text).slice(0, count).join('').trimEnd().replace(/[\s,;:.(–-]+$/u, '')}...`

export interface Laid {
  /** What each word is, and the line it ends on, from 1. */
  units: readonly string[]
  line: readonly number[]
  /** Whether the dots still fit on that line after it. */
  roomy: readonly boolean[]
}

/** How many words of each answer to show, or null to show it whole. `most` is the lines an answer may have. `beside` is
 *  the same answers with room kept for the button that opens them. */
export function cuts(whole: readonly Laid[], beside: readonly Laid[], most: number): (number | null)[] {
  const tall = ({ line }: Laid) => line.at(-1) ?? 0
  // One line over is shown whole: the dots would hide a word or two and cost a press.
  if (whole.every(answer => tall(answer) <= most + 1)) return whole.map(() => null)
  // Once one is cut they all stop at the same line, so none stands whole beside a shorter one that is cut.
  const found = beside.map(({ units, line, roomy }, at) => {
    if (tall(whole[at]!) <= most) return null
    let count = units.length - 1
    while (count > 1 && (line[count - 1]! > most || (line[count - 1] === most && !roomy[count - 1]))) count -= 1
    return count
  })
  // Two that begin alike need the first word that tells them apart, and then every answer may be that tall.
  let lines = most
  found.forEach((count, i) => {
    if (count === null) return
    const { units, line } = beside[i]!
    beside.forEach((other, j) => {
      let same = 0
      while (same < units.length && units[same]?.trim() === other.units[same]?.trim()) same += 1
      if (j !== i && same >= Math.min(count, other.units.length)) lines = Math.max(lines, line[Math.min(same, units.length - 1)]!)
    })
  })
  return lines > most ? cuts(whole, beside, lines) : found
}
