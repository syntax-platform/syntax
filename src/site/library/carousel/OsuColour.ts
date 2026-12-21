// Converted from vendor/osu/osu/osu.Game/Graphics/OsuColour.cs and
// vendor/osu/osu/osu.Game/Overlays/OverlayColourProvider.cs (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE).
// Only the colours song select uses are kept. Song select resolves its OverlayColourProvider with the Blue scheme.

/** OverlayColourScheme.Blue. */
const HUE = 200

/** OverlayColourProvider.getColour: a shade of the scheme's hue. */
function getColour(saturation: number, lightness: number): string {
  return `hsl(${HUE} ${saturation * 100}% ${lightness * 100}%)`
}

export const colourProvider = {
  Colour0: getColour(1, 0.8),
  Colour1: getColour(1, 0.7),
  Colour2: getColour(0.8, 0.6),
  Colour3: getColour(0.6, 0.5),
  Colour4: getColour(0.4, 0.3),

  Highlight1: getColour(1, 0.7),
  Content1: getColour(0.4, 1),
  Content2: getColour(0.4, 0.9),
  Light1: getColour(0.4, 0.8),
  Light2: getColour(0.4, 0.75),
  Light3: getColour(0.4, 0.7),
  Light4: getColour(0.4, 0.5),
  Dark1: getColour(0.2, 0.35),
  Dark2: getColour(0.2, 0.3),
  Dark3: getColour(0.2, 0.25),
  Dark4: getColour(0.2, 0.2),
  Dark5: getColour(0.2, 0.15),
  Dark6: getColour(0.2, 0.1),
  Foreground1: getColour(0.1, 0.6),
  Background1: getColour(0.1, 0.4),
  Background2: getColour(0.1, 0.3),
  Background3: getColour(0.1, 0.25),
  Background4: getColour(0.1, 0.2),
  Background5: getColour(0.1, 0.15),
  Background6: getColour(0.1, 0.1),
} as const

/** The same shades as CSS custom properties, set once on song select's root. */
export function colourProviderVars(): Record<string, string> {
  return Object.fromEntries(Object.entries(colourProvider).map(([name, value]) => [`--osu-${name}`, value]))
}

export const Blue = '#66ccff'
export const Lime1 = '#b2ff66'
export const Orange1 = '#ffd966'
export const Red1 = '#ff6666'

export const STAR_DIFFICULTY_DEFINED_COLOUR_CUTOFF = 6.5

export const STAR_DIFFICULTY_SPECTRUM: ReadonlyArray<readonly [number, string]> = [
  [0.1, '#aaaaaa'],
  [0.1, '#4290fb'],
  [1.25, '#4fc0ff'],
  [2.0, '#4fffd5'],
  [2.5, '#7cff4f'],
  [3.3, '#f6f05c'],
  [4.2, '#ff8068'],
  [4.9, '#ff4e6f'],
  [5.8, '#c645b8'],
  [6.7, '#6563de'],
  [7.7, '#18158e'],
  [9.0, '#000000'],
  [10.0, '#000000'],
]

function rgbOf(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** ColourUtils.SampleFromLinearGradient (osu-framework). */
function sampleFromLinearGradient(gradient: ReadonlyArray<readonly [number, string]>, point: number): string {
  if (point < gradient[0]![0]) return gradient[0]![1]
  for (let i = 0; i < gradient.length - 1; i++) {
    const [startPoint, startColour] = gradient[i]!
    const [endPoint, endColour] = gradient[i + 1]!
    if (point >= endPoint) continue
    const amount = (point - startPoint) / (endPoint - startPoint)
    const a = rgbOf(startColour)
    const b = rgbOf(endColour)
    const mix = a.map((value, index) => Math.round(value + (b[index]! - value) * amount))
    return `rgb(${mix[0]} ${mix[1]} ${mix[2]})`
  }
  return gradient.at(-1)![1]
}

/** OsuColour.ForStarDifficulty. */
export function forStarDifficulty(starDifficulty: number): string {
  return sampleFromLinearGradient(STAR_DIFFICULTY_SPECTRUM, Math.round(starDifficulty * 100) / 100)
}

/** OsuColour.ForStarDifficultyText, below the cutoff, which is all Syntax uses. */
export function forStarDifficultyText(starDifficulty: number): string {
  return starDifficulty < STAR_DIFFICULTY_DEFINED_COLOUR_CUTOFF ? 'rgb(0 0 0 / 0.75)' : Orange1
}

/**
 * Syntax's lessons have no star rating. Lesson `index` of `count` takes a place on the same spectrum, from the first
 * lesson's blue to the last one's pink, so a course reads from easy to hard as a set of maps does.
 */
export function starsForLesson(index: number, count: number): number {
  return count <= 1 ? 1.5 : 1.25 + (index / (count - 1)) * (5.8 - 1.25)
}

/** BeatmapOnlineStatus, as where a course stands. */
export type CourseStatus = 'just-made' | 'last-played' | 'in-progress' | 'not-started' | 'finished'

export const STATUS_LABEL: Record<CourseStatus, string> = {
  'just-made': 'Just Made',
  'last-played': 'Last Played',
  'in-progress': 'In Progress',
  'not-started': 'Not Started',
  finished: 'Finished',
}

/**
 * OsuColour.ForBeatmapSetOnlineStatus: Just Made takes Loved's pink, Last Played Qualified's blue, In Progress
 * Pending's yellow, Finished Ranked's green, and Not Started Graveyard's black.
 */
export function forCourseStatus(status: CourseStatus): string {
  switch (status) {
    case 'just-made':
      return '#ff66ab'
    case 'last-played':
      return '#66ccff'
    case 'in-progress':
      return '#ffd966'
    case 'finished':
      return '#b3ff66'
    case 'not-started':
      return '#000000'
  }
}
