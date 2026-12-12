import type { ActionCall } from '@syntax-platform/course/parts'

export interface PageAnswer {
  value?: unknown
  evaluation: 'unsubmitted' | 'correct' | 'incorrect-retry' | 'revealed'
}

export const EMPTY_ANSWER: PageAnswer = { evaluation: 'unsubmitted' }

export interface PageContext {
  answer: PageAnswer
  setAnswer(next: PageAnswer): void
  act?(call: ActionCall): void
  showAnswer?(): void
}
