import {
  BotEngine,
  DEMI_VIEWBOX,
  RAYON_BOULE,
  resolveExpression,
  resolveShapeRadii,
  resolveTailProfile,
  type SemaExpressionName,
  type SemaShapeName,
  type SemaTailName,
} from '../bloub'
import { LookController } from './face'
import { clamp } from './math'
import { LitRenderer, type RigFrame, type View } from './renderer'
import type { Ball } from './tail'
import {
  clampSemaSize,
  resolveArtPixelSize,
  selectSemaTier,
  type SemaTier,
  type SemaVariant,
} from './tiers'

const R = RAYON_BOULE // 100
const VB = DEMI_VIEWBOX // 158
const TAIL_VB_TOP = -130
const TAIL_VB_HEIGHT = 456

/** One full tail sway period (2*pi / 1.35), including a natural blink. */
export const IDLE_CYCLE_SEC = 4.654
/** Warmup seconds before frame 0 so tail springs are fully settled. */
export const IDLE_WARMUP_SEC = 1.0

export const DEFAULT_MAX_CACHED_CYCLES = 8
export const DEFAULT_MAX_CACHED_BYTES = 6 * 1024 * 1024

export interface IdleCycleConfig {
  size: number
  variant: SemaVariant
  showTail: boolean
  expression: SemaExpressionName
  shape: SemaShapeName
  tail: SemaTailName
  skin: string
  dark: boolean
  lookAt: { x: number; y: number } | null
}

export interface CachedLayerSprite {
  readonly w: number
  readonly h: number
  /** Offscreen canvas for fast drawImage playback. */
  canvas: HTMLCanvasElement | null
  /** Raw RGBA pixels, retained during capture for dedup or as fallback when drawImage is unavailable. */
  pixels: Uint8ClampedArray | null
  readonly bytes: number
}

export interface CachedLayerFrame {
  readonly sprite: CachedLayerSprite | null
  readonly tx: number
  readonly ty: number
}

export interface CachedIdleFrame {
  readonly index: number
  readonly clock: number
  readonly ground: CachedLayerFrame
  readonly hook: CachedLayerFrame
  readonly head: CachedLayerFrame
  readonly lookX: number
  readonly lookY: number
  readonly headTiltX: number
  readonly headTiltY: number
  readonly squashed: false | 'tight' | 'extreme'
}

export interface IdleLayerPlaybackState {
  ctx: CanvasRenderingContext2D | null | undefined
  sprite: CachedLayerSprite | null | undefined
  widthCss: string
  heightCss: string
  transform: string
}

export interface IdlePlaybackState {
  ground: IdleLayerPlaybackState
  hook: IdleLayerPlaybackState
  head: IdleLayerPlaybackState
}

export function createIdlePlaybackState(): IdlePlaybackState {
  return {
    ground: { ctx: undefined, sprite: undefined, widthCss: '', heightCss: '', transform: '' },
    hook: { ctx: undefined, sprite: undefined, widthCss: '', heightCss: '', transform: '' },
    head: { ctx: undefined, sprite: undefined, widthCss: '', heightCss: '', transform: '' },
  }
}

export function resetIdlePlaybackState(state: IdlePlaybackState): void {
  state.ground.ctx = undefined
  state.ground.sprite = undefined
  state.ground.widthCss = ''
  state.ground.heightCss = ''
  state.ground.transform = ''
  state.hook.ctx = undefined
  state.hook.sprite = undefined
  state.hook.widthCss = ''
  state.hook.heightCss = ''
  state.hook.transform = ''
  state.head.ctx = undefined
  state.head.sprite = undefined
  state.head.widthCss = ''
  state.head.heightCss = ''
  state.head.transform = ''
}

let lastCaptureFrameMs = -1

/**
 * Limit uncached idle-frame rasterization to one Sema per animation frame so
 * multiple Semas resuming together (e.g. HomeSema + LeadSema) never stack
 * their initial raster cost into a single long task.
 */
export function claimIdleCaptureSlot(nowMs: number): boolean {
  if (lastCaptureFrameMs >= 0 && Math.abs(nowMs - lastCaptureFrameMs) < 8) {
    return false
  }
  lastCaptureFrameMs = nowMs
  return true
}

export function idleCycleKey(cfg: IdleCycleConfig): string {
  const size = clampSemaSize(cfg.size)
  const effectiveTail = cfg.variant === 'face' ? false : cfg.showTail
  const lookPart = cfg.lookAt
    ? `${Math.round(clamp(cfg.lookAt.x, -1, 1) * 1000)},${Math.round(clamp(cfg.lookAt.y, -1, 1) * 1000)}`
    : 'none'
  return `${size}|${cfg.variant}|${effectiveTail ? 1 : 0}|${cfg.expression}|${cfg.shape}|${cfg.tail}|${cfg.skin}|${cfg.dark ? 1 : 0}|${lookPart}`
}

function hashRgba(w: number, h: number, pixels: Uint8ClampedArray): string {
  let hash = 2166136261 >>> 0
  hash = Math.imul(hash ^ w, 16777619)
  hash = Math.imul(hash ^ h, 16777619)
  for (let i = 0; i < pixels.length; i++) {
    hash = Math.imul(hash ^ pixels[i]!, 16777619)
  }
  return `${w}x${h}:${hash >>> 0}`
}

function pixelsEqual(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

interface CaptureSink {
  canvas: HTMLCanvasElement
  getPixels(): Uint8ClampedArray | null
}

function makeCaptureSink(): CaptureSink {
  let pixels: Uint8ClampedArray | null = null
  const context = {
    createImageData: (width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    }),
    putImageData: (image: ImageData) => {
      pixels = image.data.slice()
    },
    clearRect: () => {
      pixels = null
    },
  }
  const canvas = {
    width: 0,
    height: 0,
    style: { width: '', height: '', transform: '' },
    getContext: () => context,
  }
  return {
    canvas: canvas as unknown as HTMLCanvasElement,
    getPixels: () => pixels,
  }
}

function defaultCreateCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  return document.createElement('canvas')
}

interface CaptureSimulator {
  engine: BotEngine
  renderer: LitRenderer
  groundSink: CaptureSink
  hookSink: CaptureSink
  headSink: CaptureSink
  view: View
  tier: SemaTier
  lookX: number
  lookY: number
  headTiltX: number
  headTiltY: number
  tailX: number
  tailY: number
  tailVx: number
  tailVy: number
  tailYaw: number
  tailYawV: number
  tailPitch: number
  tailPitchV: number
  tailRoll: number
  tailRollV: number
  tailBodyRot: number
  tailSx: number
  tailSy: number
  tailAlpha: number
  tailScale: number
  spriteBuckets: Map<string, CachedLayerSprite[]>
}

export class SemaIdleCycle {
  readonly key: string
  readonly config: IdleCycleConfig
  readonly tier: SemaTier
  readonly stepSec: number
  readonly frameCount: number
  readonly frames: CachedIdleFrame[] = []
  restBalls: Ball[] = []
  complete = false
  bytes = 0

  private sim: CaptureSimulator | null = null
  private uniqueSprites: CachedLayerSprite[] = []
  private readonly createCanvas: () => HTMLCanvasElement | null
  private readonly onBytesAdded?: (delta: number) => void

  constructor(
    config: IdleCycleConfig,
    opts?: {
      createCanvas?: () => HTMLCanvasElement | null
      onBytesAdded?: (delta: number) => void
    },
  ) {
    this.config = {
      ...config,
      size: clampSemaSize(config.size),
      showTail: config.variant === 'face' ? false : config.showTail,
      lookAt: config.lookAt ? { x: config.lookAt.x, y: config.lookAt.y } : null,
    }
    this.key = idleCycleKey(this.config)
    this.tier = selectSemaTier(this.config.size)
    this.stepSec = this.tier.restFrameMs / 1000
    this.frameCount = Math.max(1, Math.round(IDLE_CYCLE_SEC / this.stepSec))
    this.createCanvas = opts?.createCanvas ?? defaultCreateCanvas
    this.onBytesAdded = opts?.onBytesAdded
  }

  getFrame(index: number): CachedIdleFrame | null {
    const wrapped = ((index % this.frameCount) + this.frameCount) % this.frameCount
    return wrapped < this.frames.length ? this.frames[wrapped]! : null
  }

  /** Capture the next uncached frame sequentially using the untouched LitRenderer. */
  captureNextFrame(): CachedIdleFrame {
    if (this.complete) {
      return this.frames[0]!
    }
    if (!this.sim) {
      this.sim = this.initSimulator()
    }
    const sim = this.sim
    const idx = this.frames.length
    const clock = IDLE_WARMUP_SEC + idx * this.stepSec
    const rig = this.stepSimulator(sim, clock, this.stepSec)
    const { config } = this

    sim.renderer.draw(
      rig,
      {
        skin: config.skin,
        face: null,
        lid: 0,
        flick: 0,
        grab: { x: 0, y: 0 },
        dark: config.dark,
        tier: sim.tier,
        variant: config.variant,
        lookX: sim.lookX,
        lookY: sim.lookY,
        headTiltX: sim.headTiltX,
        headTiltY: sim.headTiltY,
      },
      sim.view,
    )

    if (idx === 0 && sim.renderer.balls.length > 0) {
      this.restBalls = sim.renderer.balls.map(b => ({ ...b }))
    }

    const placement = sim.renderer.getLayerPlacement()
    const ground = this.captureLayer(sim, sim.groundSink, placement.ground.tx, placement.ground.ty, placement.ground.cleared)
    const hook = this.captureLayer(sim, sim.hookSink, placement.hook.tx, placement.hook.ty, placement.hook.cleared)
    const head = this.captureLayer(sim, sim.headSink, placement.head.tx, placement.head.ty, placement.head.cleared)

    const frame: CachedIdleFrame = {
      index: idx,
      clock,
      ground,
      hook,
      head,
      lookX: sim.renderer.lastFaceResult?.lookX ?? sim.lookX,
      lookY: sim.renderer.lastFaceResult?.lookY ?? sim.lookY,
      headTiltX: sim.headTiltX,
      headTiltY: sim.headTiltY,
      squashed: sim.renderer.lastFaceResult?.squashed ?? false,
    }
    this.frames.push(frame)

    if (this.frames.length >= this.frameCount) {
      this.complete = true
      this.releaseCaptureState()
    }
    return frame
  }

  /** Build the exact warmup tail history and RigFrame inputs for a given frame index (for live verification tests). */
  buildLiveFrameInputs(upToIndex: number): {
    warmupTails: RigFrame['tail'][]
    frames: { rig: RigFrame; view: View; lookX: number; lookY: number; headTiltX: number; headTiltY: number }[]
  } {
    const warmupTails: RigFrame['tail'][] = []
    const sim = this.initSimulator(warmupTails)
    const frames: { rig: RigFrame; view: View; lookX: number; lookY: number; headTiltX: number; headTiltY: number }[] = []
    for (let idx = 0; idx <= upToIndex; idx++) {
      const clock = IDLE_WARMUP_SEC + idx * this.stepSec
      const rig = this.stepSimulator(sim, clock, this.stepSec)
      frames.push({
        rig,
        view: sim.view,
        lookX: sim.lookX,
        lookY: sim.lookY,
        headTiltX: sim.headTiltX,
        headTiltY: sim.headTiltY,
      })
    }
    return { warmupTails, frames }
  }

  dispose(): void {
    this.sim = null
    for (const sprite of this.uniqueSprites) {
      if (sprite.canvas) {
        sprite.canvas.width = 0
        sprite.canvas.height = 0
        sprite.canvas = null
      }
      sprite.pixels = null
    }
    this.uniqueSprites = []
    this.frames.length = 0
    this.restBalls = []
    this.bytes = 0
    this.complete = false
  }

  private initSimulator(warmupTailsOut?: RigFrame['tail'][]): CaptureSimulator {
    const { config, tier, stepSec } = this
    const isFace = config.variant === 'face'
    const effectiveShowTail = isFace ? false : config.showTail
    const vbTop = effectiveShowTail ? TAIL_VB_TOP : -VB
    const vbHeight = effectiveShowTail ? TAIL_VB_HEIGHT : VB * 2
    const stageHeight = isFace
      ? config.size
      : effectiveShowTail
        ? Math.round(config.size * 1.28)
        : config.size
    const faceInnerSize = Math.max(16, config.size - 4)
    const scale = isFace ? (faceInnerSize * 0.43) / R : stageHeight / vbHeight
    const ox = isFace ? config.size * 0.5 : VB * scale
    const oy = isFace ? config.size * 0.5 : -vbTop * scale
    const px = resolveArtPixelSize(config.size, config.variant)
    const view: View = { ox, oy, scale, px, dpr: 1, left: 0, top: 0 }

    const groundSink = makeCaptureSink()
    const hookSink = makeCaptureSink()
    const headSink = makeCaptureSink()
    const renderer = new LitRenderer(groundSink.canvas, hookSink.canvas, headSink.canvas)

    const engine = new BotEngine(R)
    engine.setState('idle', 0)
    engine.setExpression(resolveExpression(config.expression), 0)
    engine.setShape(resolveShapeRadii(config.shape), 0)
    engine.setTail(resolveTailProfile(config.tail), 0)

    const nx = config.lookAt ? clamp(config.lookAt.x, -1, 1) : 0
    const ny = config.lookAt ? clamp(config.lookAt.y, -1, 1) : 0
    if (config.lookAt) {
      engine.setLook(
        {
          yaw: clamp(nx * 34 * tier.motionScale, -36, 36),
          pitch: clamp(-ny * 28 * tier.motionScale, -30, 30),
          mix: 0.92,
          spin: 0,
          wander: 0.12,
        },
        0,
      )
    } else {
      engine.setLook(null, 0)
    }

    for (let i = 0; i < 24; i++) {
      renderer.face.step(config.expression, 0.04, { x: 0, y: 0, amount: 0 }, 1, 0, 0.25)
    }
    const lookCtrl = new LookController()
    const lookState = lookCtrl.snap(nx, ny, tier, false)

    // Initialize tail springs directly at the frame-0 equilibrium pose instead
    // of running a multi-step BotEngine.sample() warmup loop on the first frame.
    const f0 = engine.sample(IDLE_WARMUP_SEC)
    const pose0 = f0.pose3d
    const choreo0 = f0.semicolon.choreo
    const initTailX = pose0.offX * R + choreo0.extraOffX
    const initTailY = pose0.offY * R + choreo0.extraOffY
    const initTailYaw = pose0.yaw + choreo0.extraYaw + clamp(-initTailX * 0.45, -18, 18)
    const initTailPitch = pose0.pitch + choreo0.extraPitch
    const initTailRoll = pose0.roll + choreo0.extraRoll + clamp(-initTailX * 0.35, -14, 14)

    const sim: CaptureSimulator = {
      engine,
      renderer,
      groundSink,
      hookSink,
      headSink,
      view,
      tier,
      lookX: lookState.lookX,
      lookY: lookState.lookY,
      headTiltX: lookState.tiltX,
      headTiltY: lookState.tiltY,
      tailX: initTailX,
      tailY: initTailY,
      tailVx: 0,
      tailVy: 0,
      tailYaw: initTailYaw,
      tailYawV: 0,
      tailPitch: initTailPitch,
      tailPitchV: 0,
      tailRoll: initTailRoll,
      tailRollV: 0,
      tailBodyRot: pose0.rot,
      tailSx: 1 + (pose0.sx - 1) * 0.72,
      tailSy: 1 + (pose0.sy - 1) * 0.72,
      tailAlpha: effectiveShowTail ? 1 : 0,
      tailScale: effectiveShowTail ? 1 : 0.45,
      spriteBuckets: new Map(),
    }

    if (warmupTailsOut) {
      warmupTailsOut.length = 0
    }

    return sim
  }

  private stepSimulator(sim: CaptureSimulator, clock: number, dt: number): RigFrame {
    const f = sim.engine.sample(clock)
    const pose3d = f.pose3d
    const choreo = f.semicolon.choreo
    const followLagX = pose3d.offX * R + choreo.extraOffX
    const followLagY = pose3d.offY * R + choreo.extraOffY
    sim.tailVx += ((followLagX - sim.tailX) * 190 - sim.tailVx * 15) * dt
    sim.tailVy += ((followLagY - sim.tailY) * 190 - sim.tailVy * 15) * dt
    sim.tailX += sim.tailVx * dt
    sim.tailY += sim.tailVy * dt

    const targetYaw = pose3d.yaw + choreo.extraYaw + clamp(-sim.tailX * 0.45, -18, 18)
    const targetPitch = pose3d.pitch + choreo.extraPitch
    const targetRoll = pose3d.roll + choreo.extraRoll + clamp(-sim.tailX * 0.35, -14, 14)
    sim.tailYawV += ((targetYaw - sim.tailYaw) * 125 - sim.tailYawV * 13) * dt
    sim.tailPitchV += ((targetPitch - sim.tailPitch) * 125 - sim.tailPitchV * 13) * dt
    sim.tailRollV += ((targetRoll - sim.tailRoll) * 135 - sim.tailRollV * 13.5) * dt
    sim.tailYaw += sim.tailYawV * dt
    sim.tailPitch += sim.tailPitchV * dt
    sim.tailRoll += sim.tailRollV * dt

    const lerpK = Math.min(1, dt * 13)
    sim.tailBodyRot += (pose3d.rot - sim.tailBodyRot) * lerpK
    sim.tailSx += (1 + (pose3d.sx - 1) * 0.72 - sim.tailSx) * lerpK
    sim.tailSy += (1 + (pose3d.sy - 1) * 0.72 - sim.tailSy) * lerpK

    const tailGoal = this.config.showTail ? choreo.alphaMult : 0
    sim.tailAlpha += (tailGoal - sim.tailAlpha) * Math.min(1, dt * 11)
    const scaleGoal = this.config.showTail ? choreo.scaleMult : 0.45
    sim.tailScale += (scaleGoal - sim.tailScale) * Math.min(1, dt * 11)

    return {
      f,
      clock,
      dt,
      headX: 0,
      headY: 0,
      angle: 0,
      stretch: 1,
      pokeX: 1,
      pokeY: 1,
      expr: this.config.expression,
      dragging: false,
      reacting: false,
      speak: 0,
      tail: {
        t: clock,
        yaw: sim.tailYaw,
        pitch: sim.tailPitch,
        roll: sim.tailRoll,
        rot: sim.tailBodyRot,
        x: sim.tailX,
        y: sim.tailY,
        sx: sim.tailSx,
        sy: sim.tailSy,
        scale: sim.tailScale,
        alpha: sim.tailAlpha,
      },
    }
  }

  private captureLayer(
    sim: CaptureSimulator,
    sink: CaptureSink,
    tx: number,
    ty: number,
    cleared: boolean,
  ): CachedLayerFrame {
    const pixels = sink.getPixels()
    const w = sink.canvas.width
    const h = sink.canvas.height
    if (cleared || !pixels || w <= 0 || h <= 0) {
      return { sprite: null, tx: 0, ty: 0 }
    }

    const key = hashRgba(w, h, pixels)
    let bucket = sim.spriteBuckets.get(key)
    if (bucket) {
      for (const existing of bucket) {
        if (existing.w === w && existing.h === h && existing.pixels && pixelsEqual(existing.pixels, pixels)) {
          return { sprite: existing, tx, ty }
        }
      }
    } else {
      bucket = []
      sim.spriteBuckets.set(key, bucket)
    }

    let canvas: HTMLCanvasElement | null = null
    const candidate = this.createCanvas()
    if (candidate) {
      candidate.width = w
      candidate.height = h
      const ctx = candidate.getContext('2d')
      if (ctx && typeof ctx.putImageData === 'function' && typeof ctx.createImageData === 'function') {
        const img = ctx.createImageData(w, h)
        img.data.set(pixels)
        ctx.putImageData(img, 0, 0)
        canvas = candidate
      }
    }

    const bytes = w * h * 4
    const sprite: CachedLayerSprite = {
      w,
      h,
      canvas,
      pixels: pixels.slice(),
      bytes,
    }
    bucket.push(sprite)
    this.uniqueSprites.push(sprite)
    this.bytes += bytes
    this.onBytesAdded?.(bytes)

    return { sprite, tx, ty }
  }

  private releaseCaptureState(): void {
    this.sim = null
    // Drop temporary pixel copies once offscreen canvases hold the sprites.
    for (const sprite of this.uniqueSprites) {
      if (sprite.canvas) {
        sprite.pixels = null
      }
    }
  }
}

export class SemaIdleCache {
  private readonly entries = new Map<string, SemaIdleCycle>()
  private totalBytes = 0
  readonly maxCycles: number
  readonly maxBytes: number
  private readonly createCanvas?: () => HTMLCanvasElement | null

  constructor(opts?: {
    maxCycles?: number
    maxBytes?: number
    createCanvas?: () => HTMLCanvasElement | null
  }) {
    this.maxCycles = opts?.maxCycles ?? DEFAULT_MAX_CACHED_CYCLES
    this.maxBytes = opts?.maxBytes ?? DEFAULT_MAX_CACHED_BYTES
    this.createCanvas = opts?.createCanvas
  }

  get size(): number {
    return this.entries.size
  }

  get bytes(): number {
    return this.totalBytes
  }

  get(config: IdleCycleConfig): SemaIdleCycle | null {
    const key = idleCycleKey(config)
    const entry = this.entries.get(key)
    if (!entry) return null
    // Refresh LRU order.
    this.entries.delete(key)
    this.entries.set(key, entry)
    return entry
  }

  getOrCreate(config: IdleCycleConfig): SemaIdleCycle {
    const key = idleCycleKey(config)
    const existing = this.entries.get(key)
    if (existing) {
      this.entries.delete(key)
      this.entries.set(key, existing)
      return existing
    }
    const cycle = new SemaIdleCycle(config, {
      createCanvas: this.createCanvas,
      onBytesAdded: delta => {
        this.totalBytes += delta
        this.evictIfNeeded(key)
      },
    })
    this.entries.set(key, cycle)
    this.evictIfNeeded(key)
    return cycle
  }

  clear(): void {
    for (const entry of this.entries.values()) {
      entry.dispose()
    }
    this.entries.clear()
    this.totalBytes = 0
  }

  private evictIfNeeded(protectedKey: string): void {
    if (this.entries.size <= this.maxCycles && this.totalBytes <= this.maxBytes) return
    for (const [key, entry] of this.entries) {
      if (this.entries.size <= this.maxCycles && this.totalBytes <= this.maxBytes) break
      if (key === protectedKey) continue
      this.entries.delete(key)
      this.totalBytes = Math.max(0, this.totalBytes - entry.bytes)
      entry.dispose()
    }
  }
}

export const sharedSemaIdleCache = new SemaIdleCache()

function snapCoord(n: number, origin: number, dpr: number): number {
  return Math.round((n + origin) * dpr) / dpr - origin
}

function playCachedLayer(
  canvas: HTMLCanvasElement,
  layer: CachedLayerFrame,
  state: IdleLayerPlaybackState,
  view: Pick<View, 'px' | 'dpr' | 'left' | 'top'>,
): void {
  if (state.ctx === undefined) {
    state.ctx = canvas.getContext('2d')
  }
  const ctx = state.ctx
  if (!ctx) return
  const { sprite } = layer
  if (!sprite) {
    if (state.sprite !== null) {
      state.sprite = null
      if (canvas.width > 0 && canvas.height > 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    }
    return
  }

  if (state.sprite !== sprite) {
    if (canvas.width !== sprite.w || canvas.height !== sprite.h) {
      canvas.width = sprite.w
      canvas.height = sprite.h
    }
    if (sprite.canvas && typeof ctx.drawImage === 'function') {
      ctx.clearRect(0, 0, sprite.w, sprite.h)
      ctx.drawImage(sprite.canvas, 0, 0)
    } else if (sprite.pixels && typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function') {
      const img = ctx.createImageData(sprite.w, sprite.h)
      img.data.set(sprite.pixels)
      ctx.putImageData(img, 0, 0)
    }
    state.sprite = sprite
  }

  const widthCss = sprite.w * view.px + 'px'
  const heightCss = sprite.h * view.px + 'px'
  if (state.widthCss !== widthCss) {
    canvas.style.width = widthCss
    state.widthCss = widthCss
  }
  if (state.heightCss !== heightCss) {
    canvas.style.height = heightCss
    state.heightCss = heightCss
  }
  const transform = `translate(${snapCoord(layer.tx, view.left, view.dpr)}px, ${snapCoord(layer.ty, view.top, view.dpr)}px)`
  if (state.transform !== transform) {
    canvas.style.transform = transform
    state.transform = transform
  }
}

export function playIdleFrame(
  canvases: { ground: HTMLCanvasElement; hook: HTMLCanvasElement; head: HTMLCanvasElement },
  frame: CachedIdleFrame,
  state: IdlePlaybackState,
  view: Pick<View, 'px' | 'dpr' | 'left' | 'top'>,
): void {
  playCachedLayer(canvases.ground, frame.ground, state.ground, view)
  playCachedLayer(canvases.hook, frame.hook, state.hook, view)
  playCachedLayer(canvases.head, frame.head, state.head, view)
}
