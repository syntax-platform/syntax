/**
 * The pictures behind Syntax, one for each day of the week. They are the work of pixel artists, in the layers the artists
 * drew them in, so that parts can move; THIRD-PARTY-NOTICES.md says whose each is. All numbers are art pixels.
 */
const files = import.meta.glob<string>('./art/*.webp', { query: '?url', import: 'default', eager: true })

/** `drift` goes round for ever, `pass` comes by from the right, `blink` dims and lights, `sway` rises a little and sinks. */
type Move = 'drift' | 'pass' | 'blink' | 'sway'

export interface Layer {
  url: string
  x: number
  y: number
  w: number
  h: number
  move?: Move
  /** Seconds one round takes, and how many of them are over when Syntax opens. */
  every?: number
  since?: number
}

export interface Scene {
  w: number
  h: number
  /** The colour there is before the picture. */
  back: string
  /** What stands in the middle of the window, and of a phone. */
  middle: readonly [x: number, y: number]
  inHand: readonly [x: number, y: number]
  layers: readonly Layer[]
}

type Size = readonly [w: number, h: number]
const at = (art: string, x: number, y: number, [w, h]: Size, move?: Move, every?: number, since?: number): Layer => ({ url: files[`./art/${art}.webp`]!, x, y, w, h, move, every, since })

const WARPED: Size = [272, 160]
const LARGE: Size = [102, 82], MIDDLE: Size = [72, 58], SMALL: Size = [54, 44], TINY: Size = [30, 24]

/** Ansimuz, Warped Space Shooter. */
const star: Scene = {
  w: 340, h: 160, back: '#01021a', middle: [170, 80], inHand: [84, 80],
  layers: [
    at('star-back', -42, 0, WARPED, 'drift', 0),
    at('star-stars', 0, 0, WARPED, 'drift', 240),
    at('star-planet', 34, 0, WARPED),
    ...[7, 26, 61, 78].map((since, i) => at('star-pebble', 0, i % 2 ? 1 : -4, [14, 13], 'pass', 100, since)),
    at('star-pebble', 0, 34, [14, 13], 'pass', 70, 40),
    at('star-rock', 0, 104, [35, 37], 'pass', 48, 9),
  ],
}

/** Ansimuz, Space Background. */
const rings: Scene = {
  w: 272, h: 160, back: '#12060f', middle: [136, 80], inHand: [72, 80],
  layers: [
    at('rings-back', 0, 0, WARPED),
    at('rings-stars', 0, 0, WARPED, 'drift', 160),
    at('rings-far', 0, 0, WARPED, 'drift', 420),
    at('rings-big', 166, 34, [88, 87], 'sway', 34),
    at('rings-ring', 46, 22, [51, 115], 'sway', 26, 13),
  ],
}

/** Emcee Flesher, Space Junkyard: "the planet backdrop remains static and the asteroids drift across it". */
const giant = (colour: 'green' | 'ice' | 'gold'): Scene => ({
  w: 384, h: 320, back: '#000', middle: [192, 124], inHand: [192, 160],
  layers: [
    at(`giant-${colour}`, 0, 0, [384, 320]),
    // Along the top, so that there is always one in the bar.
    ...[4, 34, 67, 95].map((since, i) => at('rock-tiny', 0, i % 2 ? 9 : 3, TINY, 'pass', 120, since)),
    at('rock-tiny', 0, 78, TINY, 'pass', 90, 30),
    at('rock-small', 0, 44, SMALL, 'pass', 74, 58),
    at('rock-middle', 0, 116, MIDDLE, 'pass', 58, 10),
    at('rock-large', 0, 176, LARGE, 'pass', 46, 32),
  ],
})

/** Emcee Flesher, Cethiel's Desert as a 16-bit space background. */
const desert: Scene = {
  w: 410, h: 372, back: '#120214', middle: [205, 186], inHand: [296, 180],
  layers: [
    at('desert-sky', 0, 0, [410, 372]),
    at('rock-tiny', 0, 62, TINY, 'pass', 80, 60),
    at('desert-planet', 0, 0, [410, 480], 'sway', 60),
    at('desert-ground', 0, 200, [410, 172]),
  ],
}

/** CraftPix.net, Moon and Sea. */
const sea: Scene = {
  w: 576, h: 324, back: '#111a33', middle: [246, 162], inHand: [316, 162],
  layers: [
    at('sea-back', 0, 0, [576, 324]),
    at('sea-moon', 0, 0, [576, 160]),
    at('sea-clouds', 0, 0, [576, 240], 'drift', 300),
    at('sea-glint', 0, 0, [576, 324], 'blink', 5),
  ],
}

/** Sunday first, as `Date` counts them. */
export const SCENES = [sea, star, giant('green'), rings, desert, giant('gold'), giant('ice')] as const

export const todaysScene = (): Scene => SCENES[new Date().getDay()]!

/** Every layer of today's picture has arrived, so that it is never seen without its ground or its planet. */
export const sceneArrived = (): Promise<unknown> =>
  Promise.allSettled([...new Set(todaysScene().layers.map(layer => layer.url))].map(url => {
    const image = new Image()
    image.src = url
    return image.decode?.()
  }))
