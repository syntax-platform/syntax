// Makes the planet's programs ready on the page before it. A phone that has never seen them takes seconds over them, and
// keeps them once they are made. So a small planet nobody sees is made, one program at a time, and given back.
import { roadMapOf } from '@syntax-platform/course'
import { roomArt } from '../../stage3d/room'
import { skyArt } from '../../stage3d/sky'
import { worldOf } from '../worlds'
import { stageOf } from './stage'

/** Between two programs the page gets its time. */
const rest = (gone: () => boolean) => new Promise<void>((ok, no) => {
  const next = () => (gone() ? no(new Error('Nobody waits for the planet any more.')) : ok())
  if (typeof requestIdleCallback === 'function') requestIdleCallback(next, { timeout: 1000 })
  else setTimeout(next, 200)
})

/** Says whether it came to its end. */
export async function madeAhead(gone: () => boolean): Promise<boolean> {
  const sheet = document.createElement('canvas')
  try {
    const goals = [[1, 0]] as const
    const map = roadMapOf({ roads: [[[0, 0], [1, 0]]], closed: [[[0, 0], [1, 0]]] })
    const world = worldOf(map)
    const [art, room] = await Promise.all([skyArt(world.sky), roomArt()])
    const stage = await stageOf(sheet, { map, goals, world, art, room, width: 64, height: 64, ratio: 1, calm: () => rest(gone) })
    stage.end()
    return true
  } catch {
    sheet.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    return false
  }
}
