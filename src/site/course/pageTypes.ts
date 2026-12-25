import type { ActionCall } from '@syntax-platform/course/parts'

export interface PageAnswer {
  value?: unknown
  evaluation: 'unsubmitted' | 'correct' | 'incorrect-retry' | 'revealed'
}

export const EMPTY_ANSWER: PageAnswer = { evaluation: 'unsubmitted' }

export type PageWork = () => Promise<boolean> | null

export interface PageTurn { label: string; press(): void }

export interface PageContext {
  answer: PageAnswer
  /** Wrong answers already given on this page, oldest first. */
  tried?: readonly unknown[]
  setAnswer(next: PageAnswer): void
  act?(call: ActionCall): void
  showAnswer?(): void
  /** A small sound for something the learner did inside the page. Silent where the host has no sound. */
  cue?(name: 'select'): void
  /** Work the page does before it is judged, such as running a program. It gives null when there is nothing to do, and
      answers false when what came of it is not to be judged. */
  beforeCheck?(work: PageWork | null): void
  /** The page is read in parts, and the lesson's own button turns to the next one until there is none. */
  onTurn?(turn: PageTurn | null): void
  /** The lesson's own button. A page that is given it has no button of its own for the same thing. */
  press?(): void
}
