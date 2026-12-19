import { expect, it } from 'vitest'
import { BotEngine, DEMI_VIEWBOX, RAYON_BOULE, resolveExpression, resolveShapeRadii, resolveTailProfile } from '../sema/bloub'
import { chooseArtPixelSize } from '../sema/pixel/PixelSema'
import { LitRenderer, type RigFrame } from '../sema/pixel/renderer'
import { makeSemaCanvasSink } from './sema-renderer-frames'

// A Sema sitting still keeps every pixel of its head still until its face changes (a blink). Its body once floated by
// less than an art pixel, and single pixels inside the head flipped on and off several times a second (N119).
for (const shape of ['jenson', 'classic'] as const) {
  it(`a still ${shape} Sema changes no head pixel between face changes`, () => {
    const sinks = [makeSemaCanvasSink(), makeSemaCanvasSink(), makeSemaCanvasSink()] as const
    const renderer = new LitRenderer(sinks[0].canvas, sinks[1].canvas, sinks[2].canvas)
    const engine = new BotEngine(RAYON_BOULE)
    engine.float = false
    engine.setState('idle', 0)
    engine.setExpression(resolveExpression('neutral'), 0)
    engine.setShape(resolveShapeRadii(shape), 0)
    engine.setTail(resolveTailProfile('original'), 0)
    const stageHeight = Math.round(128 * 1.28), scale = stageHeight / 456
    const view = { ox: DEMI_VIEWBOX * scale, oy: 130 * scale, scale, px: chooseArtPixelSize(stageHeight), dpr: 2, left: 0, top: 0 }
    let last: { face: string; pixels: string } | null = null
    let flips = 0
    for (let k = 0; k < 120; k++) {
      const clock = 1 + k / 30
      const f = engine.sample(clock)
      const tail = { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: 1 }
      const rig: RigFrame = { f, clock, dt: 1 / 30, headX: 0, headY: 0, angle: 0, stretch: 1, pokeX: 1, pokeY: 1, expr: 'neutral', dragging: false, reacting: false, speak: 0, tail }
      renderer.draw(rig, { skin: 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false }, view)
      const now = { face: renderer.faceKey, pixels: Array.from(sinks[2].pixels ?? []).join(',') }
      if (last && last.face === now.face && last.pixels !== now.pixels) flips++
      last = now
    }
    expect(flips).toBe(0)
  })
}
