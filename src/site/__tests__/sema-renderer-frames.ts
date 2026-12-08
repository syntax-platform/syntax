import {
  BotEngine,
  DEMI_VIEWBOX,
  RAYON_BOULE,
  SEMA_EXPRESSIONS,
  resolveExpression,
  resolveShapeRadii,
  resolveTailProfile,
} from '../sema/bloub'
import type { PixelSemaVariant } from '../sema/pixel/PixelSema'
import type { Extras, RigFrame, View } from '../sema/pixel/renderer'

export const SEMA_RENDER_SIZES = [24, 32, 48, 64, 96, 128, 220, 840] as const
export const SEMA_RENDER_VARIANTS: readonly PixelSemaVariant[] = ['full', 'face']

const STRETCH_PRESETS = [
  { headX: 0, headY: 0, angle: 0, stretch: 1, pokeX: 1, pokeY: 1 },
  { headX: 12, headY: -8, angle: -0.58, stretch: 1.09, pokeX: 1.03, pokeY: 0.97 },
  { headX: -18, headY: -14, angle: -2.4, stretch: 1.18, pokeX: 0.96, pokeY: 1.04 },
  { headX: 20, headY: 12, angle: 0.54, stretch: 1.24, pokeX: 1.05, pokeY: 0.95 },
] as const

function chooseArtPixelSize(heightPx: number): number {
  if (heightPx >= 260) return 5
  if (heightPx >= 190) return 4
  if (heightPx >= 135) return 3
  return 2
}

export function makeSemaFrames(size: number, variant: PixelSemaVariant): { rig: RigFrame; extras: Extras; view: View }[] {
  const isFace = variant === 'face'
  const stageHeight = isFace ? size : Math.round(size * 1.28)
  const scale = isFace ? Math.max(16, size - 4) * 0.43 / RAYON_BOULE : stageHeight / 456
  const view: View = {
    ox: isFace ? size / 2 : DEMI_VIEWBOX * scale,
    oy: isFace ? size / 2 : 130 * scale,
    scale,
    px: chooseArtPixelSize(stageHeight),
    dpr: 2,
    left: 0.25,
    top: 0.75,
  }

  return SEMA_EXPRESSIONS.slice(0, 8).flatMap((expr, i) => {
    const mood = expr.id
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
    const preset = STRETCH_PRESETS[i % STRETCH_PRESETS.length]!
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
      faceOnly: isFace,
    }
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
