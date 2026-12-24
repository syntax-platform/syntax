import { describe, expect, it } from 'vitest'
import { aimAt, at, FASTEST, SCENES, start, type Shape } from './world'

describe.each<Shape>(['wide', 'narrow'])('a throw on a %s screen', shape => {
  const scene = SCENES[shape]
  const from = start(scene)

  it('goes through what it is aimed at, falling the whole way', () => {
    for (const to of [{ x: 0, up: scene.crest + 20 }, { x: scene.seat + 30, up: scene.crest + 45 }]) {
      const thrown = aimAt(from, to, FASTEST * 0.8)
      const t = (to.x - from.x) / (Math.cos(thrown.angle) * thrown.speed)
      expect(at(from, thrown, t).up).toBeCloseTo(to.up, 6)
    }
  })

  it('can reach over everything on the hill', () => {
    expect(FASTEST ** 2 / (2 * 430)).toBeGreaterThan(150)
  })
})
