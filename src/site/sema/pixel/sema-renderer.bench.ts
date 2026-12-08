import { bench, describe } from 'vitest'
import { makeSemaCanvasSink, makeSemaFrames, SEMA_RENDER_SIZES, SEMA_RENDER_VARIANTS } from '../../__tests__/sema-renderer-frames'
import { LitRenderer } from './renderer'

// Run with npx vitest bench --run sema-renderer. The mean column is ms per draw.
for (const size of SEMA_RENDER_SIZES) {
  for (const variant of SEMA_RENDER_VARIANTS) {
    describe(`${size}px ${variant}`, () => {
      const frames = makeSemaFrames(size, variant)
      const renderer = new LitRenderer(makeSemaCanvasSink(false).canvas, makeSemaCanvasSink(false).canvas, makeSemaCanvasSink(false).canvas)
      let frame = 0
      bench('draw', () => {
        const { rig, extras, view } = frames[frame % frames.length]!
        renderer.draw(rig, extras, view)
        frame++
      }, { time: 750, warmupTime: 750 })
    })
  }
}
