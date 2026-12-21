import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { buildPixelPalette } from './palette'
import { renderPixelScene, type SceneId } from './scenes'
import { PixelStage, PORTRAIT_H, PORTRAIT_W, STAGE_H, STAGE_W } from './stage'

const SCENES: SceneId[] = [
  'unit-circle',
  'lines-and-slope',
  'perpendicular-lines',
  'orbits-and-gravity',
  'patterns-in-sound',
  'boolean-circuits',
  'springs-and-pendulums',
  'counting-arrangements',
  'modular-clocks',
  'sorting-and-order',
  'charts-that-tell-truth',
  'light-and-prisms',
  'parabolas-and-curves',
  'building-blocks',
]

/** Every pixel of every scene, at many moments, in both themes, both shapes, bare and lit by a pointer. */
function scenePixels(scene: SceneId): string {
  const hash = createHash('sha256')
  for (const dark of [false, true]) {
    const pal = buildPixelPalette('blue', dark)
    for (const [w, h] of [[STAGE_W, STAGE_H], [PORTRAIT_W, PORTRAIT_H]] as const) {
      for (const bare of [false, true]) {
        for (const light of [null, { x: 0.6, y: -0.4 }]) {
          const stage = new PixelStage(w, h)
          stage.bare = bare
          stage.setLightOffset(light?.x ?? 0, light?.y ?? 0, Boolean(light))
          for (let i = 0; i < 12; i++) {
            const t = i * 0.73
            renderPixelScene(stage, scene, pal, t, { finished: i % 5 === 0, pointerX: light ? 0.8 : null })
            hash.update(stage.pixels)
          }
        }
      }
    }
  }
  return hash.digest('hex').slice(0, 16)
}

/**
 * The pixel pictures are drawn by hand-tuned code. A change made for speed must leave every pixel as it was: these
 * are the pictures' fingerprints, taken before any such change (plan/blueprints/performance.md).
 */
const EXPECTED: Record<SceneId, string> = {
  'unit-circle': '09a10a11a5224f2b',
  'lines-and-slope': '630126cb2ed3303d',
  'perpendicular-lines': '91d1b1b15e13793f',
  'orbits-and-gravity': '1e32d8f3b49aade4',
  'patterns-in-sound': '27eabd9c4ea19640',
  'boolean-circuits': 'db524df20d66a912',
  'springs-and-pendulums': '5d7396a955265f2b',
  'counting-arrangements': '2836441554da3b0b',
  'modular-clocks': '39f03b7a69e07308',
  'sorting-and-order': '6aa247f4e74bda5f',
  'charts-that-tell-truth': '7fb0c029580f467b',
  'light-and-prisms': '09f8a49536a08297',
  'parabolas-and-curves': 'c4bd912411f93f0f',
  'building-blocks': '1945d07472e5005b',
}

describe('pixel scenes draw exactly the same pixels', () => {
  it.each(SCENES)('%s', scene => {
    expect(scenePixels(scene)).toBe(EXPECTED[scene])
  })
})
