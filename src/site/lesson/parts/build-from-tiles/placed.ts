// What stands on the top and at the bottom of a fraction the learner builds, for the picture beside it to show which sides they are.
import type { PageDoc } from '@syntax-platform/course'
import { says, shapeOf, type BuildFromTilesInput } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import type { Placed } from '../plot/PlotPage'
import { isOver } from './line-breaks'

const PLACES = ['orange', 'blue'] as const
export function placedIn({ kind, input }: PageDoc, value: unknown): Placed | undefined {
  const { spaces } = (value ?? {}) as { spaces?: readonly (string | null)[] }
  if (kind !== 'build-from-tiles' || !spaces) return
  const { fixed } = shapeOf((input as BuildFromTilesInput).line)
  return spaces.flatMap((id, i) => {
    const place = isOver(fixed, i) ? 0 : isOver(fixed, i - 1) ? 1 : null
    const text = id && place !== null ? says(input as BuildFromTilesInput, id) : null
    return text && place !== null ? [{ says: text, color: PLACES[place] }] : []
  })
}
