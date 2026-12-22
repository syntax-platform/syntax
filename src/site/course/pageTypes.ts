import type { ActionCall } from '@syntax-platform/course/parts'

export interface PageAnswer {
  value?: unknown
  evaluation: 'unsubmitted' | 'correct' | 'incorrect-retry' | 'revealed'
}

export const EMPTY_ANSWER: PageAnswer = { evaluation: 'unsubmitted' }

export interface PageContext {
  answer: PageAnswer
  /** Wrong answers already given on this page, oldest first. */
  tried?: readonly unknown[]
  setAnswer(next: PageAnswer): void
  act?(call: ActionCall): void
  showAnswer?(): void
  /** A small sound for something the learner did inside the page. Silent where the host has no sound. */
  cue?(name: 'select'): void
  /** Work the page does before it is judged, such as running a program. It gives null when there is nothing to do. */
  beforeCheck?(work: (() => Promise<void> | null) | null): void
}
