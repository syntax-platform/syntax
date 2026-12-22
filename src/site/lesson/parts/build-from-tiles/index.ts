// The kind and its drawing, as one part a lesson can place. This file does not bring the maths
// library with it: a page plays questions that were checked, and worked out, in authoring.ts.
import type { Part } from '../core/view'
import { buildFromTiles } from './declaration'
import type { BuildFromTilesInput, TilesState } from './declaration'
import { TilesView } from './TilesView'

export const buildFromTilesPart: Part<BuildFromTilesInput, TilesState> = { kind: buildFromTiles, View: TilesView }
export { buildFromTiles, BuildFromTilesInput, tileId } from './declaration'
export type { TilesState } from './declaration'

