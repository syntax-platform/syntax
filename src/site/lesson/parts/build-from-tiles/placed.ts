// Which side of the picture beside it a placed piece names. The piece and the side then have one colour.
import type { PageDoc } from '@syntax-platform/course'
import { numberIn } from '@syntax-platform/course'
import { says, shapeOf, type BuildFromTilesInput } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import type { Placed } from '../plot/PlotPage'
import { isOver } from './line-breaks'

const SIDES = ['orange', 'blue', 'green'] as const
export type Side = (typeof SIDES)[number] | 'violet'

/** "x \\approx": what is found is only about equal, because the line uses a number that was rounded. */
export const ABOUT = /\s*\\approx\s*$/

/** The degrees of an angle whose corner and arms stand still. */
function degreesOf(of: readonly unknown[]): number | null {
  const [a, b, c] = of as [number, number][]
  if (!of.every(place => Array.isArray(place) && place.every(Number.isFinite))) return null
  const turn = Math.abs(Math.atan2(a![1] - b![1], a![0] - b![0]) - Math.atan2(c![1] - b![1], c![0] - b![0])) * (180 / Math.PI)
  return Math.min(turn, 360 - turn)
}
const ANGLE = /^(?:\\(?:sin|cos|tan)\s*)?(\d+(?:\.\d+)?)\s*\^\s*\{?\\circ\}?$/

const inFraction = (fixed: readonly string[], i: number): 'orange' | 'blue' | undefined => (isOver(fixed, i) ? 'orange' : isOver(fixed, i - 1) ? 'blue' : undefined)

/** What stands on the top and at the bottom of a fraction the learner builds, for the picture to show which sides they are. */
export function placedIn({ kind, input }: PageDoc, value: unknown): Placed | undefined {
  const { spaces } = (value ?? {}) as { spaces?: readonly (string | null)[] }
  if (kind !== 'build-from-tiles' || !spaces) return
  const { fixed } = shapeOf((input as BuildFromTilesInput).line)
  return spaces.flatMap((id, i) => {
    const color = inFraction(fixed, i)
    const text = id && color ? says(input as BuildFromTilesInput, id) : null
    return text && color ? [{ says: text, color }] : []
  })
}

/** The colour of the part of the picture that a piece names in a space: by its place in a fraction, by the length written
 *  on a side, by the degrees of a violet angle, or, after the last equals sign, by the letter that is worked out. The
 *  place before the first space is that letter itself. */
export function sidesOf({ line, finds }: Pick<BuildFromTilesInput, 'line' | 'finds'>, before: PageDoc['before']): (at: number, text: string) => Side | undefined {
  const { fixed, spaces } = shapeOf(line)
  const shapes = (before ?? []).flatMap(part => ('plot' in part ? (part.plot.shapes ?? []) : []))
  const drawn = shapes.flatMap((one): { label: string; side: Side }[] => {
    const side = SIDES.find(color => color === one.color)
    return one.shape === 'segment' && one.label && side ? [{ label: one.label, side }] : []
  })
  const angles = shapes.filter(one => one.shape === 'angle' && one.color === 'violet')
  const letter = finds?.replace(ABOUT, '')
  const named = letter ? drawn.find(one => one.label === letter)?.side ?? (angles.some(one => one.label === letter) ? 'violet' as const : undefined) : undefined
  const turned = (text: string) => {
    const degrees = Number(ANGLE.exec(text.trim())?.[1] ?? NaN)
    return angles.some(one => (one.label ? parseFloat(one.label) === degrees : Math.abs((degreesOf(one.of) ?? NaN) - degrees) < 0.05))
  }
  const found = finds && fixed[spaces] === '' && fixed[spaces - 1] === '=' ? named : undefined
  return (at, text) => {
    if (at < 0) return named
    const length = numberIn(text)
    return inFraction(fixed, at) ?? (found && at === spaces - 1 ? found : (length !== null ? drawn.find(({ label }) => numberIn(label) === length)?.side : undefined) ?? (turned(text) ? 'violet' : undefined))
  }
}
