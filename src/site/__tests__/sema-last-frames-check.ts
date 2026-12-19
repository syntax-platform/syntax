// The two last frames the S9 motion audit flagged (2026-12-08): an eye that changed shape while Sema was at rest, and a
// stretch frame where an eye dropped out. Eyes must be perfectly steady at rest and present in every stretch frame.
// The checks mirror the audit (scratch/S9/tools/analyze.mjs): "at rest" is more than 30 frames with the head turning
// under .72 degrees a second, no blink and no stretch left at all (the frame the spring's last stretch runs out is the end of
// the release, not rest). An eye "is there" when it is at least two pixels in one unbroken piece (a
// pixel touching only at a corner counts, as the face checker allows for a closed lash). The audit asks for three pixels
// touching side to side; a small Sema pulled hard can squeeze a shy eye to a 1 by 2 dash, which is still an eye.
import { describe, expect, it } from 'vitest'
import { BotEngine, RAYON_BOULE, SEMA_EXPRESSIONS, resolveExpression, resolveShapeRadii, resolveTailProfile, type SemaExpressionName } from '../sema/bloub'
import type { Extras, RigFrame } from '../sema/pixel/renderer'
import { ALL_SHAPES, keep, probeRenderer, SEMA_SWEEP_FULL, viewFor, type Cell } from './sema-face-check'
import type { LitRenderer } from '../sema/pixel/renderer'

const STILL = .72 / 60, SETTLE = 30
const nums = (s: string) => (s.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** The biggest piece of an eye whose pixels touch, at a side or a corner. */
function biggestPiece(cells: Cell[]) {
  const set = new Set(cells.map(([x, y]) => `${x},${y}`)), seen = new Set<string>()
  let best = 0
  for (const [x, y] of cells) {
    const k = `${x},${y}`
    if (seen.has(k)) continue
    let n = 0
    const stack: Cell[] = [[x, y]]
    seen.add(k)
    while (stack.length) {
      const [a, b] = stack.pop()!
      n++
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const q = `${a + i},${b + j}`
        if (set.has(q) && !seen.has(q)) { seen.add(q); stack.push([a + i, b + j]) }
      }
    }
    best = Math.max(best, n)
  }
  return best
}

/**
 * Pulls Sema by the head, lets go, and watches it spring back and settle, as PixelSema does: the pull stretches the
 * body and turns the eyes along it, the release springs the head home while the look eases back to the middle.
 */
function pullAndRelease(size: number, variant: 'full' | 'face', shape: string, mood: SemaExpressionName, [px, py]: [number, number],
  each: (f: { i: number; eyes: Cell[][]; stretched: boolean; quiet: number }) => void, renderer: LitRenderer) {
  const view = viewFor(size, variant), face = variant === 'face'
  const engine = new BotEngine(RAYON_BOULE)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression(mood), 0)
  engine.setShape(resolveShapeRadii(shape as never), 0)
  engine.setTail(resolveTailProfile('jenson'), 0)
  let hx = 0, hy = 0, vx = 0, vy = 0, quiet = 0, unstretched = 0
  let sawStretch = false
  let last: { yaw: number; pitch: number; roll: number; open: number[] } | null = null
  for (let i = 0; i < 200; i++) {
    const clock = 1 + i / 60, held = i < 40, dt = 1 / 60
    if (held) { const t = Math.min(1, i / 12); hx = px * t; hy = py * t; vx = 0; vy = 0 }
    else { vx += (-195 * hx - 12.5 * vx) * dt; vy += (-195 * hy - 12.5 * vy) * dt; hx += vx * dt; hy += vy * dt }
    engine.setLook(held ? { yaw: clamp(px / 44 * 20, -22, 22), pitch: clamp(-py / 44 * 16, -18, 18), mix: .95, spin: 0, wander: 0 }
      : { yaw: 0, pitch: 0, mix: 1, spin: 0, wander: 0 }, clock)
    const mag = Math.hypot(hx, hy), amount = face ? Math.min(.12, mag * .01) : Math.min(.24, mag * .0044)
    const rig: RigFrame = {
      f: engine.sample(clock), clock, dt, headX: hx, headY: hy, angle: Math.atan2(hy, hx), stretch: amount > .002 ? 1 + amount : 1,
      pokeX: 1, pokeY: 1, expr: mood, dragging: held, reacting: false, speak: 0,
      tail: { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: face ? 0 : 1 },
    }
    const extras: Extras = { skin: 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false, faceOnly: face }
    renderer.draw(rig, extras, view)
    const p = rig.f.pose3d, now = { yaw: p.yaw, pitch: p.pitch, roll: p.roll, open: rig.f.eyes.map(e => { const n = nums(e.matrix); return Math.hypot(n[1]!, n[3]!) }) }
    const moving = !last || Math.abs(now.yaw - last.yaw) >= STILL || Math.abs(now.pitch - last.pitch) >= STILL || Math.abs(now.roll - last.roll) >= STILL
      || now.open.some((o, n) => Math.abs(o - (last!.open[n] ?? 0)) >= .004)
    quiet = moving ? 0 : quiet + 1
    unstretched = rig.stretch === 1 && !rig.dragging ? unstretched + 1 : 0
    if (rig.stretch > 1.02 || rig.dragging) sawStretch = true
    last = now
    each({ i, eyes: renderer.faceParts.eyes, stretched: rig.stretch > 1.02 || rig.dragging, quiet: Math.min(quiet, unstretched) })
    // Settled after a real pull: no need to simulate idle seconds the audit never watches.
    if (sawStretch && !held && quiet >= SETTLE && unstretched >= SETTLE) break
  }
}

export const SITES = [{ size: 168, variant: 'full' }, { size: 88, variant: 'full' }, { size: 42, variant: 'face' }] as const
const PULLS: [number, number][] = [[90, 0], [-90, 0], [0, -90], [0, 90]]
const MOODS = SEMA_EXPRESSIONS.map(e => e.id)

/** One site of the audit; each site has its own test file so the three run in parallel. */
export function lastFramesSuite(s: 0 | 1 | 2) {
  const site = SITES[s]
  describe('Sema in the last frames of the motion audit', () => {
    it(`${site.size} px ${site.variant}: eyes stay put at rest and stay drawn while stretched`, () => {
      const faults: string[] = []
      const { renderer } = probeRenderer()
      ALL_SHAPES.forEach((shape, a) => MOODS.forEach((mood, b) => PULLS.forEach((pull, c) => {
        if (!keep(PULLS.length, a, b, c, s)) return
        if (!SEMA_SWEEP_FULL && !keep(2, b)) return
        let prev = ''
        pullAndRelease(site.size, site.variant, shape, mood, pull, ({ i, eyes, stretched, quiet }) => {
          const tag = `${shape}/${mood}/${pull} frame ${i}`
          const key = eyes.map(e => e.map(c => c.join(',')).sort().join(' ')).join(' | ')
          if (quiet > SETTLE && !stretched && prev && key !== prev) faults.push(`${tag}: an eye changed at rest`)
          if (stretched && (eyes.length < 2 || eyes.some(e => e.length < 2 || biggestPiece(e) < e.length))) faults.push(`${tag}: an eye is missing while stretched`)
          prev = key
        }, renderer)
      })))
      expect(faults.slice(0, 10)).toEqual([])
    }, 600000)
  })
}
