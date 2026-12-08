import { describe, expect, it } from 'vitest'
import {
  SemaIdleCache,
  SemaIdleCycle,
  createIdlePlaybackState,
  playIdleFrame,
  type IdleCycleConfig,
} from '../sema/pixel/idleCache'
import { LitRenderer } from '../sema/pixel/renderer'

interface TestCanvasSink {
  canvas: HTMLCanvasElement
  getPixels(): Uint8ClampedArray | undefined
  readonly drawImageCalls: number
}

function makeDrawableCanvasSink(): TestCanvasSink {
  let pixels: Uint8ClampedArray | undefined
  let drawImageCalls = 0
  let width = 0
  let height = 0

  const context = {
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: (image: ImageData) => {
      pixels = image.data.slice()
    },
    drawImage: (source: unknown) => {
      drawImageCalls++
      const src = source as { __pixels?: () => Uint8ClampedArray | undefined }
      const srcPixels = src.__pixels?.()
      if (srcPixels) {
        pixels = srcPixels.slice()
      }
    },
    clearRect: () => {
      if (pixels) pixels.fill(0)
    },
  }

  const canvas = {
    get width() {
      return width
    },
    set width(v: number) {
      width = v
      pixels = v > 0 && height > 0 ? new Uint8ClampedArray(v * height * 4) : undefined
    },
    get height() {
      return height
    },
    set height(v: number) {
      height = v
      pixels = width > 0 && v > 0 ? new Uint8ClampedArray(width * v * 4) : undefined
    },
    style: { width: '', height: '', transform: '' },
    getContext: () => context,
    __pixels: () => pixels,
  }

  return {
    canvas: canvas as unknown as HTMLCanvasElement,
    getPixels: () => pixels,
    get drawImageCalls() {
      return drawImageCalls
    },
  }
}

const TEST_CYCLES: { label: string; config: IdleCycleConfig }[] = [
  {
    label: '88px HomeSema light',
    config: {
      size: 88,
      variant: 'full',
      showTail: true,
      expression: 'attentive',
      shape: 'classic',
      tail: 'original',
      skin: 'blueberry',
      dark: false,
      lookAt: { x: 0.22, y: 0.28 },
    },
  },
  {
    label: '52px LeadSema light',
    config: {
      size: 52,
      variant: 'full',
      showTail: true,
      expression: 'attentive',
      shape: 'classic',
      tail: 'original',
      skin: 'blueberry',
      dark: false,
      lookAt: { x: -0.22, y: -0.08 },
    },
  },
  {
    label: '64px HomeSema phone dark',
    config: {
      size: 64,
      variant: 'full',
      showTail: true,
      expression: 'attentive',
      shape: 'classic',
      tail: 'original',
      skin: 'blueberry',
      dark: true,
      lookAt: { x: 0.22, y: 0.28 },
    },
  },
  {
    label: '42px face avatar light',
    config: {
      size: 42,
      variant: 'face',
      showTail: false,
      expression: 'neutral',
      shape: 'classic',
      tail: 'original',
      skin: 'ink',
      dark: false,
      lookAt: null,
    },
  },
  {
    label: '128px hero dark',
    config: {
      size: 128,
      variant: 'full',
      showTail: true,
      expression: 'happy',
      shape: 'classic',
      tail: 'original',
      skin: 'cream',
      dark: true,
      lookAt: { x: 0.14, y: 0.08 },
    },
  },
]

describe('Sema idle cycle cache', () => {
  for (const { label, config } of TEST_CYCLES) {
    it(`plays back pixel-identical frames to live rendering for ${label}`, () => {
      const cycle = new SemaIdleCycle(config, {
        createCanvas: () => makeDrawableCanvasSink().canvas,
      })

      while (!cycle.complete) {
        cycle.captureNextFrame()
      }
      expect(cycle.frames.length).toBe(cycle.frameCount)
      expect(cycle.bytes).toBeGreaterThan(0)

      // Build live renderer outputs for the full cycle and compare a sample of frames
      // including frame 0, blink window (~0.4s into cycle since tStart=1.0 and blink=1.4),
      // mid-cycle, and the final frame, with non-zero viewport origin and 2x DPR.
      const liveGround = makeDrawableCanvasSink()
      const liveHook = makeDrawableCanvasSink()
      const liveHead = makeDrawableCanvasSink()
      const liveRenderer = new LitRenderer(liveGround.canvas, liveHook.canvas, liveHead.canvas)
      for (let i = 0; i < 24; i++) {
        liveRenderer.face.step(config.expression, 0.04, { x: 0, y: 0, amount: 0 }, 1, 0, 0.25)
      }

      const cachedGround = makeDrawableCanvasSink()
      const cachedHook = makeDrawableCanvasSink()
      const cachedHead = makeDrawableCanvasSink()
      const playbackState = createIdlePlaybackState()

      const { warmupTails, frames: liveInputs } = cycle.buildLiveFrameInputs(cycle.frameCount - 1)
      for (const tailPose of warmupTails) {
        liveRenderer.tail.push({ ...tailPose })
      }
      const blinkIdx = Math.min(cycle.frameCount - 1, Math.round(0.45 / cycle.stepSec))
      const sampleIndices = new Set([
        0,
        1,
        Math.max(0, blinkIdx - 1),
        blinkIdx,
        Math.min(cycle.frameCount - 1, blinkIdx + 1),
        Math.floor(cycle.frameCount * 0.35),
        Math.floor(cycle.frameCount * 0.7),
        cycle.frameCount - 1,
      ])

      const playbackViewOffset = { dpr: 2, left: 17.25, top: 43.75 }

      for (let i = 0; i < cycle.frameCount; i++) {
        const input = liveInputs[i]!
        const view = { ...input.view, ...playbackViewOffset }
        liveRenderer.draw(
          input.rig,
          {
            skin: config.skin,
            face: null,
            lid: 0,
            flick: 0,
            grab: { x: 0, y: 0 },
            dark: config.dark,
            tier: cycle.tier,
            variant: config.variant,
            lookX: input.lookX,
            lookY: input.lookY,
            headTiltX: input.headTiltX,
            headTiltY: input.headTiltY,
          },
          view,
        )

        const cachedFrame = cycle.getFrame(i)!
        playIdleFrame(
          { ground: cachedGround.canvas, hook: cachedHook.canvas, head: cachedHead.canvas },
          cachedFrame,
          playbackState,
          view,
        )

        if (sampleIndices.has(i)) {
          const pairs = [
            ['ground', liveGround, cachedGround],
            ['hook', liveHook, cachedHook],
            ['head', liveHead, cachedHead],
          ] as const

          for (const [layerName, liveSink, cachedSink] of pairs) {
            expect(cachedSink.canvas.width, `${label} frame ${i} ${layerName} width`).toBe(liveSink.canvas.width)
            expect(cachedSink.canvas.height, `${label} frame ${i} ${layerName} height`).toBe(liveSink.canvas.height)
            expect(cachedSink.canvas.style.width, `${label} frame ${i} ${layerName} css width`).toBe(liveSink.canvas.style.width)
            expect(cachedSink.canvas.style.height, `${label} frame ${i} ${layerName} css height`).toBe(liveSink.canvas.style.height)
            expect(cachedSink.canvas.style.transform, `${label} frame ${i} ${layerName} transform`).toBe(liveSink.canvas.style.transform)
            expect(cachedSink.getPixels(), `${label} frame ${i} ${layerName} pixels`).toEqual(liveSink.getPixels())
          }
        }
      }

      // Deduplication should avoid re-drawing unchanged head bitmaps on most frames.
      expect(cachedHead.drawImageCalls).toBeLessThan(cycle.frameCount * 0.5)
    })
  }

  it('evicts least-recently-used cycles when exceeding cycle or byte budgets', () => {
    const cache = new SemaIdleCache({
      maxCycles: 2,
      maxBytes: 10 * 1024 * 1024,
      createCanvas: () => makeDrawableCanvasSink().canvas,
    })

    const cfgA = TEST_CYCLES[0]!.config
    const cfgB = TEST_CYCLES[1]!.config
    const cfgC = TEST_CYCLES[2]!.config

    const a = cache.getOrCreate(cfgA)
    a.captureNextFrame()
    const b = cache.getOrCreate(cfgB)
    b.captureNextFrame()
    expect(cache.size).toBe(2)

    // Touch A so B becomes least-recently-used.
    expect(cache.get(cfgA)).toBe(a)

    const c = cache.getOrCreate(cfgC)
    c.captureNextFrame()
    expect(cache.size).toBe(2)
    expect(cache.get(cfgA)).toBe(a)
    expect(cache.get(cfgB)).toBeNull()
    expect(cache.get(cfgC)).toBe(c)

    cache.clear()
    expect(cache.size).toBe(0)
    expect(cache.bytes).toBe(0)
  })
})
