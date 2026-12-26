// The worlds a rover drives on: a sky and the ground that suits it. A page takes its world from its map, so that pages
// differ without anyone asking, and the same lesson always looks the same.
import type { RoadMap } from '@syntax-platform/course'
import type { Sky } from '../stage3d/skies'

export interface World {
  sky: Sky
  /** The ground, where it is dark, where it is pale, and its rocks and stones that shine. */
  soil: string; deep: string; pale: string; rock: string; gem: string
  /** The air round the planet, the light that comes up from the ground, and the shy ones that live on it. */
  air: string; under: string; skin: string; belly: string
  /** On the flat map: the edge of the planet, and the shade beside a road. */
  edge: string; shade: string
}
export const WORLDS: readonly World[] = [
  { sky: 'star', soil: '#e98250', deep: '#c95a3a', pale: '#ffb27c', rock: '#a9543f', gem: '#39d5e0', air: '#7db4ff', under: '#d06a50', skin: '#3fc9b4', belly: '#c9fff0', edge: '#b84c31', shade: '#7c2f20' },
  { sky: 'rings', soil: '#3fa59a', deep: '#2a7f80', pale: '#84d6bd', rock: '#2b6470', gem: '#ffb84d', air: '#ff9db0', under: '#3f9a94', skin: '#ff9a6b', belly: '#fff0d8', edge: '#1f666c', shade: '#123f48' },
  { sky: 'desert', soil: '#8d78d8', deep: '#6a55b8', pale: '#bda9f5', rock: '#54429a', gem: '#5ff0c8', air: '#ff8f7a', under: '#7f69c8', skin: '#ffc35c', belly: '#fff3d0', edge: '#54409c', shade: '#33256b' },
  { sky: 'sea', soil: '#df7f98', deep: '#b9587c', pale: '#ffb5bd', rock: '#8c4468', gem: '#8fe3ff', air: '#8fc6ff', under: '#c96c88', skin: '#6fd3ff', belly: '#eafaff', edge: '#9c4468', shade: '#652a4c' },
]
function ownWorld(map: RoadMap): number {
  const said = map.roads.map(([a, b]) => [a, b].map(place => place.join()).sort().join(map.shut(a, b) ? '/' : '-')).sort().join(' ')
  let sum = 4
  for (const letter of said) sum = (Math.imul(sum, 31) + letter.charCodeAt(0)) >>> 0
  return ((sum ^ (sum >>> 15)) >>> 0) % WORLDS.length
}
/** The world of a map, given the maps of the rovers before it in the lesson: never the one the last rover was on. */
export function worldOf(map: RoadMap, earlier: readonly RoadMap[] = []): World {
  let at = -1
  for (const one of [...earlier, map]) {
    const own = ownWorld(one)
    at = own === at ? (own + 1) % WORLDS.length : own
  }
  return WORLDS[at]!
}
