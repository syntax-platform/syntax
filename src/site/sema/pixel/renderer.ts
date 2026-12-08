import type { BotFrame } from '../bloub'
import { Art, cleanup, dissolve, pixelLine } from './art'
import {
  FaceRig,
  buildSafeBodyMask,
  placeAndStampFace,
  type FacePlacementResult,
} from './face'
import { apply, bendNormal, clamp, deform, headBasis, invert, smooth, type Deform } from './math'
import { SKINS, addOutline as paintOutline, rimBand, tinted, tone, toneColor, type Skin } from './shade'
import { Tail, tubeAt, type Ball, type TailPose, type TubeHit } from './tail'
import type { SemaRotation } from './turn'
import { TurnRaster } from './turnRaster'
import {
  selectSemaTier,
  type SemaTier,
  type SemaVariant,
} from './tiers'

/** What the build's read only hook reports after every tick of the untouched original rig. */
export interface RigFrame {
  f: BotFrame; clock: number; dt: number
  headX: number; headY: number; angle: number; stretch: number; pokeX: number; pokeY: number
  expr: string; dragging: boolean; reacting: boolean; speak: number
  tail: TailPose & { alpha: number }
}
export interface Extras {
  skin: string
  face: string | null
  lid: number
  flick: number
  grab: { x: number; y: number }
  dark: boolean
  tier?: SemaTier
  variant?: SemaVariant
  /** Quantized integer look offset in art pixels. */
  lookX?: number
  lookY?: number
  /** Subtle head tilt in art pixels (0 on smallest tiers or reduced motion). */
  headTiltX?: number
  headTiltY?: number
  rotation?: SemaRotation
}

export interface HeadArtResult {
  art: Art
  body: Uint8Array
  safeBody: Uint8Array
  ax: number
  ay: number
  headAt: { x: number; y: number }
  face: FacePlacementResult | null
}
export interface View { ox: number; oy: number; scale: number; px: number; dpr: number; left: number; top: number }
type Pt = { x: number; y: number }
const headSpan = (unit: number) => Math.max(20, Math.min(68, Math.ceil(185 / unit)))

class Layer {
  ctx: CanvasRenderingContext2D | null
  private image?: ImageData
  private previous?: Art
  private lastDevX: number | null = null
  private lastDevY: number | null = null
  private lastDpr = 0
  constructor(readonly canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d') }
  private snapDev(valueCss: number, originCss: number, dpr: number, prevDev: number | null): number {
    const rawDev = (valueCss + originCss) * dpr
    if (prevDev === null) return Math.round(rawDev)
    if (rawDev >= prevDev + 0.78 || rawDev <= prevDev - 0.78) return Math.round(rawDev)
    return prevDev
  }
  /** The art keeps one stable pixel pattern; the whole sprite then glides on device pixels. */
  show(art: Art, ax: number, ay: number, x: number, y: number, v: View) {
    if (!this.ctx) return
    if (this.canvas.width !== art.w || this.canvas.height !== art.h) {
      this.canvas.width = art.w
      this.canvas.height = art.h
      this.previous = undefined
    }
    if (!this.image || this.image.width !== art.w || this.image.height !== art.h) {
      this.image = this.ctx.createImageData(art.w, art.h)
    }
    art.put(this.ctx, this.image, this.previous)
    this.previous = art
    this.canvas.style.width = art.w * v.px + 'px'
    this.canvas.style.height = art.h * v.px + 'px'
    if (this.lastDpr !== v.dpr) {
      this.lastDpr = v.dpr
      this.lastDevX = null
      this.lastDevY = null
    }
    const devX = this.snapDev(x - ax * v.px, v.left, v.dpr, this.lastDevX)
    const devY = this.snapDev(y - ay * v.px, v.top, v.dpr, this.lastDevY)
    this.lastDevX = devX
    this.lastDevY = devY
    const tx = devX / v.dpr - v.left
    const ty = devY / v.dpr - v.top
    this.canvas.style.transform = `translate(${tx}px, ${ty}px)`
  }
  clear() {
    if (!this.ctx || !this.previous) return
    this.previous = undefined
    this.lastDevX = null
    this.lastDevY = null
    if (this.canvas.width > 0 && this.canvas.height > 0) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    }
  }
}

const numbers = (s: string) => (s.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number)
const compactCubic = /^(?:-?\d+(?:\.\d+)? ){4}(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)$/

/** Bloub's eye, a little fuller unless it is already large. */
function eyeHeight(path: string) {
  const height = -numbers(path)[8]!
  return height * (1.12 - .36 * smooth(21, 30, height))
}

/** The anchor points of bloub's closed curve. */
function anchors(path: string) {
  // The rig emits compact cubic commands with space-delimited coordinates.
  // Read the endpoints without tokenizing the four control coordinates.
  if (/^M-?\d+(?:\.\d+)? -?\d+(?:\.\d+)?C/.test(path) && path.endsWith('Z')) {
    const cubics = path.slice(0, -1).split('C')
    const points: Pt[] = []
    for (let i = 1; i < cubics.length; i++) {
      const match = compactCubic.exec(cubics[i]!)
      if (!match) break
      points.push({ x: Number(match[1]), y: Number(match[2]) })
    }
    if (points.length === cubics.length - 1) return points
  }
  const n = numbers(path), out: Pt[] = []
  for (let i = 6; i + 1 < n.length; i += 6) out.push({ x: n[i]!, y: n[i + 1]! })
  return out
}

const RADIUS_STEPS = 128
type HeadShape = ReturnType<typeof measureHead>

function measureHead(path: string) {
  const points = anchors(path)
  let cx = 0, cy = 0
  for (const p of points) { cx += p.x / points.length; cy += p.y / points.length }
  const radii = new Float32Array(RADIUS_STEPS)
  let mean = 0, least = Infinity, greatest = 0
  if (points.length > 2) {
    const polar = points.map(p => ({ a: Math.atan2(p.y - cy, p.x - cx), r: Math.hypot(p.x - cx, p.y - cy) })).sort((p, q) => p.a - q.a)
    const first = polar[0]!, last = polar.at(-1)!, turn = Math.PI * 2
    const ring = [{ a: last.a - turn, r: last.r }, ...polar, { a: first.a + turn, r: first.r }]
    for (let i = 0, j = 0; i < RADIUS_STEPS; i++) {
      const a = -Math.PI + i / RADIUS_STEPS * turn
      while (j < ring.length - 2 && ring[j + 1]!.a < a) j++
      const p = ring[j]!, q = ring[j + 1]!
      const radius = p.r + (q.r - p.r) * clamp((a - p.a) / (q.a - p.a || 1))
      radii[i] = radius
      mean += radius / RADIUS_STEPS
      least = Math.min(least, radius)
      greatest = Math.max(greatest, radii[i]!)
    }
  }
  // Leave a rig unit around the largest sampled radius for the bounds checks.
  return { path, points, cx, cy, radii, mean, depth: Math.min(mean, least * 1.25), maxRadius: greatest + 1 }
}

/** Exact raster of the unpainted head. Color, face and placement are applied on each draw. */
class HeadSurface {
  private shape?: HeadShape
  private parameters: number[] = []
  private tones = new Int16Array(0)
  private directions = new Float64Array(0)
  private painted?: {
    skin: Skin
    alpha: number
    outline: boolean
    dark: boolean
    art: Art
    body: Uint8Array
    safeBody: Uint8Array
  }

  raster(shape: HeadShape, r: RigFrame, M: Deform, inv: Deform, unit: number, span: number, tier: SemaTier) {
    const { notch } = r.f
    const drawsBody = r.f.bodyAlpha > .02 && shape.mean > 1
    const parameters = [
      unit, span, inv.a, inv.b, inv.c, inv.d, inv.z, tier.cleanupNeighbors,
      r.tail.alpha, +drawsBody, notch?.x ?? 0, notch?.y ?? 0, notch?.r ?? 0,
    ]
    if (this.shape) {
      const sameExact = this.shape === shape && parameters.every((value, i) => Object.is(value, this.parameters[i]))
      if (sameExact) return this.tones
      // Ignore sub-art-pixel idle breathing jitter so the head silhouette and specular
      // shine stay rock-solid at rest instead of flickering between two pixel shapes.
      const prev = this.parameters
      const sameStruct =
        prev.length === parameters.length &&
        Object.is(parameters[0], prev[0]) && // unit
        Object.is(parameters[1], prev[1]) && // span
        Object.is(parameters[7], prev[7]) && // cleanupNeighbors
        Object.is(parameters[9], prev[9]) && // drawsBody
        Object.is(parameters[10], prev[10]) && // notch.x
        Object.is(parameters[11], prev[11]) && // notch.y
        Object.is(parameters[12], prev[12]) && // notch.r
        Math.abs(parameters[2]! - prev[2]!) < 0.008 &&
        Math.abs(parameters[3]! - prev[3]!) < 0.008 &&
        Math.abs(parameters[4]! - prev[4]!) < 0.008 &&
        Math.abs(parameters[5]! - prev[5]!) < 0.008 &&
        Math.abs(parameters[6]! - prev[6]!) < 0.008 &&
        Math.abs(parameters[8]! - prev[8]!) < 0.01
      if (sameStruct) {
        const tol = unit * 0.35
        let withinTol = true
        const a = this.shape.radii
        const b = shape.radii
        for (let i = 0; i < RADIUS_STEPS; i++) {
          if (Math.abs(a[i]! - b[i]!) > tol) {
            withinTol = false
            break
          }
        }
        if (withinTol) return this.tones
      }
    }
    this.shape = shape
    this.parameters = parameters
    this.painted = undefined

    const W = span * 2
    const size = W * W
    if (this.tones.length !== size) {
      this.tones = new Int16Array(size)
      this.directions = new Float64Array(size * 3)
    }
    const tones = this.tones
    const directions = this.directions
    tones.fill(-1)
    if (!drawsBody) return tones

    const { cx, cy, radii, depth, mean, maxRadius } = shape
    const maxDistance2 = maxRadius ** 2
    const boundX = Math.min(span, Math.ceil(maxRadius * Math.hypot(M.a, M.c) / unit) + 1)
    const boundY = Math.min(span, Math.ceil(maxRadius * Math.hypot(M.b, M.d) / unit) + 1)
    const radius = (x: number, y: number) => {
      const t = (Math.atan2(y, x) / (Math.PI * 2) + .5) * RADIUS_STEPS
      const i = Math.floor(t)
      const lower = radii[i & (RADIUS_STEPS - 1)]!
      const upper = radii[(i + 1) & (RADIUS_STEPS - 1)]!
      return lower + (upper - lower) * (t - i)
    }
    const rho = (x: number, y: number) => (x * x + y * y) / (radius(x, y) ** 2 || 1)
    const glossy = mean > 40
    for (let y = span - boundY; y < span + boundY; y++) {
      const dy = (y + .5 - span) * unit
      for (let x = span - boundX, i = y * W + x; x < span + boundX; x++, i++) {
        const dx = (x + .5 - span) * unit
        // Keep the same arithmetic order as the local coordinates for decorations.
        const localX = cx + inv.a * dx + inv.c * dy
        const localY = cy + inv.b * dx + inv.d * dy
        const X = localX - cx, Y = localY - cy
        const distance2 = X * X + Y * Y
        if (distance2 > maxDistance2) continue
        const R = radius(X, Y), q = distance2 / (R ** 2 || 1)
        if (q >= 1 || (notch && Math.hypot(localX - notch.x, localY - notch.y) < notch.r)) continue
        const z = Math.sqrt(1 - q), h = 1.5
        const slopeX = (rho(X + h, Y) - rho(X - h, Y)) / (2 * h)
        const slopeY = (rho(X, Y + h) - rho(X, Y - h)) / (2 * h)
        const n = bendNormal(inv, [slopeX * depth / 2, slopeY * depth / 2, z])
        tones[i] = tone(n, smooth(.72, 1, n[1]) * .25 * r.tail.alpha, glossy, false)
        const offset = i * 3
        directions[offset] = X / R
        directions[offset + 1] = Y / R
        directions[offset + 2] = z
      }
    }
    cleanup(tones, W, W, tier.cleanupNeighbors)
    rimBand(tones, W, W)
    return tones
  }

  paint(W: number, H: number, skin: Skin, alpha: number, outline: boolean, dark: boolean) {
    const last = this.painted
    if (last?.skin === skin && last.alpha === alpha && last.outline === outline && last.dark === dark) return last
    const art = new Art(W, H)
    const body = new Uint8Array(W * H)
    for (let i = 0; i < this.tones.length; i++) {
      const t = this.tones[i]!
      if (t < 0 || !dissolve(i % W, Math.floor(i / W), alpha)) continue
      body[i] = 1
      art.cells[i] = toneColor(skin, t)
    }
    if (outline) paintOutline(art, this.tones, W, H, skin.ramp, alpha, dark && skin === SKINS.ink ? 1 : 0)
    const safeBody = buildSafeBodyMask(body, W, H)
    this.painted = { skin, alpha, outline, dark, art, body, safeBody }
    return this.painted
  }

  /** Cheeks turn and foreshorten on the head's sphere. */
  isCheek(i: number, basis: ReturnType<typeof headBasis>, blush: number) {
    const offset = i * 3
    const x = this.directions[offset]!, y = this.directions[offset + 1]!, z = this.directions[offset + 2]!
    const { f, right, down } = basis
    if (x * f[0] + y * f[1] + z * f[2] <= 0) return false
    const a = x * right[0] + y * right[1] + z * right[2]
    const b = x * down[0] + y * down[1] + z * down[2]
    const vertical = ((b - .3) / .075) ** 2
    return ((a + .5) / .125) ** 2 + vertical < blush - .04 ||
      ((a - .5) / .125) ** 2 + vertical < blush - .04
  }
}

export class LitRenderer {
  readonly face = new FaceRig()
  readonly tail = new Tail()
  balls: Ball[] = []
  headAt = { x: 0, y: 0 }
  lastFaceResult: FacePlacementResult | null = null
  private ground: Layer
  private hook: Layer
  private head: Layer
  private headBounds = { minX: -100, maxX: 100, bottomY: 100 }
  private headShape?: HeadShape
  private headSurface = new HeadSurface()
  private turnRaster?: TurnRaster
  private turnFace?: Art
  private tailHits = new Uint32Array(0)
  private tailDepths = new Float64Array(0)
  private tailBounds = new Float64Array(0)
  private tailRowBalls: Ball[] = []
  private tailHit: TubeHit = { n: [0, 0, 0], z: 0, s: 0 }
  private eyes: { path: string; height: number }[] = []
  private lastBodyCx: number | null = null
  private lastBodyCy: number | null = null
  private lastHeadGridW = 0
  private dragSquint = false

  constructor(ground: HTMLCanvasElement, hook: HTMLCanvasElement, head: HTMLCanvasElement) {
    this.ground = new Layer(ground)
    this.hook = new Layer(hook)
    this.head = new Layer(head)
  }

  draw(r: RigFrame, e: Extras, v: View) {
    const tier = e.tier ?? selectSemaTier(128)
    const variant: SemaVariant = e.variant ?? 'full'
    const skin = tinted(SKINS[e.skin] ?? SKINS.blueberry!, !!r.f.tintHex)
    const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
    const inv = invert(M)
    const unit = v.px / v.scale // bloub units per art pixel
    this.stepFace(r, e)
    const rotation = e.rotation
    if (rotation && (rotation.yaw % 360 !== 0 || rotation.pitch % 360 !== 0)) {
      this.drawTurn(r, e, v, skin, M, inv, unit, tier, rotation)
      return
    }
    if (variant === 'face') {
      this.balls = []
      this.hook.clear()
      this.ground.clear()
      this.drawHead(r, e, v, skin, M, inv, unit, tier)
      return
    }
    this.tail.push({ ...r.tail })
    this.drawTail(r, e, v, skin, M, inv, unit, tier)
    this.drawHead(r, e, v, skin, M, inv, unit, tier)
    if (tier.showGround) {
      this.drawGround(r, v, M, e.dark)
    } else {
      this.ground.clear()
    }
  }

  /**
   * Render Sema's head and face directly to an offscreen Art grid without
   * writing to DOM canvases. Useful for pixel-grid invariant tests.
   */
  renderHeadArt(r: RigFrame, e: Extras, v: View): HeadArtResult {
    const tier = e.tier ?? selectSemaTier(128)
    const skin = tinted(SKINS[e.skin] ?? SKINS.blueberry!, !!r.f.tintHex)
    const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
    const inv = invert(M)
    const unit = v.px / v.scale
    this.stepFace(r, e)
    const result = this.buildHeadArt(r, e, v, skin, M, inv, unit, tier)
    return { ...result, body: result.body.slice(), safeBody: result.safeBody.slice() }
  }

  private stepFace(r: RigFrame, e: Extras) {
    let maxHeight = 0
    for (let i = 0; i < r.f.eyes.length; i++) {
      const path = r.f.eyes[i]!.d
      let eye = this.eyes[i]
      if (eye?.path !== path) {
        eye = { path, height: eyeHeight(path) }
        this.eyes[i] = eye
      }
      maxHeight = Math.max(maxHeight, eye.height / 100)
    }
    const amount = clamp((r.stretch - 1) / .28)
    const talk = r.speak > 0 ? (.5 + .5 * Math.sin(r.clock * 15) * Math.sin(r.clock * 6.3 + 1)) * r.speak * .3 : 0
    const key = r.dragging && r.stretch >= 1.03 ? (r.stretch >= 1.10 ? 'strain' : 'gasp') : r.reacting ? r.expr : e.face ?? r.expr
    this.face.step(key, r.dt, { x: Math.cos(r.angle), y: Math.sin(r.angle), amount }, r.pokeY, talk, maxHeight)
  }

  private toScreen(r: RigFrame, M: Deform, v: View, x: number, y: number) {
    const p = apply(M, x, y)
    return { x: v.ox + (r.headX + p.x) * v.scale, y: v.oy + (r.headY + p.y) * v.scale }
  }

  /** Adds a crisp 1-art-pixel selective-color outline around a sprite using the skin's own ramp tones. */
  private addOutline(art: Art, tones: Int16Array, W: number, H: number, skin: Skin, alpha: number, dark: boolean) {
    const darkFloor = dark && skin === SKINS.ink ? 1 : 0
    paintOutline(art, tones, W, H, skin.ramp, alpha, darkFloor)
  }

  private drawTail(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number, tier: SemaTier) {
    this.balls = this.tail.balls(e.flick, e.grab, tier.tailMinRadius)
    if (this.tailHits.length < this.balls.length) {
      this.tailHits = new Uint32Array(this.balls.length)
      this.tailDepths = new Float64Array(this.balls.length)
      this.tailBounds = new Float64Array(this.balls.length * 4)
    }
    const root = this.balls[0]!
    const scaleX = Math.hypot(M.a, M.c)
    const scaleY = Math.hypot(M.b, M.d)
    let minAx = -6, maxAx = 6, minAy = -6, maxAy = 6
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i]!
      const p = apply(M, b.x - root.x, b.y - root.y)
      const rx = b.r * scaleX / unit
      const ry = b.r * scaleY / unit
      const px = p.x / unit
      const py = p.y / unit
      if (px - rx < minAx) minAx = px - rx
      if (px + rx > maxAx) maxAx = px + rx
      if (py - ry < minAy) minAy = py - ry
      if (py + ry > maxAy) maxAy = py + ry
      // Leave a cell of slack around each projected ball for the inverse transform.
      this.tailBounds[i * 4] = py - ry - 1
      this.tailBounds[i * 4 + 1] = py + ry + 1
      this.tailBounds[i * 4 + 2] = px - rx - 1
      this.tailBounds[i * 4 + 3] = px + rx + 1
    }
    const pad = 5
    const ax = Math.max(8, Math.ceil(-minAx) + pad)
    const ay = Math.max(8, Math.ceil(-minAy) + pad)
    const W = Math.max(18, ax + Math.ceil(maxAx) + pad)
    const H = Math.max(18, ay + Math.ceil(maxAy) + pad)
    const tones = new Int16Array(W * H).fill(-1)
    const centerX = r.f.pose3d.offX * 100, centerY = r.f.pose3d.offY * 100
    // The art keeps its transparent padding, but the tube has no samples there.
    const fromY = Math.max(0, Math.floor(ay + minAy) - 1)
    const toY = Math.min(H, Math.ceil(ay + maxAy) + 1)
    if (r.tail.alpha > .02) for (let y = fromY; y < toY; y++) {
      const row = y + .5 - ay
      const dy = row * unit
      const rowBalls = this.tailRowBalls
      rowBalls.length = 0
      let left = Infinity, right = -Infinity
      for (let i = 0; i < this.balls.length; i++) {
        const bounds = i * 4
        if (row < this.tailBounds[bounds]! || row > this.tailBounds[bounds + 1]!) continue
        rowBalls.push(this.balls[i]!)
        left = Math.min(left, this.tailBounds[bounds + 2]!)
        right = Math.max(right, this.tailBounds[bounds + 3]!)
      }
      const fromX = Math.max(0, Math.floor(ax + left))
      const toX = Math.min(W, Math.ceil(ax + right))
      for (let x = fromX; x < toX; x++) {
        const dx = (x + .5 - ax) * unit
        const px = root.x + inv.a * dx + inv.c * dy, py = root.y + inv.b * dx + inv.d * dy
        const hit = this.tailHit
        if (!tubeAt(rowBalls, px, py, this.tailHits, this.tailDepths, hit)) continue
        const n = bendNormal(inv, hit.n)
        // The head hangs above the dot and blocks its sky light: real contact, not a painted stripe.
        const toX = centerX - px, toY = centerY - py, toZ = -hit.z
        const far = Math.hypot(toX, toY, toZ)
        const facing = n[0] * (toX / far) + n[1] * (toY / far) + n[2] * (toZ / far)
        const ao = r.f.bodyAlpha * clamp(facing * 1.15 + .15) * Math.min(1, (112 / far) ** 2)
        tones[y * W + x] = tone(n, ao, hit.s < .45, false)
      }
    }
    cleanup(tones, W, H, Math.min(2, tier.cleanupNeighbors), ay + 2)
    rimBand(tones, W, H)
    const art = new Art(W, H)
    tones.forEach((t, i) => { if (t >= 0 && dissolve(i % W, Math.floor(i / W), r.tail.alpha)) art.cells[i] = toneColor(skin, t) })
    if (tier.outlineWidth > 0) this.addOutline(art, tones, W, H, skin, r.tail.alpha, e.dark)
    const at = this.toScreen(r, M, v, root.x, root.y)
    this.hook.show(art, ax, ay, at.x, at.y, v)
  }

  private drawTurn(
    r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform,
    unit: number, tier: SemaTier, rotation: SemaRotation,
  ) {
    const span = headSpan(unit) * 2
    if (this.turnFace?.w !== span) this.turnFace = new Art(span, span)
    this.turnFace.cells.fill(null)
    const front = this.buildHeadArt(r, e, v, skin, M, inv, unit, tier, this.turnFace)
    const shape = this.headShape!
    const faceOnly = e.variant === 'face'
    const tailAlpha = faceOnly ? 0 : r.tail.alpha
    this.balls = []
    if (!faceOnly) {
      this.tail.push({ ...r.tail })
      if (tailAlpha > .02) this.balls = this.tail.balls(e.flick, e.grab, tier.tailMinRadius)
    }
    this.turnRaster ??= new TurnRaster()
    const art = this.turnRaster.draw({
      shape, rotation, front: this.turnFace, unit, deform: M, inverse: inv, skin,
      headAlpha: r.f.bodyAlpha, tailAlpha, dark: e.dark, outline: tier.outlineWidth > 0, balls: this.balls,
    })
    for (const ball of this.balls) {
      ball.x += shape.cx
      ball.y += shape.cy
    }
    this.headAt = front.headAt
    this.lastFaceResult = front.face
    this.hook.clear()
    this.head.show(art, front.ax, front.ay, front.headAt.x, front.headAt.y, v)
    if (!faceOnly && tier.showGround) this.drawGround(r, v, M, e.dark)
    else this.ground.clear()
  }

  private drawHead(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number, tier: SemaTier) {
    const res = this.buildHeadArt(r, e, v, skin, M, inv, unit, tier)
    this.headAt = res.headAt
    this.lastFaceResult = res.face
    this.head.show(res.art, res.ax, res.ay, res.headAt.x, res.headAt.y, v)
  }

  private buildHeadArt(
    r: RigFrame,
    e: Extras,
    v: View,
    skin: Skin,
    M: Deform,
    inv: Deform,
    unit: number,
    tier: SemaTier,
    faceLayer?: Art,
  ): HeadArtResult {
    const f = r.f
    const halfSpan = headSpan(unit)
    const W = halfSpan * 2, H = halfSpan * 2, ax = halfSpan, ay = halfSpan
    if (this.headShape?.path !== f.bodyPath) this.headShape = measureHead(f.bodyPath)
    const { points: pts, cx, cy } = this.headShape
    if (pts.length > 0) {
      let minX = Infinity, maxX = -Infinity, bottomY = -Infinity
      for (const p of pts) {
        const dp = apply(M, p.x, p.y)
        const bx = r.headX + dp.x
        const by = r.headY + dp.y
        if (bx < minX) minX = bx
        if (bx > maxX) maxX = bx
        if (by > bottomY) bottomY = by
      }
      this.headBounds = { minX, maxX, bottomY }
    } else {
      const rx = 100 * Math.hypot(M.a, M.c)
      const ry = 100 * Math.hypot(M.b, M.d)
      this.headBounds = { minX: r.headX - rx, maxX: r.headX + rx, bottomY: r.headY + ry }
    }
    const local = (x: number, y: number) => {
      const dx = (x + .5 - ax) * unit, dy = (y + .5 - ay) * unit
      return { x: cx + inv.a * dx + inv.c * dy, y: cy + inv.b * dx + inv.d * dy }
    }
    const toArt = (x: number, y: number) => { const p = apply(M, x - cx, y - cy); return { x: ax + p.x / unit, y: ay + p.y / unit } }

    // Inflate the live outline into a volume so every pixel has a surface direction.
    const tones = this.headSurface.raster(this.headShape, r, M, inv, unit, halfSpan, tier)
    const base = this.headSurface.paint(W, H, skin, f.bodyAlpha, tier.outlineWidth > 0, e.dark)
    const { body, safeBody } = base
    const hasBackdrop = !faceLayer && (f.arcs.length > 0 || f.dotsBehind)
    const art = faceLayer ?? new Art(W, H, hasBackdrop ? undefined : base.art.cells.slice())

    const arcs = (side: 'front' | 'back') => {
      for (const a of f.arcs) for (const part of a[side].split('M').slice(1)) {
        const n = numbers(part), line: Pt[] = []
        for (let i = 0; i + 1 < n.length; i += 2) line.push(toArt(n[i]!, n[i + 1]!))
        const cells = pixelLine(line), thick = Math.max(1, Math.round(a.width / unit))
        cells.forEach(([x, y], i) => {
          if (!dissolve(x, y, a.opacity)) return
          const color = [skin.ramp[2]!, skin.ramp[4]!, skin.rim][Math.min(2, Math.floor(i / cells.length * 3))]!
          for (let j = 0; j < thick; j++) for (let k = 0; k < thick; k++) art.set(x + j - (thick >> 1), y + k - (thick >> 1), color)
        })
      }
    }
    /** Dots are lit as small spheres by the same light. */
    const sphere = (ux: number, uy: number, ur: number, alpha: number, paint: Skin) => {
      const raw = toArt(ux, uy), size = Math.max(1, Math.round(ur * 2 / unit)), rad = size / 2
      const seat = (n: number) => size % 2 ? Math.floor(n) + .5 : Math.round(n)
      const c = { x: seat(raw.x), y: seat(raw.y) }
      for (let y = Math.floor(c.y - rad); y <= c.y + rad; y++) for (let x = Math.floor(c.x - rad); x <= c.x + rad; x++) {
        const nx = (x + .5 - c.x) / rad, ny = (y + .5 - c.y) / rad, q = 1 - nx * nx - ny * ny
        if (q <= 0 || !dissolve(x, y, alpha)) continue
        art.set(x, y, toneColor(paint, rad < 2 ? 3 : tone([nx, ny, Math.sqrt(q)], 0, rad > 3)))
      }
    }
    const drop = (d: BotFrame['dots'][number]) => {
      if (typeof Path2D === 'undefined' || !this.ground.ctx) return
      const shape = new Path2D(d.d!), a = -(d.rot ?? 0) * Math.PI / 180, c = toArt(d.x, d.y), span = Math.ceil(45 / unit)
      for (let y = Math.floor(c.y) - span; y < c.y + span; y++) for (let x = Math.floor(c.x) - span; x < c.x + span; x++) {
        const p = local(x, y), dx = (p.x - d.x) / 100, dy = (p.y - d.y) / 100
        const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a)
        if (dissolve(x, y, d.opacity) && this.ground.ctx.isPointInPath(shape, lx, ly)) art.set(x, y, skin.ramp[lx + ly < 0 ? 4 : 2]!)
      }
    }
    const dots = () => { for (const d of f.dots) if (d.d) drop(d); else sphere(d.x, d.y, d.r, d.opacity, skin) }

    if (hasBackdrop) {
      arcs('back')
      if (f.dotsBehind) dots()
      for (let i = 0; i < base.art.cells.length; i++) {
        const color = base.art.cells[i]
        if (color) art.cells[i] = color
      }
    }
    const hasFace = f.eyes.some(eye => eye.alpha > .4)
    const blush = this.face.blush.x
    const basis = hasFace && blush > .4 ? headBasis(f.pose3d.yaw, f.pose3d.pitch, f.pose3d.roll) : null
    if (basis) for (let i = 0; i < tones.length; i++) {
      const t = tones[i]!
      if (body[i] && t <= 5 && this.headSurface.isCheek(i, basis, blush)) art.cells[i] = skin.blush[t]!
    }
    const onBody = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1

    let faceResult: FacePlacementResult | null = null
    if (hasFace) {
      // Determine per-eye blink state (supports full blink, half-blink, and single-eye wink).
      const firstEye = f.eyes.findIndex(eye => eye.alpha >= .4)
      const secondEye = f.eyes.findIndex((eye, i) => i > firstEye && eye.alpha >= .4)
      const eyeH0 = this.eyes[firstEye]?.height ?? 20
      const eyeH1 = this.eyes[secondEye]?.height ?? eyeH0
      const lid = clamp(Math.max(e.lid, this.face.lids.x), 0, 1)
      const resolveBlink = (hh: number): 'open' | 'half' | 'closed' => {
        if (lid >= 0.65 || hh < 5.2) return 'closed'
        if (lid >= 0.28 || hh < 9.5) return 'half'
        return 'open'
      }
      // Moods with intentionally narrow/curved eyes (and active drag stretch/snap-back) must
      // never trigger asymmetric auto-blink from 3D perspective eye height differences.
      const mKey = this.face.mood
      const skipAutoBlink =
        r.dragging ||
        r.stretch > 1.06 ||
        mKey === 'happy' ||
        mKey === 'sleepy' ||
        mKey === 'unimpressed' ||
        mKey === 'angry' ||
        mKey === 'sad' ||
        mKey === 'suspicious' ||
        mKey === 'scared' ||
        mKey === 'gasp' ||
        mKey === 'strain'
      const leftBlink = skipAutoBlink
        ? (lid >= 0.65 ? 'closed' : lid >= 0.28 ? 'half' : 'open')
        : resolveBlink(eyeH0)
      const rightBlink = skipAutoBlink
        ? (lid >= 0.65 ? 'closed' : lid >= 0.28 ? 'half' : 'open')
        : resolveBlink(eyeH1)

      if (r.dragging || this.dragSquint) {
        if (r.stretch >= 1.16 || r.pokeY <= 0.74) this.dragSquint = true
        else if (r.stretch < 1.11 && r.pokeY > 0.78) this.dragSquint = false
      } else {
        this.dragSquint = false
      }
      const squashMode: false | 'tight' | 'extreme' | undefined =
        r.dragging || this.dragSquint
          ? (this.dragSquint ? 'extreme' : false)
          : undefined

      const scaleX = Math.hypot(M.a, M.c)
      const scaleY = Math.hypot(M.b, M.d)
      const faceDragX = r.dragging || r.stretch > 1.04 ? this.face.dragX.x * 16 : 0
      const faceDragY = r.dragging || r.stretch > 1.04 ? this.face.dragY.x * 16 : 0
      const stretchMouth: 'tight' | 'open' | undefined = this.dragSquint
        ? (r.stretch >= 1.22 || this.face.open.x >= 0.19 ? 'open' : 'tight')
        : undefined

      if (this.lastHeadGridW !== W) {
        this.lastHeadGridW = W
        this.lastBodyCx = null
        this.lastBodyCy = null
      }

      const fallbackLookX = clamp(
        Math.round((f.pose3d.yaw / 28) * tier.lookRangeX[1]),
        tier.lookRangeX[0],
        tier.lookRangeX[1],
      )
      const fallbackLookY = clamp(
        Math.round((-f.pose3d.pitch / 28) * Math.max(Math.abs(tier.lookRangeY[0]), Math.abs(tier.lookRangeY[1]))),
        tier.lookRangeY[0],
        tier.lookRangeY[1],
      )

      faceResult = placeAndStampFace({
        art,
        body,
        safeBody,
        W,
        H,
        tier,
        mood: mKey,
        skin,
        lookX: e.lookX ?? fallbackLookX,
        lookY: e.lookY ?? fallbackLookY,
        leftBlink,
        rightBlink,
        talking: r.speak > 0.25 && Math.sin(r.clock * 15) > 0,
        stretch: r.stretch,
        pokeY: r.pokeY,
        scaleX,
        scaleY,
        faceDragX,
        faceDragY,
        mouthOpen: this.face.open.x,
        stretchMouth,
        prevBodyCx: this.lastBodyCx,
        prevBodyCy: this.lastBodyCy,
        squashMode,
      })
      this.lastBodyCx = faceResult.fx - faceResult.lookX
      this.lastBodyCy = faceResult.fy - faceResult.lookY
    }

    if (f.checkDraw > .01) this.drawCheck(art, f.checkDraw, unit, toArt, onBody)
    if (!faceLayer) {
      if (f.notif) sphere(f.notif.x, f.notif.y, f.notif.r, 1, { ...skin, ramp: ['#7c1f52', '#a72a5b', '#d93d63', '#f75f70', '#ff8d88', '#ffc0ad'], bounce: '#a72a5b', rim: '#ff8d88' })
      if (!f.dotsBehind) dots()
      arcs('front')
    }

    const baseHeadAt = this.toScreen(r, M, v, cx, cy)
    const tiltX = (e.headTiltX ?? 0) * v.px
    const tiltY = (e.headTiltY ?? 0) * v.px
    const headAt = { x: baseHeadAt.x + tiltX, y: baseHeadAt.y + tiltY }

    return { art, body, safeBody, ax, ay, headAt, face: faceResult }
  }

  private drawCheck(art: Art, amount: number, unit: number, toArt: (x: number, y: number) => Pt, onBody: (x: number, y: number) => boolean) {
    const path = [{ x: -42, y: 4 }, { x: -12, y: 34 }, { x: 46, y: -28 }]
    const long = [Math.hypot(30, 30), Math.hypot(58, 62)], total = long[0]! + long[1]!, rad = 11 / unit
    for (let s = 0; s <= 48; s++) {
      const l = s / 48 * Math.min(1, amount) * total, k = l > long[0]! ? 1 : 0
      const t = k ? (l - long[0]!) / long[1]! : l / long[0]!, a = path[k]!, b = path[k + 1]!
      const p = toArt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
      for (let y = Math.floor(p.y - rad); y <= p.y + rad; y++) for (let x = Math.floor(p.x - rad); x <= p.x + rad; x++)
        if (Math.hypot(x + .5 - p.x, y + .5 - p.y) <= rad && onBody(x, y)) art.set(x, y, '#fffdf0')
    }
  }

  private drawGround(r: RigFrame, v: View, M: Deform, dark: boolean) {
    const unit = v.px / v.scale
    const scaleX = Math.hypot(M.a, M.c)
    const scaleY = Math.hypot(M.b, M.d)
    const hasTail = r.tail.alpha > .05 && this.balls.length > 0
    const hb = this.headBounds
    const headCx = (hb.minX + hb.maxX) * .5
    const headHalfW = Math.max(20, (hb.maxX - hb.minX) * .5)

    let tailMinX = Infinity, tailMaxX = -Infinity, tailBottomY = -Infinity
    if (hasTail) {
      for (const b of this.balls) {
        const p = apply(M, b.x, b.y)
        const bx = r.headX + p.x
        const by = r.headY + p.y
        const brx = b.r * scaleX
        const bry = b.r * scaleY
        if (bx - brx < tailMinX) tailMinX = bx - brx
        if (bx + brx > tailMaxX) tailMaxX = bx + brx
        if (by + bry > tailBottomY) tailBottomY = by + bry
      }
    }

    const tailCx = hasTail ? (tailMinX + tailMaxX) * .5 : headCx
    const shadowX = hasTail ? headCx * .45 + tailCx * .55 : headCx

    const combinedSpan = hasTail
      ? Math.max(hb.maxX, tailMaxX) - Math.min(hb.minX, tailMinX)
      : hb.maxX - hb.minX
    const footprintHalfW = Math.max(headHalfW * .76, combinedSpan * .4)
    const vis = clamp(r.tail.alpha + .35 * r.f.bodyAlpha)

    const lowY = hasTail ? Math.max(hb.bottomY, tailBottomY) : hb.bottomY
    const restGroundY = hasTail ? 300 : 120
    const ryEstimate = clamp(12.8 * vis / unit, 1.38, 1.58)
    // Account for the 1-art-px outline below lowY plus 1.5 art px above shadow center.
    const contactGap = Math.max(18, (Math.floor(ryEstimate) + 2.0) * unit)
    const baseShadowY = lowY + contactGap
    let shadowY = baseShadowY
    let lift = 0
    if (baseShadowY < restGroundY) {
      const gapAbove = restGroundY - baseShadowY
      lift = clamp(gapAbove / 110)
      shadowY = baseShadowY + Math.min(gapAbove * .2, 12)
    }

    const rx = Math.max(3, footprintHalfW * (1 - lift * .24) * vis / unit)
    const ry = clamp((12.8 - lift * 2.8) * vis / unit, 1.38, 1.58)

    // Odd height puts the middle row on dy = 0 so the rows above and below taper cleanly into a soft pixel oval.
    const halfW = Math.max(6, Math.ceil(rx) + 2)
    const halfH = Math.max(2, Math.ceil(ry) + 1)
    const W = halfW * 2
    const H = halfH * 2 + 1
    const cy = halfH + .5
    const art = new Art(W, H)
    const innerColor = dark ? '#0000004d' : '#1c1a2e26'
    const outerColor = dark ? '#00000024' : '#1c1a2e12'
    const innerRx = Math.max(1.5, rx * .7)
    const innerRy = Math.min(.92, ry * .58)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + .5 - halfW
      const dy = y + .5 - cy
      const qOuter = (dx / rx) ** 2 + (dy / ry) ** 2
      if (qOuter >= 1) continue
      const qInner = (dx / innerRx) ** 2 + (dy / innerRy) ** 2
      art.set(x, y, qInner < 1 ? innerColor : outerColor)
    }
    this.ground.show(art, halfW, cy, v.ox + shadowX * v.scale, v.oy + shadowY * v.scale, v)
  }
}
