// The lesson asks for a sound by the names in src/site/core/sound.
import { playSound, type LessonSound } from '../../core/sound'

export type LessonCue = 'select' | 'lift' | 'step' | 'drop' | 'correct' | 'wrong' | 'progress' | 'finish' | 'press'

/** Plays when this lesson has sounds on. The player also stays quiet when the device is hidden. */
export function playLessonSound(cue: LessonCue, enabled = true): void {
  if (!enabled) return
  playSound(cue satisfies LessonSound)
}
