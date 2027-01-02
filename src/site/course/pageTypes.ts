import type { PageDoc } from '@syntax-platform/course'
import type { ActionCall } from '@syntax-platform/course/parts'

export interface PageAnswer {
  value?: unknown
  evaluation: 'unsubmitted' | 'correct' | 'incorrect-retry' | 'revealed'
}

/** How a picture stands to the answer under it. Until a check it is `asking`, so that it gives nothing away. */
export type AnswerLook = 'asking' | 'again' | 'right' | 'shown'
export const LOOK_OF: Record<PageAnswer['evaluation'], AnswerLook> = { unsubmitted: 'asking', 'incorrect-retry': 'again', correct: 'right', revealed: 'shown' }

export const EMPTY_ANSWER: PageAnswer = { evaluation: 'unsubmitted' }

export type PageWork = () => Promise<boolean> | null

/** A page read in parts: where the reader is, in words, and the ways on and back from there. A page whose parts come one
 *  after another has no place to say. */
export interface PageTurn { /** What the button says while there is more. Left out, the usual words. */ word?: string; place: string | null; /** The parts of a told page that came last, from and up to. */ came?: readonly [number, number]; next: (() => void) | null; back: ((quietly: boolean) => void) | null }

/** The tests of a check: passed, not passed, or still to come. */
export type PageMarks = readonly (boolean | null)[]

export interface PageSide {
  /** `Loading` and `Starting`: Run was pressed, and what runs it is not ready yet. A press stops the wait. */
  label: 'Run' | 'Stop' | 'Starting' | `${number}%`
  press(): void
}

export interface PageContext {
  answer: PageAnswer
  /** Wrong answers already given on this page, oldest first. */
  tried?: readonly unknown[]
  setAnswer(next: PageAnswer): void
  act?(call: ActionCall): void
  showAnswer?(): void
  /** A small sound for something the learner did inside the page. Silent where the host has no sound. */
  cue?(name: 'select' | 'lift' | 'step' | 'drop'): void
  /** Work the page does before it is judged, such as running a program. It gives null when there is nothing to do, and
      answers false when what came of it is not to be judged. */
  beforeCheck?(work: PageWork | null): void
  /** The page is read in parts. The lesson's own button goes on to the next one until there is none, and Back stands beside it. */
  onTurn?(turn: PageTurn | null): void
  /** While the picture still shows the learner's own wrong answer, what that picture says. Null once the right one is drawn. */
  onOwn?(reply: string | null): void
  /** A second button beside the lesson's own, for what is done as often as the learner likes, such as running a program. */
  onSide?(side: PageSide | null): void
  /** What the lesson's own button says now, on a page whose program is run first and checked after. Null is its usual word. */
  onWord?(word: 'Run' | 'Check' | null): void
  /** Where the lesson's foot lies, on a page that has it over its content (lesson/screen/FootBar.tsx). */
  onFoot?(place: HTMLElement | null): void
  /** The tests of the last check, for the bar. `running`: they are on their way, and late enough to say so. */
  onMarks?(marks: PageMarks | null, running: boolean): void
  /** The hint that stands open under a problem. */
  hint?: string
  /** The lesson's own button. A page that is given it has no button of its own for the same thing. */
  press?(): void
  /** The pages of the lesson before this one, for a page that is not to look like the last of its lesson type. */
  earlier?: readonly PageDoc[]
}
