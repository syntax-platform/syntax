// Names and marks of AIs, and the short words for when something happened.
import { AI_CHOICES } from '../create/ai'

/** The mark of an AI we know, read from the name its app gave: "Claude Code" is still Claude. */
export function markOf(name: string): string | null {
  const low = name.toLowerCase()
  return AI_CHOICES.find(choice => low.includes(choice.label.toLowerCase()))?.mark ?? null
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The same words inside a sentence: "Changed yesterday", but never "Changed dec 11". */
export const whenInWords = (at: number): string => whenWords(at).replace(/^(Just|Yesterday)/, word => word.toLowerCase())

export function whenWords(at: number, now = Date.now()): string {
  const past = Math.max(0, now - at)
  if (past < MINUTE) return 'Just now'
  if (past < HOUR) return `${Math.floor(past / MINUTE)} min ago`
  if (past < DAY) {
    const hours = Math.floor(past / HOUR)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  const days = Math.floor(past / DAY)
  if (days < 7) return days === 1 ? 'Yesterday' : `${days} days ago`
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: past > 300 * DAY ? 'numeric' : undefined })
}
