import type { Draft } from './contract'
import { aiChoice } from './ai'

export function draftTitle(draft: Draft): string {
  const name = draft.course?.name.trim()
  if (name) return name
  const words = draft.ask.words.trim()
  if (words.length <= 80) return words
  return `${words.slice(0, 77)}...`
}

/** What is said of a course that is not there yet: whose answer it waits for. */
export const draftWaiting = (draft: Draft): string | null => (draft.course ? null : `Waiting for ${aiChoice(draft.ai).label}`)
