// Sema's whole face inside the head (S11, owner 2026-12-09: "Sema still has the mouth cut off", across sizes and the capsule
// head). Every head shape at every size Sema is drawn at, in every expression, open, mid-blink and shut, at rest and looking
// around: every eye, mouth and cheek pixel sits inside the head with a whole pixel of head all round it (its eight
// neighbours are head), the mouth is never cut short, and on a smooth edge (the 42 px top bar button) the face also keeps
// clear of the smooth silhouette and its rim. `npm test` runs a rotating share of the combinations (keep() in
// sema-face-check.ts); `npm run test:full` runs them all.
import { describe, expect, it } from 'vitest'
import { BotEngine, RAYON_BOULE, SEMA_EXPRESSIONS, resolveExpression, resolveShapeRadii, resolveTailProfile } from '../sema/bloub'
import { SMOOTH_RIM_CELLS, type Extras, type RigFrame } from '../sema/pixel/renderer'
import { SEMA_SITES } from '../sema/semaSizes'
import { ALL_SHAPES, keep, probeRenderer, viewFor } from './sema-face-check'

export const EVERY_SIZE = SEMA_SITES

/** Looks Sema takes on the site: straight ahead, Home's resting look, following the pointer to its corners, a look target's reach. */
const LOOKS: { yaw: number; pitch: number }[] = [
  { yaw: 0, pitch: 0 }, { yaw: 6.9, pitch: -7.2 }, { yaw: 26, pitch: 21 }, { yaw: -26, pitch: -21 }, { yaw: 33, pitch: -26 }, { yaw: -33, pitch: 26 },
]
const MOODS = SEMA_EXPRESSIONS.map(e => e.id)
const SETTLE = 40

type Cell = [number, number]

/** Why one drawn frame's face is not wholly inside the head, or nothing. */
function faults(renderer: ReturnType<typeof probeRenderer>['renderer'], smooth: boolean): string[] {
  const out: string[] = []
  const b = renderer.lastBody
  if (!b) return ['no body']
  const { W, H, body } = b
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1
  const ring = 1
  const outline = renderer.lastOutline
  if (renderer.faceParts.eyes.length !== 2) out.push('one or both eyes are missing')
  if (!renderer.faceParts.mouth.length) out.push('the mouth is missing')
  const parts: [string, Cell[]][] = [
    ...renderer.faceParts.eyes.map((cells, n) => [`eye ${n}`, cells] as [string, Cell[]]),
    ['mouth', renderer.faceParts.mouth], ['cheek', renderer.cheekCells],
  ]
  for (const [name, cells] of parts) {
    const bad = cells.find(([x, y]) => {
      for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i++) if (!on(x + i, y + j)) return true
      return false
    })
    if (bad) { out.push(`${name} has no pixel of head round ${bad}`); continue }
    if (smooth && outline) {
      const off = cells.find(([x, y]) => !blockInside(outline, x - ring, y - ring, x + 1 + ring, y + 1 + ring, SMOOTH_RIM_CELLS / 2))
      if (off) out.push(`${name} reaches the smooth edge at ${off}`)
    }
  }
  if (renderer.mouthCut) out.push('the mouth is cut short')
  return out
}

/** True when the box x0..x1, y0..y1 (art cells) is inside the polygon with `pad` to spare at its corners and edge midpoints. */
function blockInside(poly: { x: number; y: number }[], x0: number, y0: number, x1: number, y1: number, pad: number) {
  const probes = [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1], [x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]]
  return probes.every(([px, py]) => {
    let inside = false, near = Infinity
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i]!, c = poly[j]!
      if ((a.y > py!) !== (c.y > py!) && px! < (c.x - a.x) * (py! - a.y) / (c.y - a.y) + a.x) inside = !inside
      const ex = c.x - a.x, ey = c.y - a.y, t = Math.max(0, Math.min(1, ((px! - a.x) * ex + (py! - a.y) * ey) / (ex * ex + ey * ey || 1)))
      near = Math.min(near, Math.hypot(px! - a.x - ex * t, py! - a.y - ey * t))
    }
    // A hair of slack: the live outline breathes a little around the rest outline the face is fitted in.
    return inside && near >= pad - .05
  })
}

/**
 * One head at one size in one expression: settles, then for each look settles again and blinks once, checking every frame.
 * Returns the faults found, tagged.
 */
export function marginScene(site: (typeof EVERY_SIZE)[number], shape: (typeof ALL_SHAPES)[number], mood: (typeof MOODS)[number]): string[] {
  const view = viewFor(site.size, site.variant), face = site.variant === 'face'
  const engine = new BotEngine(RAYON_BOULE)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression(mood), 0)
  engine.setShape(resolveShapeRadii(shape), 0)
  engine.setTail(resolveTailProfile('jenson'), 0)
  const { renderer } = probeRenderer()
  const found: string[] = []
  const perLook = 30
  for (let i = 0; i < SETTLE + LOOKS.length * perLook; i++) {
    const clock = 1 + i / 60
    const n = Math.max(0, Math.floor((i - SETTLE) / perLook)), within = (i - SETTLE) - n * perLook
    const look = i < SETTLE ? LOOKS[0]! : LOOKS[n]!
    engine.setLook({ yaw: look.yaw, pitch: look.pitch, mix: 1, spin: 0, wander: 0, levelRoll: face ? 1 : 0 }, clock)
    if (i >= SETTLE && within === 12) engine.blink(clock)
    const rig: RigFrame = {
      f: engine.sample(clock), clock, dt: 1 / 60, headX: 0, headY: 0, angle: 0, stretch: 1, pokeX: 1, pokeY: 1,
      expr: mood, dragging: false, reacting: false, speak: 0,
      tail: { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: face ? 0 : 1 },
    }
    const extras: Extras = { skin: 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false, faceOnly: face, edge: site.edge }
    renderer.draw(rig, extras, view)
    // Checked once the look has had a few frames to arrive (and through the whole blink).
    if (i < SETTLE - 2 || (i >= SETTLE && within < 8)) continue
    for (const f of faults(renderer, site.edge === 'smooth')) found.push(`${site.name} ${site.size} ${site.variant} ${shape} ${mood} look ${look.yaw},${look.pitch} frame ${i}: ${f}`)
  }
  return found
}

/** One share of the sizes; each share has its own test file so they run in parallel. */
export function marginSuite(share: number, shares: number) {
  const sites = EVERY_SIZE.filter((_, s) => s % shares === share)
  describe('Sema keeps its whole face inside the head', () => {
    for (const site of sites) {
      it(`${site.name} (${site.size} px ${site.variant}${site.edge === 'smooth' ? ', smooth edge' : ''}): eyes, mouth and cheeks a pixel inside, mouth never cut`, () => {
        const s = EVERY_SIZE.indexOf(site)
        const found: string[] = []
        ALL_SHAPES.forEach((shape, a) => MOODS.forEach((mood, b) => {
          if (!keep(8, a, b, s)) return
          const [fault] = marginScene(site, shape, mood)
          if (fault) found.push(fault)
        }))
        expect(found).toEqual([])
      }, 600000)
    }
  })
}
