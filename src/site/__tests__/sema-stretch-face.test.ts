import { describe, expect, it } from 'vitest'
import { BotEngine, DEMI_VIEWBOX, RAYON_BOULE, SEMA_SHAPES, resolveExpression, resolveShapeRadii, resolveTailProfile } from '../sema/bloub'
import { chooseArtPixelSize, type PixelSemaVariant } from '../sema/pixel/PixelSema'
import { LitRenderer, type RigFrame, type View } from '../sema/pixel/renderer'
import { makeSemaCanvasSink } from './sema-renderer-frames'
import { keep } from './sema-face-check'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
// Drag vectors in screen px, as PixelSema reads them from the pointer: the four sides, the corners, and a gentle pull.
const PULLS = [[60, 0], [-60, 0], [0, -60], [0, 60], [45, -45], [-42, 42]] as const
const SIZES = [24, 32, 48, 96, 220] as const
const MOODS = ['scared', 'sad', 'neutral'] as const

/** Mirrors PixelSema's drag: stretch from the pull length, eyes looking along it. */
function dragFrames(size: number, variant: PixelSemaVariant, shape: string, mood: string, [dx, dy]: readonly [number, number]) {
  const face = variant === 'face'
  const stage = face ? size : Math.round(size * 1.28)
  const scale = face ? Math.max(16, size - 4) * 0.43 / RAYON_BOULE : stage / 456
  const view: View = { ox: face ? size / 2 : DEMI_VIEWBOX * scale, oy: face ? size / 2 : 130 * scale, scale, px: chooseArtPixelSize(2 * RAYON_BOULE * scale, 2), dpr: 2, left: 0, top: 0 }
  const mag = Math.hypot(dx, dy), amount = face ? Math.min(0.12, mag * 0.01) : Math.min(0.24, mag * 0.0044)
  const engine = new BotEngine(RAYON_BOULE)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression(mood as never), 0)
  engine.setShape(resolveShapeRadii(shape as never), 0)
  engine.setTail(resolveTailProfile('original'), 0)
  engine.setLook({ yaw: clamp(dx / 44 * 20, -22, 22), pitch: clamp(-dy / 44 * 16, -18, 18), mix: 0.95, spin: 0, wander: 0 }, 0)
  return { view, rig: (clock: number): RigFrame => ({
    f: engine.sample(clock), clock, dt: 1 / 30, headX: dx, headY: dy, angle: Math.atan2(dy, dx), stretch: 1 + amount, pokeX: 1, pokeY: 1,
    expr: mood, dragging: true, reacting: false, speak: 0,
    tail: { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: face ? 0 : 1 },
  }) }
}

const tag0 = (...a: unknown[]) => a.join('/')
const shapeKey = (cells: [number, number][]) => {
  const x0 = Math.min(...cells.map(c => c[0])), y0 = Math.min(...cells.map(c => c[1]))
  return cells.map(([x, y]) => `${x - x0},${y - y0}`).sort().join(' ')
}

describe('stretched Sema keeps the face inside the body', () => {
  for (const variant of ['full', 'face'] as PixelSemaVariant[]) for (const size of SIZES.filter(n => variant === 'full' || n <= 220)) it(`${variant} ${size}px, every head shape and pull`, () => {
    const failures: string[] = []
    // Quick sweep: each head and mood is pulled one of the ways, rotating by size.
    SEMA_SHAPES.forEach(({ id: shape }, a) => MOODS.forEach((mood, b) => PULLS.forEach((pull, c) => {
      if (!keep(PULLS.length, a, b, c, size)) return
      const { view, rig } = dragFrames(size, variant, shape, mood, pull)
      const renderer = new LitRenderer(makeSemaCanvasSink(false).canvas, makeSemaCanvasSink(false).canvas, makeSemaCanvasSink(false).canvas)
      for (let i = 0; i < 14; i++) renderer.draw(rig(0.6 + i / 30), { skin: 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false, faceOnly: variant === 'face' }, view)
      const seat = renderer.lastSeat
      if (seat && size >= 96) expect(seat.margin, tag0(shape, mood, pull)).toBe(2)
      const tag = `${shape}/${mood}/${pull}`
      if (!seat) { failures.push(`${tag}: no stretched face`); return }
      // Heads under 12 art pixels across (a 24px Sema pulled thin) cannot hold the face; there it only has to stay on the body.
      if (seat.dropped && seat.margin > 0) failures.push(`${tag}: ${seat.dropped} face pixels did not fit`)
      const isBody = (x: number, y: number) => x >= 0 && y >= 0 && x < seat.W && y < seat.H && seat.body[y * seat.W + x] === 1
      for (const [x, y] of seat.face) {
        let ok = true
        for (let j = -seat.margin; j <= seat.margin; j++) for (let i = -seat.margin; i <= seat.margin; i++) ok &&= isBody(x + i, y + j)
        if (!ok) { failures.push(`${tag}: face pixel ${x},${y} is within ${seat.margin} of the outline`); break }
      }
      if (seat.eyes.length === 2 && shapeKey(seat.eyes[0]!) !== shapeKey(seat.eyes[1]!)) failures.push(`${tag}: eyes differ`)
    })))
    expect(failures).toEqual([])
  }, 400000)
})
