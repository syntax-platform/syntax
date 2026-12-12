import { balanceScene } from './balance'
import { dieScene } from './die'
import { guitarScene } from './guitar'
import { knightScene } from './knight'
import { lensScene } from './lens'
import { orbitScene } from './orbit'
import { pendulumScene } from './pendulum'
import { treeScene } from './tree'
import type { PixelScene } from '../pixels'

export const SCENES: readonly PixelScene[] = [
  pendulumScene,
  guitarScene,
  knightScene,
  lensScene,
  balanceScene,
  dieScene,
  orbitScene,
  treeScene,
]

const BY_ID = new Map(SCENES.map(scene => [scene.id, scene]))

export function sceneById(id: string): PixelScene | null {
  return BY_ID.get(id) ?? null
}
