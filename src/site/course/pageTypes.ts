// What the lesson shell and a page share about the learner's answer on that page.
import type { MutableRefObject } from 'react'

export type PageEvaluation = 'unsubmitted' | 'correct' | 'incorrect-retry' | 'revealed'

export interface PageAnswer {
  selected?: string
  evaluation: PageEvaluation
  /** Set by a page whose part judges itself: whether Check makes sense right now. */
  canCheck?: boolean
  /** The sentence a self-judged part just gave. */
  note?: string | null
}

export const EMPTY_ANSWER: PageAnswer = { evaluation: 'unsubmitted' }

/** What the shell presses on a page whose part judges itself. */
export interface PartSnapshot {
  standing: string
  canCheck: boolean
  note: string | null
}

export interface PageDriver {
  check(): void
  retry(): void
  showAnswer(): void
  read(): PartSnapshot | null
}

export interface PageContext {
  answer: PageAnswer
  setAnswer(next: PageAnswer): void
  /** Filled by a page that judges itself, so the shell's one button can drive it. */
  driver?: MutableRefObject<PageDriver | null>
}
