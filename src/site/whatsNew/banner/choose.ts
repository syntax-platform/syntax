/**
 * The banner of a version: which one it gets, and what may be written about it (docs/running/releases.md). Every version
 * has one, made from its number, so it is always the same and never needs any work. An entry in updates.json may choose
 * any part of it instead. No picture is imported here, so the app, the website and `npm run whats-new` all ask this file.
 */
type Spot = readonly [x: number, y: number]

/**
 * Where a banner can look: a picture of space/scenes.ts, the spot in the middle of a banner, and the spot in the
 * middle of a sign (VersionSign.tsx), which is so small that what it shows has to stand right there. All in art pixels.
 */
export const PLACES = {
  'sea-moon': ['sea', [318, 96], [308, 100]],
  'sea-shore': ['sea', [330, 226], [330, 242]],
  'sea-clouds': ['sea', [252, 142], [222, 84]],
  'sea-storm': ['sea', [470, 96], [384, 62]],
  'desert-arch': ['desert', [236, 246], [232, 240]],
  'desert-planet': ['desert', [300, 150], [268, 118]],
  'desert-sun': ['desert', [84, 236], [36, 229]],
  'desert-ring': ['desert', [350, 86], [374, 56]],
  'gold-crown': ['gold', [192, 92], [282, 118]],
  'gold-dawn': ['gold', [112, 190], [84, 190]],
  'gold-storm': ['gold', [150, 128], [206, 134]],
  'gold-stars': ['gold', [104, 50], [184, 46]],
  'star-light': ['star', [128, 76], [70, 88]],
  'star-edge': ['star', [214, 112], [200, 100]],
  'star-clouds': ['star', [84, 40], [120, 76]],
  'green-crown': ['green', [192, 92], [282, 118]],
  'green-dawn': ['green', [112, 190], [84, 190]],
  'green-storm': ['green', [150, 128], [206, 134]],
  'green-stars': ['green', [104, 50], [184, 46]],
  'rings-far': ['rings', [80, 124], [62, 104]],
  'rings-planet': ['rings', [204, 126], [200, 100]],
  'rings-dust': ['rings', [140, 104], [84, 34]],
  'ice-crown': ['ice', [192, 92], [282, 118]],
  'ice-dawn': ['ice', [112, 190], [84, 190]],
  'ice-storm': ['ice', [150, 128], [206, 134]],
  'ice-stars': ['ice', [104, 50], [184, 46]],
} as const satisfies Record<string, readonly [SceneName, banner: Spot, sign: Spot]>

/** In an order in which each looks unlike the one before it. */
const SCENE_NAMES = ['desert', 'sea', 'gold', 'star', 'green', 'rings', 'ice'] as const
export type SceneName = (typeof SCENE_NAMES)[number]
export type Place = keyof typeof PLACES

/** What passes before the place: nothing, or the asteroids that Emcee Flesher drew. */
const MOODS = ['calm', 'rocks'] as const
export type Mood = (typeof MOODS)[number]

const PLACES_OF = SCENE_NAMES.map(scene => (Object.keys(PLACES) as Place[]).filter(place => PLACES[place][0] === scene))

export interface Banner {
  place: Place
  /** Stands large in the place. */
  word: string
  mood: Mood
}

/** What a banner is made from: an entry of updates.json, or a release nobody wrote about. */
export interface Versioned {
  id: string
  version?: string
  big?: boolean
  banner?: Partial<Banner>
}

/** The numbers of "v0.2.4", of "v0.1", which had no last one yet, and of "v1.0.0-beta.9", whose fourth is which Beta it is. */
const numbersOf = (version = '') => /^v(\d+)\.(\d+)(?:\.(\d+))?(?:-beta\.(\d+)$)?/.exec(version)?.slice(1).map(part => Number(part ?? 0))

/** The version's place in the row of all versions. One without a number is told by its name. */
function stepOf({ id, version }: Versioned): number {
  const numbers = numbersOf(version)
  if (numbers) return numbers[0]! * 5 + numbers[1]! * 4 + numbers[2]! + numbers[3]!
  return [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 5)
}

/** The version as it is written everywhere: "v0.2.28", or "v1.0.0 Beta 9", since every Beta that leads to 1.0.0 has its number. */
export function labelOf({ version = '' }: Versioned): string {
  const [, number, early, count = ''] = /^v(\d+(?:\.\d+)*)(?:-(alpha|beta)\.([\d.]+))?$/.exec(version) ?? []
  if (!number) return ''
  // An Alpha's count starts with its day, and the last part says which one it is.
  return early ? `v${number} ${early === 'beta' ? 'Beta' : 'Alpha'} ${count.split('.').at(-1)}` : `v${number}`
}

/** How people say it: "Beta 30" alone, for every Beta until 1.0 has the same number before it. */
export const shortLabelOf = (one: Versioned): string => labelOf(one).replace(/^v\S+ (?=Beta|Alpha)/, '')

/** What stands on its sign: "29" for a Beta, or "0.2.40". */
export const numberOf = (one: Versioned): string => shortLabelOf(one).replace(/^(?:v|Beta |Alpha )/, '')

/** A new minor or major version, but none of the Betas that lead to it, or one marked `big`. */
export const isBig = (one: Versioned): boolean => one.big === true || /^v\d+\.\d+\.0$/.test(one.version ?? '')

export function bannerOf(one: Versioned): Banner {
  const step = stepOf(one)
  const scene = step % PLACES_OF.length
  const places = PLACES_OF[scene]!
  return {
    place: places[(Math.floor(step / PLACES_OF.length) + scene) % places.length]!,
    word: labelOf(one),
    mood: 'calm',
    ...one.banner,
  }
}

const MOST_LETTERS = 9
const list = (names: readonly string[]) => names.join(', ')

/** Everything wrong with what an entry says about its banner, each in words that say what to write instead. */
export function bannerProblems(one: Versioned): string[] {
  const banner: unknown = one.banner
  const example = '"banner": { "place": "sea-moon", "word": "Graphs", "mood": "rocks" }'
  if (banner === undefined) return isBig(one) ? [`banner: a big version chooses its own, like ${example}.`] : []
  if (typeof banner !== 'object' || banner === null || Array.isArray(banner)) return [`banner: write it like ${example}.`]
  const { place, word, mood, ...others } = banner as Record<string, unknown>
  const problems = Object.keys(others).map(name => `banner.${name}: there is no such thing. A banner has place, word and mood.`)
  if (place === undefined ? isBig(one) : !Object.hasOwn(PLACES, String(place))) problems.push(`banner.place: ${place === undefined ? 'a big version chooses one' : `"${place}" is not a place`}. Choose from ${list(Object.keys(PLACES))}.`)
  if (word === undefined ? isBig(one) : typeof word !== 'string' || !/^[\p{L}\d.!]+$/u.test(word) || word.length > MOST_LETTERS) {
    problems.push(`banner.word: one word of up to ${MOST_LETTERS} letters, such as "Graphs", or the version, such as "v0.3.0".`)
  }
  if (mood !== undefined && !MOODS.includes(mood as Mood)) problems.push(`banner.mood: "${mood}" is not a mood. Choose from ${list(MOODS)}, or leave it out.`)
  return problems
}
