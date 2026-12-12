import type { Draft } from './contract'
import { aiChoice } from './ai'

export function pageCount(draft: Draft): number {
  return draft.course?.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0) ?? 0
}

export function draftTitle(draft: Draft): string {
  const name = draft.course?.name.trim()
  if (name) return name
  const words = draft.ask.words.trim()
  if (!words) return 'A New Course'
  if (words.length <= 80) return words
  return `${words.slice(0, 77)}...`
}

export function draftStatus(draft: Draft): string {
  if (draft.libraryId) return 'In Your Library'
  if (draft.course) {
    const count = pageCount(draft)
    return count === 1 ? '1 page' : `${count} pages`
  }
  return `Waiting for ${aiChoice(draft.ai).label}`
}
