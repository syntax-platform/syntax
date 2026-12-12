// Cost of one renderer.draw per frame at the sizes Sema appears, as PixelSema drives it on Home (a fixed look target,
// the idle drift running, the tail on). Runs only with SEMA_BENCH set: `SEMA_BENCH=1 npx vitest run sema-draw-bench`.
import { describe, expect, it } from 'vitest'
import { BotEngine, RAYON_BOULE, resolveExpression, resolveShapeRadii, resolveTailProfile } from '../sema/bloub'
import { LitRenderer, type Extras, type RigFrame } from '../sema/pixel/renderer'
import { viewFor } from './sema-face-check'
import { makeSemaCanvasSink } from './sema-renderer-frames'

const BENCH = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SEMA_BENCH

function bench(size: number, variant: 'full' | 'face', frames: number) {
  const view = viewFor(size, variant, 2)
  const face = variant === 'face'
  const engine = new BotEngine(RAYON_BOULE)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression('attentive'), 0)
  engine.setShape(resolveShapeRadii('classic'), 0)
  engine.setTail(resolveTailProfile('jenson'), 0)
  const sink = () => makeSemaCanvasSink(false).canvas
  const renderer = new LitRenderer(sink(), sink(), sink())
  const extras: Extras = { skin: 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false, faceOnly: face }
  let total = 0
  for (let i = 0; i < frames; i++) {
    const clock = 1 + i / 60
    if (i % 3 === 0) engine.setLook({ yaw: 7.5, pitch: -7.8, mix: 0.92, spin: 0, wander: 0.12, levelRoll: face ? 1 : 0 }, clock)
    const rig: RigFrame = {
      f: engine.sample(clock), clock, dt: 1 / 60, headX: 0, headY: 0, angle: 0, stretch: 1, pokeX: 1, pokeY: 1,
      expr: 'attentive', dragging: false, reacting: false, speak: 0,
      tail: { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: face ? 0 : 1 },
    }
    const t0 = performance.now()
    renderer.draw(rig, extras, view)
    if (i >= 60) total += performance.now() - t0
  }
  return total / (frames - 60)
}

describe.runIf(BENCH)('renderer.draw cost', () => {
  it('per frame at 42, 88 and 168 px', () => {
    const rows = ([[42, 'face'], [88, 'full'], [168, 'full']] as const).map(([size, variant]) => {
      bench(size, variant, 120)
      return `${size} px ${variant}: ${bench(size, variant, 660).toFixed(3)} ms`
    })
    // eslint-disable-next-line no-console
    console.info(rows.join('\n'))
    ;(globalThis as { process?: { stdout: { write: (s: string) => void } } }).process?.stdout.write(`BENCH\n${rows.join('\n')}\n`)
    expect(rows).toHaveLength(3)
  }, 300_000)
})
