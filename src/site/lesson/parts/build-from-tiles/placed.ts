// Which side of the picture beside it a placed piece names. The piece and the side then have one colour.
import type { PageDoc } from '@syntax-platform/course'
import { numberIn } from '@syntax-platform/course'
import { says, shapeOf, type BuildFromTilesInput } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import type { Placed } from '../plot/PlotPage'
import { isOver } from './line-breaks'

const SIDES = ['orange', 'blue', 'green'] as const
export type Side = (typeof SIDES)[number]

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

/** The colour of the side that a piece names in a space: by its place in a fraction, by the length written on a side, or,
 *  after the last equals sign, by the letter of the side that is worked out. */
export function sidesOf({ line, finds }: Pick<BuildFromTilesInput, 'line' | 'finds'>, before: PageDoc['before']): (at: number, text: string) => Side | undefined {
  const { fixed, spaces } = shapeOf(line)
  const drawn = (before ?? []).flatMap(part => ('plot' in part ? (part.plot.shapes ?? []) : [])).flatMap(one => {
    const side = SIDES.find(color => color === one.color)
    return one.shape === 'segment' && one.label && side ? [{ label: one.label, side }] : []
  })
  const found = finds && fixed[spaces] === '' && fixed[spaces - 1] === '=' ? drawn.find(one => one.label === finds)?.side : undefined
  return (at, text) => inFraction(fixed, at) ?? (found && at === spaces - 1 ? found : drawn.find(({ label }) => numberIn(label) !== null && numberIn(label) === numberIn(text))?.side)
}
