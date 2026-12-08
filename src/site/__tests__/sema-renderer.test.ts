import { expect, it } from 'vitest'
import { LitRenderer } from '../sema/pixel/renderer'
import { makeSemaCanvasSink, makeSemaFrames, SEMA_RENDER_SIZES, SEMA_RENDER_VARIANTS } from './sema-renderer-frames'

for (const size of SEMA_RENDER_SIZES) {
  for (const variant of SEMA_RENDER_VARIANTS) {
    it(`preserves the ${size}px ${variant} frame pixels and placement`, async () => {
      const sinks = [makeSemaCanvasSink(), makeSemaCanvasSink(), makeSemaCanvasSink()] as const
      const renderer = new LitRenderer(sinks[0].canvas, sinks[1].canvas, sinks[2].canvas)
      const encoder = new TextEncoder()
      const hashes: string[] = []
      for (const { rig, extras, view } of makeSemaFrames(size, variant)) {
        renderer.draw(rig, extras, view)
        const chunks: (Uint8Array | Uint8ClampedArray)[] = []
        for (const { canvas, pixels } of sinks) {
          const { width, height, style } = canvas
          chunks.push(encoder.encode(JSON.stringify([width, height, style.width, style.height, style.transform])))
          if (pixels) chunks.push(pixels)
        }
        const bytes = new Uint8Array(chunks.reduce((length, chunk) => length + chunk.length, 0))
        let offset = 0
        for (const chunk of chunks) {
          bytes.set(chunk, offset)
          offset += chunk.length
        }
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
        hashes.push(Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join(''))
      }
      expect(hashes).toMatchSnapshot()
    })
  }
}

it('returns offscreen masks that callers can change independently of the cached masks', () => {
  const renderer = new LitRenderer(makeSemaCanvasSink().canvas, makeSemaCanvasSink().canvas, makeSemaCanvasSink().canvas)
  const { rig, extras, view } = makeSemaFrames(128, 'face')[0]!
  const frame = renderer.renderHeadArt(rig, extras, view)
  const pristineBody = frame.body.slice()
  const pristineSafeBody = frame.safeBody.slice()
  expect(pristineBody.includes(1)).toBe(true)
  expect(pristineSafeBody.includes(1)).toBe(true)

  frame.body.fill(0)
  frame.safeBody.fill(0)
  const repeated = renderer.renderHeadArt(rig, extras, view)
  expect(repeated.body).toEqual(pristineBody)
  expect(repeated.safeBody).toEqual(pristineSafeBody)
})
