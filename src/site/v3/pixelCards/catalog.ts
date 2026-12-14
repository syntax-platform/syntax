import type { SyntaxHue } from './palette'
import type { CardEdition, SceneId } from './scenes'

/**
 * Curated Course Visual & School Emblem Catalog.
 * Designed as a clean, declarative registry so authors and future MCP tools
 * can select cohesive, verified pixel scenes, colour ramps, and school crests
 * without inventing inconsistent artwork.
 */
export type SubjectDomain =
  | 'Mathematics'
  | 'Geometry'
  | 'Physics'
  | 'Astronomy'
  | 'Acoustics'
  | 'Computing'
  | 'Statistics'
  | 'Optics'

export type SchoolCrestId = 'compass' | 'prism' | 'circuit' | 'orbit'

export interface CourseVisualPreset {
  sceneId: SceneId
  domain: SubjectDomain
  keywords: readonly string[]
  recommendedHues: readonly SyntaxHue[]
  defaultEdition: CardEdition
  crest: SchoolCrestId
}

export const COURSE_VISUAL_CATALOG: readonly CourseVisualPreset[] = [
  {
    sceneId: 'unit-circle',
    domain: 'Mathematics',
    keywords: ['trigonometry', 'trig', 'sine', 'cosine', 'angles', 'unit circle', 'radians'],
    recommendedHues: ['blue', 'sky', 'teal'],
    defaultEdition: 'holo',
    crest: 'compass',
  },
  {
    sceneId: 'lines-and-slope',
    domain: 'Mathematics',
    keywords: ['algebra', 'linear', 'slope', 'graphs', 'intercept', 'rate'],
    recommendedHues: ['blue', 'sky', 'indigo'],
    defaultEdition: 'holo',
    crest: 'compass',
  },
  {
    sceneId: 'perpendicular-lines',
    domain: 'Geometry',
    keywords: ['angles', 'orthogonal', 'right angle', 'planes', 'proof'],
    recommendedHues: ['sky', 'blue', 'teal'],
    defaultEdition: 'cosmos',
    crest: 'compass',
  },
  {
    sceneId: 'orbits-and-gravity',
    domain: 'Astronomy',
    keywords: ['gravity', 'space', 'kepler', 'planets', 'astrophysics', 'ellipses'],
    recommendedHues: ['teal', 'indigo', 'violet'],
    defaultEdition: 'gold',
    crest: 'orbit',
  },
  {
    sceneId: 'patterns-in-sound',
    domain: 'Acoustics',
    keywords: ['waves', 'harmonics', 'music', 'frequency', 'resonance'],
    recommendedHues: ['coral', 'rose', 'amber'],
    defaultEdition: 'cosmos',
    crest: 'prism',
  },
  {
    sceneId: 'boolean-circuits',
    domain: 'Computing',
    keywords: ['logic', 'gates', 'binary', 'hardware', 'digital'],
    recommendedHues: ['indigo', 'violet', 'blue'],
    defaultEdition: 'holo',
    crest: 'circuit',
  },
  {
    sceneId: 'springs-and-pendulums',
    domain: 'Physics',
    keywords: ['oscillation', 'mechanics', 'energy', 'harmonic', 'motion'],
    recommendedHues: ['emerald', 'green', 'teal'],
    defaultEdition: 'holo',
    crest: 'prism',
  },
  {
    sceneId: 'counting-arrangements',
    domain: 'Mathematics',
    keywords: ['combinatorics', 'probability', 'permutations', 'factorials'],
    recommendedHues: ['orange', 'amber', 'coral'],
    defaultEdition: 'holo',
    crest: 'compass',
  },
  {
    sceneId: 'modular-clocks',
    domain: 'Computing',
    keywords: ['number theory', 'modulo', 'cryptography', 'cycles'],
    recommendedHues: ['violet', 'indigo', 'plum'],
    defaultEdition: 'cosmos',
    crest: 'circuit',
  },
  {
    sceneId: 'sorting-and-order',
    domain: 'Computing',
    keywords: ['algorithms', 'data structures', 'sorting', 'complexity'],
    recommendedHues: ['green', 'emerald', 'teal'],
    defaultEdition: 'holo',
    crest: 'circuit',
  },
  {
    sceneId: 'charts-that-tell-truth',
    domain: 'Statistics',
    keywords: ['data', 'distributions', 'charts', 'inference', 'analysis'],
    recommendedHues: ['amber', 'orange', 'blue'],
    defaultEdition: 'holo',
    crest: 'compass',
  },
  {
    sceneId: 'light-and-prisms',
    domain: 'Optics',
    keywords: ['refraction', 'spectrum', 'wavelength', 'lenses', 'photons'],
    recommendedHues: ['rose', 'plum', 'violet'],
    defaultEdition: 'gold',
    crest: 'prism',
  },
  {
    sceneId: 'parabolas-and-curves',
    domain: 'Mathematics',
    keywords: ['quadratics', 'calculus', 'curves', 'trajectories', 'focus'],
    recommendedHues: ['plum', 'rose', 'indigo'],
    defaultEdition: 'holo',
    crest: 'compass',
  },
] as const

export function findPresetByKeyword(query: string): CourseVisualPreset {
  const q = query.trim().toLowerCase()
  const hit = COURSE_VISUAL_CATALOG.find(
    p =>
      p.domain.toLowerCase().includes(q) ||
      p.sceneId.includes(q) ||
      p.keywords.some(k => k.includes(q)),
  )
  return hit ?? COURSE_VISUAL_CATALOG[0]!
}
