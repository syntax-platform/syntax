import { BotEngine, DEMI_VIEWBOX, RAYON_BOULE, resolveExpression, resolveShapeRadii, resolveTailProfile } from '../sema/bloub'
import type { Extras, RigFrame, View } from '../sema/pixel/renderer'
import { CORE_MOODS, SEMA_STRETCH_PRESET_LIST, resolveArtPixelSize, selectSemaTier, type SemaVariant } from '../sema/pixel/tiers'

export const SEMA_RENDER_SIZES = [24, 32, 48, 64, 96, 128, 220, 840] as const
export const SEMA_RENDER_VARIANTS = ['full', 'face'] as const

export function makeSemaFrames(size: number, variant: SemaVariant): { rig: RigFrame; extras: Extras; view: View }[] {
  const tier = selectSemaTier(size)
  const isFace = variant === 'face'
  const scale = isFace ? Math.max(16, size - 4) * 0.43 / RAYON_BOULE : Math.round(size * 1.28) / 456
  const view = {
    ox: isFace ? size / 2 : DEMI_VIEWBOX * scale,
    oy: isFace ? size / 2 : 130 * scale,
    scale,
    px: resolveArtPixelSize(size, variant),
    dpr: 2,
    left: 0.25,
    top: 0.75,
  }

  return CORE_MOODS.flatMap((mood, i) => {
    const clock = 0.6 + i / 30
    const yaw = [0, 24, -26, 12][i % 4]!
    const pitch = [0, -18, -12, 23][i % 4]!
    const engine = new BotEngine(RAYON_BOULE)
    engine.setState('idle', 0)
    engine.setExpression(resolveExpression(mood), 0)
    engine.setShape(resolveShapeRadii(i === 7 ? 'squircle' : 'classic'), 0)
    engine.setTail(resolveTailProfile('original'), 0)
    engine.setLook({ yaw, pitch, mix: 1, spin: 0, wander: 0 }, 0)
    const f = engine.sample(clock)
    if (i === 6) {
      f.tintHex = '#00ff00'
      f.bodyAlpha = 0.68
      f.checkDraw = 0.6
      f.notch = { x: 8, y: -55, r: 17 }
      f.notif = { x: 46, y: -67, r: 12 }
    }
    if (i === 7) {
      f.dotsBehind = true
      f.dots.push({ x: -95, y: -65, r: 15, opacity: 0.7 })
    }
    const preset = SEMA_STRETCH_PRESET_LIST[i % SEMA_STRETCH_PRESET_LIST.length]!
    const rig: RigFrame = {
      f,
      clock,
      dt: 1 / 30,
      headX: preset.headX,
      headY: preset.headY,
      angle: preset.angle,
      stretch: preset.stretch,
      pokeX: preset.pokeX,
      pokeY: preset.pokeY,
      expr: mood,
      dragging: i === 4,
      reacting: i === 5,
      speak: i === 3 ? 0.8 : 0,
      tail: { t: clock, yaw, pitch, roll: i * 2, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: isFace ? 0 : i === 6 ? 0.63 : 1 },
    }
    const extras: Extras = {
      skin: ['blueberry', 'ink', 'cream'][i % 3]!,
      face: null,
      lid: i === 1 ? 0.5 : i === 2 ? 0.8 : 0,
      flick: i,
      grab: { x: i * 2, y: -i },
      dark: i % 2 === 1,
      tier,
      variant,
      ...(i % 2 === 0 ? { lookX: i - 2, lookY: 3 - i } : {}),
      headTiltX: i % 3,
      headTiltY: -(i % 2),
    }
    // Hold each pose across frames so evolving expressions and repeated raster inputs are covered.
    return Array.from({ length: 4 }, (_, j) => {
      const time = clock + j / 120
      return { rig: { ...rig, clock: time, tail: { ...rig.tail, t: time } }, extras, view }
    })
  })
}

export function makeSemaCanvasSink(capture = true) {
  let pixels: Uint8ClampedArray | undefined
  const context = {
    createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: (image: ImageData) => {
      if (capture) pixels = image.data.slice()
    },
    clearRect: () => { pixels?.fill(0) },
  }
  const canvas = { width: 0, height: 0, style: { width: '', height: '', transform: '' }, getContext: () => context }
  return { canvas: canvas as unknown as HTMLCanvasElement, get pixels() { return pixels } }
}
