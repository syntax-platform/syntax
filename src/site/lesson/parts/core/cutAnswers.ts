// Where a long answer is cut. Everything here is told which line each word stands on, as the screen has it, so an
// answer that fits is never touched and one is never cut by counting letters.

/** A word, with what belongs to it: a formula, a piece of code or a bold phrase is never cut through. */
const UNIT = /(?:\$[^$]+\$|`[^`]+`|\*\*[^*]+\*\*|\[\[[^\]]+\]\]|\S)+\s*/gu

export const unitsOf = (text: string): string[] => text.match(UNIT) ?? []

/** Code of several lines as a piece for each line, so it can be cut between two of them. */
export const codeLines = (text: string): string =>
  text.replace(/`([^`]*\n[^`]*)`/g, (_, code: string) => code.split('\n').map(line => (line.trim() ? `\`${line}\`` : '')).join('\n'))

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
  const answers = beside
  const upTo = ({ units, line, roomy }: Laid, at: number, lines: number): number | null => {
    // One line over is shown whole: the dots would hide a word or two and cost a press.
    if ((whole[at]!.line.at(-1) ?? 0) <= lines + 1) return null
    let count = units.length - 1
    while (count > 1 && (line[count - 1]! > lines || (line[count - 1] === lines && !roomy[count - 1]))) count -= 1
    return count
  }
  const shown = (answer: Laid, count: number | null) => answer.units.slice(0, count ?? undefined).join('').trim()
  const found = answers.map((answer, at) => upTo(answer, at, most))
  // Two that begin alike are shown as far as the first word that tells them apart.
  return answers.map((answer, i) => {
    let count = found[i]!
    if (count === null) return null
    for (const [j, other] of answers.entries()) {
      if (j === i || shown(answer, count) !== shown(other, Math.min(count, other.units.length))) continue
      let same = count
      while (same < answer.units.length && answer.units[same]?.trim() === other.units[same]?.trim()) same += 1
      count = Math.max(count, same + 1)
    }
    return count >= answer.units.length ? null : count
  })
}
