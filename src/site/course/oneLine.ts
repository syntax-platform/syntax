/** As long as a line under a course's name can be and still be read at a glance. */
const LINE = 84
/** A shorter start than this says too little by itself. */
const ENOUGH = 28

/**
 * A description in one line that ends where a thought does: its first sentence, or as much of it as comes before a
 * pause. Only one with no pause to end on is stopped at a word.
 */
export function oneLine(text: string): string {
  const words = text.replace(/\s+/g, ' ').trim()
  const first = /^.+?[.!?](?=\s+["'(\p{Lu}\d]|$)/u.exec(words)?.[0] ?? words
  if (first.length <= LINE) return first
  const start = first.slice(0, LINE)
  const pause = Math.max(start.lastIndexOf('; '), start.lastIndexOf(': '), start.lastIndexOf(', '), start.lastIndexOf(' ('))
  return pause >= ENOUGH ? `${start.slice(0, pause)}.` : `${start.slice(0, start.lastIndexOf(' '))}...`
}
