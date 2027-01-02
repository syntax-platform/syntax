import type { SceneId } from './scenes'

/** The courses that come with Syntax, each with the scene drawn for it. */
const SCENES: Readonly<Record<string, SceneId>> = {
  'sample-boolean-circuits': 'boolean-circuits',
  'sample-charts-that-tell-truth': 'charts-that-tell-truth',
  'sample-counting-arrangements': 'counting-arrangements',
  'sample-modular-clocks': 'modular-clocks',
  'sample-orbits-and-gravity': 'orbits-and-gravity',
  'sample-patterns-in-sound': 'patterns-in-sound',
  'sample-sorting-and-order': 'sorting-and-order',
  'sample-springs-and-pendulums': 'springs-and-pendulums',
}

export const sceneOf = (courseId: string): SceneId => SCENES[courseId] ?? 'building-blocks'
