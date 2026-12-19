import type { CourseArtKind } from '../library/libraryModel'
import type { SceneId } from './scenes'

/** Lessons with a picture drawn for them. */
const LESSON_SCENES: Readonly<Record<string, SceneId>> = {
  'sample-unit-circle': 'unit-circle',
  'sample-boolean-circuits': 'boolean-circuits',
  'sample-charts-that-tell-truth': 'charts-that-tell-truth',
  'sample-counting-arrangements': 'counting-arrangements',
  'sample-modular-clocks': 'modular-clocks',
  'sample-orbits-and-gravity': 'orbits-and-gravity',
  'sample-patterns-in-sound': 'patterns-in-sound',
  'sample-sorting-and-order': 'sorting-and-order',
  'sample-springs-and-pendulums': 'springs-and-pendulums',
}

/** Whether this lesson has a picture drawn for it, not one borrowed from its kind. */
export function hasOwnScene(id: string): boolean {
  return id in LESSON_SCENES
}

/** The scene that shows the same thing as a kind of cover. A kind not here has no honest match. */
const ART_SCENES: Partial<Record<CourseArtKind, SceneId>> = {
  slope: 'lines-and-slope',
  wave: 'patterns-in-sound',
  dice: 'counting-arrangements',
  gate: 'boolean-circuits',
  bars: 'charts-that-tell-truth',
  orbit: 'orbits-and-gravity',
  angle: 'unit-circle',
  arc: 'parabolas-and-curves',
  sort: 'sorting-and-order',
  formula: 'parabolas-and-curves',
  pen: 'lines-and-slope',
}

/** A lesson's pixel picture: its own, or the one its cover's art stands for, or the blocks that fit any lesson. */
export function sceneForLesson(id: string, art: CourseArtKind): SceneId {
  return LESSON_SCENES[id] ?? ART_SCENES[art] ?? 'building-blocks'
}
