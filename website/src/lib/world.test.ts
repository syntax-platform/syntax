import { describe, expect, it } from 'vitest'
import { groundUp, judge, landing, LANDS, straight, type Shape, type Throw, type WorldId } from './world'

const rad = (d: number) => (d * Math.PI) / 180
const say = (shape: Shape, world: WorldId, thrown: Throw) => judge(LANDS[shape], world, thrown, landing(LANDS[shape], world, thrown), false)
/** The pull that reaches the flag at 45 degrees. */
const good = (shape: Shape, world: WorldId): Throw => {
  for (let power = 0.05; power <= 1; power += 0.002) if (say(shape, world, { angle: rad(45), power }).hit) return { angle: rad(45), power }
  throw new Error(`no throw reaches the flag on ${world}`)
}

describe.each<Shape>(['wide', 'narrow'])('a throw on a %s screen', shape => {
  const land = LANDS[shape]

  it('misses when it is aimed straight at the flag, and says to aim above it', () => {
    expect(say(shape, 'earth', straight(land))).toMatchObject({ hit: false, title: 'Too Short.' })
  })

  it('can reach the flag in every world, more gently where less pulls it down', () => {
    expect(good(shape, 'earth').power).toBeGreaterThan(good(shape, 'mars').power)
    expect(good(shape, 'mars').power).toBeGreaterThan(good(shape, 'moon').power)
  })

  it('goes too far on the Moon with the throw that was right on the Earth', () => {
    expect(say(shape, 'moon', good(shape, 'earth')).title).toBe('Too Far.')
  })

  it('tells a soft, a steep and a backwards throw apart', () => {
    expect(say(shape, 'earth', { angle: rad(45), power: 0.4 }).title).toBe('Too Soft.')
    expect(say(shape, 'earth', { angle: rad(80), power: 0.95 }).title).toBe('Too Steep.')
    expect(say(shape, 'earth', { angle: rad(150), power: 0.5 }).title).toBe('Wrong Way.')
  })

  it('has a flag higher than the slingshot and ground under the whole picture', () => {
    for (let x = -land.w / 2; x < land.w / 2; x++) expect(groundUp(land, x)).toBeGreaterThan(4)
    expect(groundUp(land, land.flag)).toBeGreaterThan(groundUp(land, land.seat))
  })
})
