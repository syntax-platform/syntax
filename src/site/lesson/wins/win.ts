// The contract of a win: what plays when a page is answered right. A new one is a file here with a `win`, its name in
// WINS, a line in index.ts, and a kind of page that has it (course/pages.tsx). A course never names one.
//
// The lesson is already at "Correct" when it starts: Continue can be pressed, and a win that breaks or is left leaves
// exactly that behind. So it only ever plays over what stands there. Read every place first, then move things with
// `move`: transform and opacity, and nothing is measured again while they move.
import type { LessonCue } from '../screen/sound'

export const WINS = ['plain', 'program'] as const
export type WinName = (typeof WINS)[number]

export interface WinStage {
  /** The page that was answered. */
  page: HTMLElement
  /** An empty layer over the page and behind the bar at the foot. It is taken away at the end. */
  layer: HTMLElement
  /** Has the lesson say Correct this much later than at once: the bar turns green. */
  reply(delay: number): Promise<void>
  /** The learner asked for less motion: only fade. */
  calm: boolean
  /** Starts an animation that is cancelled if the page is left. It holds its first picture until its turn. */
  move(el: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions): Promise<void>
  /** Marks an element until the win is over, or until the function it gives is called. */
  mark(el: Element, name: `data-${string}`): () => void
  /** Silent where the sound is off. */
  cue(name: LessonCue): void
  after(ms: number, then: () => void): void
}

export interface Win {
  /** Resolves when nothing moves any more. */
  play(stage: WinStage): Promise<void>
  /** It makes its own sounds. */
  sounds?: true
}
