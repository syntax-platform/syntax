import type { CourseCoverHue } from '../../library/libraryModel'
import type { SyntaxHue } from './palette'
import { ALL_SCENES, type SceneId, type SceneMeta } from './scenes'

const COURSE_TO_SCENE: Readonly<Record<string, SceneId>> = {
  'unit-circle': 'unit-circle',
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

const FALLBACK_SCENES: readonly SceneId[] = [
  'unit-circle',
  'lines-and-slope',
  'perpendicular-lines',
  'orbits-and-gravity',
  'patterns-in-sound',
  'springs-and-pendulums',
  'counting-arrangements',
  'modular-clocks',
  'sorting-and-order',
  'charts-that-tell-truth',
]

export function sceneIdForCourse(courseId: string): SceneId {
  const direct = COURSE_TO_SCENE[courseId]
  if (direct) return direct
  let hash = 0
  for (let i = 0; i < courseId.length; i++) {
    hash = (hash * 31 + courseId.charCodeAt(i)) >>> 0
  }
  return FALLBACK_SCENES[hash % FALLBACK_SCENES.length] ?? 'lines-and-slope'
}

export function sceneMetaForCourse(
  courseId: string,
  overrides?: { title?: string; subject?: string | null; hue?: CourseCoverHue; unlocked?: boolean },
): SceneMeta {
  const sceneId = sceneIdForCourse(courseId)
  const base = ALL_SCENES.find(s => s.id === sceneId) ?? ALL_SCENES[0]!
  const subject: SceneMeta['subject'] =
    overrides?.subject === 'Math' ||
    overrides?.subject === 'Physics' ||
    overrides?.subject === 'Computing' ||
    overrides?.subject === 'Data'
      ? overrides.subject
      : base.subject
  return {
    ...base,
    title: overrides?.title ?? base.title,
    subject,
    defaultHue: (overrides?.hue as SyntaxHue | undefined) ?? base.defaultHue,
    unlocked: overrides?.unlocked ?? base.unlocked,
  }
}
