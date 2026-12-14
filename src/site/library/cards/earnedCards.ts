import { useEffect, useState } from 'react'
import { ALL_SCENES, type CardEdition, type SceneId, type SceneMeta } from './engine/scenes'
import type { SyntaxHue } from './engine/palette'

/** Maps real Syntax course ids and demo placeholder ids to handcrafted pixel-art collector scenes. */
const COURSE_TO_SCENE: Readonly<Record<string, SceneId>> = {
  'sample-boolean-circuits': 'boolean-circuits',
  'sample-charts-that-tell-truth': 'charts-that-tell-truth',
  'sample-counting-arrangements': 'counting-arrangements',
  'sample-modular-clocks': 'modular-clocks',
  'sample-orbits-and-gravity': 'orbits-and-gravity',
  'sample-patterns-in-sound': 'patterns-in-sound',
  'sample-sorting-and-order': 'sorting-and-order',
  'sample-springs-and-pendulums': 'springs-and-pendulums',
  'ph-lines-and-slope': 'lines-and-slope',
  'ph-perpendicular-lines': 'perpendicular-lines',
  'ph-light-and-prisms': 'light-and-prisms',
  'ph-parabolas-and-curves': 'parabolas-and-curves',
}

const SCENE_BY_ID = new Map<SceneId, SceneMeta>(ALL_SCENES.map(scene => [scene.id, scene]))

export interface EarnedCardInput {
  id: string
  name: string
  subject: string | null
  hue: SyntaxHue
  finished: boolean
}

function editionForIndex(index: number): CardEdition {
  if (index % 3 === 2) return 'gold'
  if (index % 3 === 1) return 'cosmos'
  return 'holo'
}

/**
 * Builds the list of earned collector cards from courses the learner has finished.
 * Collector cards are strictly accolades earned by completing courses; they never open lessons.
 */
export function buildEarnedCollectorCards(
  courses: readonly EarnedCardInput[],
  options?: { includeDemoAccolades?: boolean },
): SceneMeta[] {
  const seen = new Set<SceneId>()
  const earned: SceneMeta[] = []

  const finishedCourses = courses.filter(c => c.finished)
  for (let i = 0; i < finishedCourses.length; i += 1) {
    const course = finishedCourses[i]!
    const mappedId = COURSE_TO_SCENE[course.id]
    const base = mappedId ? SCENE_BY_ID.get(mappedId) : ALL_SCENES[i % ALL_SCENES.length]
    if (!base || seen.has(base.id)) continue
    seen.add(base.id)
    earned.push({
      ...base,
      title: course.name,
      defaultHue: course.hue,
      unlocked: true,
      edition: base.edition ?? editionForIndex(earned.length),
      earnedDate: base.earnedDate.startsWith('Complete') ? 'Earned Dec 2026' : base.earnedDate,
    })
  }

  // In the demo account with classes, give the learner a rich handful of earned accolades to spin and flip.
  if (options?.includeDemoAccolades && earned.length < 4) {
    const demoOrder: readonly SceneId[] = [
      'orbits-and-gravity',
      'perpendicular-lines',
      'counting-arrangements',
      'modular-clocks',
      'lines-and-slope',
    ]
    for (const id of demoOrder) {
      if (earned.length >= 5) break
      if (seen.has(id)) continue
      const meta = SCENE_BY_ID.get(id)
      if (!meta) continue
      seen.add(id)
      earned.push({
        ...meta,
        unlocked: true,
        earnedDate: meta.earnedDate.startsWith('Complete') ? 'Earned Dec 2026' : meta.earnedDate,
      })
    }
  }

  return earned
}

/** Tracks the site's live data-theme attribute so pixel-art canvases match light and dark mode immediately. */
export function useSiteDarkTheme(): boolean {
  const read = () =>
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'

  const [dark, setDark] = useState<boolean>(read)

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
    setDark(read())
    const observer = new MutationObserver(() => setDark(read()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  return dark
}
