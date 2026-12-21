import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  BotEngine,
  DEFAULT_TAIL,
  DEMI_VIEWBOX,
  RAYON_BOULE,
  resolveExpression,
  resolveShapeRadii,
  resolveTailProfile,
  type SemaExpressionName,
  type SemaShapeName,
  type SemaTailName,
  type StateId,
} from '../bloub'
import { Spring, apply, clamp, deform } from './math'
import { LitRenderer, type HeadEdge, type RigFrame } from './renderer'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import './pixelSema.css'

export type PixelSemaState =
  | StateId
  | 'speaking'
  | 'guiding'
  | 'nodding'
  | 'bobbing'
  | 'nudge'
  | 'celebrate'
  | 'focus'
  | 'spinner'

export type PixelSemaLookPoint = {
  x: number
  y: number
}

export type PixelSemaDragLaunchInfo = {
  clientX: number
  clientY: number
  vx: number
  vy: number
}

export type PixelSemaSkin = 'blueberry' | 'cream' | 'ink'
export type PixelSemaVariant = 'full' | 'face'

export const MIN_SEMA_SIZE = 24

export interface PixelSemaProps {
  variant?: PixelSemaVariant
  state?: PixelSemaState
  expression?: SemaExpressionName
  shape?: SemaShapeName
  tail?: SemaTailName
  size?: number
  skin?: PixelSemaSkin
  interactive?: boolean
  followCursor?: boolean
  lookAt?: PixelSemaLookPoint | null
  speakLevel?: number
  showTail?: boolean
  accentColor?: string
  className?: string
  ariaLabel?: string
  onPoke?: () => void
  dragLaunchThresholdPx?: number
  onDragLaunch?: (info: PixelSemaDragLaunchInfo) => void
  animationPaused?: boolean
  decorative?: boolean
  /** Each new value makes Sema blink once (a choreography cue; 0 or unchanged does nothing). */
  blinkKey?: number
  /** The head's outer edge: the pixel outline (default) or a smooth anti-aliased silhouette around the same pixel art. */
  edge?: HeadEdge
}

const R = RAYON_BOULE // 100
/** How far a face reaches from its middle, as a share of its round frame: the widest point sits at 72% across. */
const FACE_FILL = 0.36
const VB = DEMI_VIEWBOX // 158
/** One breath at rest, in seconds. The head rises by exactly one art pixel for half of it and settles for the other
 * half, at every size: less is rounded away by the grid, more stops being calm. Only the place moves, never the
 * drawing, so the face cannot flicker with it. */
const BREATH_SEC = 3.6
/** How far from Sema the pointer turns its eyes most of the way: the eyes saturate smoothly beyond it. */
const FOLLOW_REACH_PX = 220
/** How far (bloub units) Sema must be pulled before it looks carried about. */
const DRAG_MOOD_PULL = 10
/** How long and how much a pulled body stretches along the pull, at most (it was 0.24: the owner found it weird, N28). */
const MAX_STRETCH = 0.16
/** A press that moves less than this (CSS px) is a poke; more, and Sema is being carried, so the squish lets go. */
const POKE_SLOP_PX = 7
/** How flat a pressed Sema sits while the finger or button stays down. */
const PRESS_SQUASH = 0.9
/** On a phone a touch that starts moving sooner than this, mostly up or down, is the page scrolling, not a grab. */
const GRAB_HOLD_MS = 140
const RELEASE_REACTION: PokeReaction = { state: 'idle', expression: 'happy', dur: 1.2 }
/** How long Sema keeps watching where a finger lifted. */
const TOUCH_LOOK_MS = 700
const TAIL_VB_TOP = -130
const TAIL_VB_HEIGHT = 456

type ResolvedBehavior = {
  engineState: StateId
  expressionOverride?: SemaExpressionName
  bobAmp?: number
  bobFreq?: number
  nodPitchAmp?: number
  speakBounce?: boolean
}

function resolveSemaBehavior(state: PixelSemaState): ResolvedBehavior {
  switch (state) {
    case 'speaking':
      return { engineState: 'idle', expressionOverride: 'attentive', speakBounce: true }
    case 'guiding':
      return { engineState: 'idle', expressionOverride: 'curious', bobAmp: 3.5, bobFreq: 2.0 }
    case 'nodding':
      return { engineState: 'idle', expressionOverride: 'proud', nodPitchAmp: 12 }
    case 'bobbing':
      return { engineState: 'idle', expressionOverride: 'happy', bobAmp: 5.5, bobFreq: 2.3 }
    case 'nudge':
      return { engineState: 'notify' }
    case 'celebrate':
      return { engineState: 'checkbox' }
    case 'focus':
      return { engineState: 'idle', expressionOverride: 'attentive' }
    case 'spinner':
      return { engineState: 'thinking' }
    default:
      return { engineState: state }
  }
}

type PokeReaction = { state: StateId; expression?: SemaExpressionName; dur: number }

const POKE_REACTIONS: PokeReaction[] = [
  { state: 'idle', expression: 'happy', dur: 1.25 },
  { state: 'wink', dur: 1.35 },
  { state: 'idle', expression: 'curious', dur: 1.25 },
  { state: 'idle', expression: 'shy', dur: 1.3 },
  { state: 'idle', expression: 'surprised', dur: 1.2 },
  { state: 'idle', expression: 'proud', dur: 1.3 },
  { state: 'checkbox', dur: 1.45 },
  { state: 'idle', expression: 'laughing', dur: 1.35 },
  { state: 'idle', expression: 'excited', dur: 1.3 },
  { state: 'idle', expression: 'unimpressed', dur: 1.3 },
]

function detectDark(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.getAttribute('data-theme') === 'dark'
}

/**
 * CSS pixels per art pixel, from the stage height: the #103 sizes the owner
 * prefers (chunky pixels on small Sema, 2 px minimum).
 */
export function chooseArtPixelSize(heightPx: number): number {
  if (heightPx >= 260) return 5
  if (heightPx >= 190) return 4
  if (heightPx >= 135) return 3
  return 2
}

/**
 * Approved lit pixel-art Sema (from origin/trial/sema-pixel commit 75abcc9,
 * trial/sema/lit-before/). Drives bloub's BotEngine and renders the three
 * crisp pixel-art canvas layers (ground shadow, comma tail, lit head).
 */
export function PixelSema({
  variant = 'full',
  state = 'idle',
  expression = 'neutral',
  shape = 'classic',
  tail = DEFAULT_TAIL,
  size = 120,
  skin = 'blueberry',
  interactive = false,
  followCursor = true,
  lookAt = null,
  speakLevel = 0,
  showTail = true,
  className,
  ariaLabel = 'Sema, your Syntax companion',
  onPoke,
  dragLaunchThresholdPx,
  onDragLaunch,
  animationPaused = false,
  decorative = false,
  edge = 'pixel',
  blinkKey = 0,
}: PixelSemaProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const groundRef = useRef<HTMLCanvasElement | null>(null)
  const hookRef = useRef<HTMLCanvasElement | null>(null)
  const headRef = useRef<HTMLCanvasElement | null>(null)

  const engineRef = useRef<BotEngine | null>(null)
  if (!engineRef.current) {
    engineRef.current = new BotEngine(R)
    engineRef.current.float = false
  }
  const rendererRef = useRef<LitRenderer | null>(null)

  const clampedSize = Math.max(MIN_SEMA_SIZE, Math.round(size))
  const isFace = variant === 'face'
  const effectiveShowTail = isFace ? false : showTail

  const statePropRef = useRef(state)
  const exprPropRef = useRef(expression)
  const shapePropRef = useRef(shape)
  const tailPropRef = useRef(tail)
  const skinPropRef = useRef(skin)
  const variantRef = useRef<PixelSemaVariant>(variant)
  const edgeRef = useRef<HeadEdge>(edge)
  const followRef = useRef(followCursor)
  const lookAtRef = useRef(lookAt)
  const speakLevelRef = useRef(speakLevel)
  const breatheRef = useRef(true)
  breatheRef.current = !usePrefersReducedMotion()
  const showTailRef = useRef(effectiveShowTail)
  const onPokeRef = useRef(onPoke)
  const dragLaunchThreshRef = useRef(dragLaunchThresholdPx)
  const onDragLaunchRef = useRef(onDragLaunch)
  const blinkKeyRef = useRef(blinkKey)

  statePropRef.current = state
  exprPropRef.current = expression
  shapePropRef.current = shape
  tailPropRef.current = tail
  skinPropRef.current = skin
  variantRef.current = variant
  edgeRef.current = edge
  followRef.current = followCursor
  lookAtRef.current = lookAt
  speakLevelRef.current = speakLevel
  showTailRef.current = effectiveShowTail
  onPokeRef.current = onPoke
  dragLaunchThreshRef.current = dragLaunchThresholdPx
  onDragLaunchRef.current = onDragLaunch
  blinkKeyRef.current = blinkKey

  const vbTop = effectiveShowTail ? TAIL_VB_TOP : -VB
  const vbHeight = effectiveShowTail ? TAIL_VB_HEIGHT : VB * 2
  const stageHeight = isFace
    ? clampedSize
    : effectiveShowTail
      ? Math.round(clampedSize * 1.28)
      : clampedSize
  const stageWidth = isFace
    ? clampedSize
    : effectiveShowTail
      ? Math.round(stageHeight * ((VB * 2) / vbHeight))
      : clampedSize
  const faceInnerSize = Math.max(16, clampedSize - 4)
  // In a round frame each shape is fitted by its widest point, so a star's points stay inside the circle.
  const widest = useMemo(() => (isFace ? Math.max(1, ...resolveShapeRadii(shape)) : 1), [isFace, shape])
  const scale = isFace ? (faceInnerSize * FACE_FILL) / (R * widest) : stageHeight / vbHeight
  const ox = isFace ? clampedSize * 0.5 : VB * scale
  const oy = isFace ? clampedSize * 0.5 : -vbTop * scale
  const artPx = chooseArtPixelSize(stageHeight)

  const geomRef = useRef({ stageWidth, stageHeight, scale, ox, oy, artPx, left: 0, top: 0 })
  geomRef.current.stageWidth = stageWidth
  geomRef.current.stageHeight = stageHeight
  geomRef.current.scale = scale
  geomRef.current.ox = ox
  geomRef.current.oy = oy
  geomRef.current.artPx = artPx

  const isDarkRef = useRef<boolean>(detectDark())
  const centerCacheRef = useRef<{ cx: number; cy: number; width: number; valid: boolean }>({
    cx: 0,
    cy: 0,
    width: stageWidth,
    valid: false,
  })

  const physRef = useRef({
    clock: 0,
    dragging: false,
    tailGrabbing: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    lastClientX: 0,
    lastClientY: 0,
    lastMoveTs: 0,
    velX: 0,
    velY: 0,
    maxDistPx: 0,
    targetDx: 0,
    targetDy: 0,
    dx: 0,
    dy: 0,
    vx: 0,
    vy: 0,
    pokeScaleY: 1,
    pokeVy: 0,
    /** A finger or button is down on Sema: the body squishes at once and holds it until let go. */
    pressed: false,
    /** A touch not yet known to be a grab or a scroll (see onTouchMove). */
    touchUndecided: false,
    pressedAt: 0,
    tailX: 0,
    tailY: 0,
    tailVx: 0,
    tailVy: 0,
    tailYaw: 0,
    tailYawV: 0,
    tailPitch: 0,
    tailPitchV: 0,
    tailRoll: 0,
    tailRollV: 0,
    tailBodyRot: 0,
    tailSx: 1,
    tailSy: 1,
    tailAlpha: 1,
    tailScale: 1,
    cursorX: 0,
    cursorY: 0,
    hasCursor: false,
    /** When a finger lifted, Sema stops watching where it was at this time (performance.now ms). */
    cursorUntil: Infinity,
    overrideReaction: null as PokeReaction | null,
    overrideUntil: 0,
    pokeIndex: 0,
    peakPullMag: 0,
    latestFrame: null as RigFrame | null,
    pullX: 0,
    pullY: 0,
    tailMoved: 0,
    flick: new Spring(0, 130, 8.5),
    grabX: new Spring(0, 170, 14),
    grabY: new Spring(0, 170, 14),
    extraFace: null as string | null,
    extraFaceUntil: 0,
  })

  const mountedSyncRef = useRef(false)
  useEffect(() => {
    if (!mountedSyncRef.current) {
      mountedSyncRef.current = true
      return
    }
    const p = physRef.current
    p.overrideReaction = null
    p.overrideUntil = 0
    p.pokeScaleY = 0.91
    p.pokeVy = 3.3
  }, [expression, state, shape, tail])

  useEffect(() => {
    isDarkRef.current = detectDark()
    const obs = new MutationObserver(() => {
      isDarkRef.current = detectDark()
    })
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])

  const refreshBoundsRef = useRef<() => void>(() => {})
  const detachWindowDragRef = useRef<() => void>(() => {})
  const lastHandledEventRef = useRef<Event | null>(null)

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const updateCache = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        geomRef.current.left = rect.left
        geomRef.current.top = rect.top
        centerCacheRef.current = {
          cx: rect.left + rect.width * 0.5,
          cy: rect.top + rect.height * (showTailRef.current ? 0.37 : 0.5),
          width: rect.width,
          valid: true,
        }
      }
    }
    refreshBoundsRef.current = updateCache
    updateCache()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateCache) : null
    ro?.observe(el)
    window.addEventListener('resize', updateCache, { passive: true })
    window.addEventListener('scroll', updateCache, { passive: true, capture: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', updateCache)
      window.removeEventListener('scroll', updateCache, true)
    }
  }, [clampedSize, effectiveShowTail, isFace])

  useEffect(() => {
    return () => {
      detachWindowDragRef.current()
    }
  }, [])

  // On a phone the page must still scroll when a swipe starts on Sema. Sema leaves panning to the browser and decides on
  // the first move of a touch: a touch that rested on Sema first, or moves sideways, is a grab, and from then on Sema
  // keeps the page still; a quick swipe up or down lets go of Sema and scrolls the page (N119).
  const dragRef = useRef<{ move: typeof applyDragMove; finish: typeof finishActiveDrag } | null>(null)
  useEffect(() => {
    const el = hostRef.current
    if (!el || !interactive) return
    const onTouchMove = (e: TouchEvent) => {
      const p = physRef.current
      if (p.pointerId === -1) return
      if (!p.touchUndecided) {
        if ((p.dragging || p.tailGrabbing) && e.cancelable) e.preventDefault()
        return
      }
      const t = e.touches[0]
      if (!t) return
      const dx = t.clientX - p.startClientX, dy = t.clientY - p.startClientY
      const rested = performance.now() - p.pressedAt >= GRAB_HOLD_MS
      p.touchUndecided = false
      if ((rested || Math.abs(dx) > Math.abs(dy)) && e.cancelable) {
        e.preventDefault()
        dragRef.current?.move(p.pointerId, 'touch', 1, t.clientX, t.clientY)
      } else {
        dragRef.current?.finish(p.pointerId, p.lastClientX, p.lastClientY, true)
      }
    }
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onTouchMove)
  }, [interactive])

  // Pointer input reaches the eyes only while Sema is following: following the cursor is on and nothing else (a look
  // target, a drag) is steering the look. The listener below only records where the pointer is, so Sema knows it the
  // moment following starts; the one place that reads it is the follow branch of the look, which runs only when
  // `following` holds (faceState.ts).
  const following = followCursor && lookAt == null
  useEffect(() => {
    if (!followCursor) {
      physRef.current.hasCursor = false
      return
    }
    let lastRectRefresh = 0
    const seePointer = (e: PointerEvent) => {
      const p = physRef.current
      p.cursorX = e.clientX
      p.cursorY = e.clientY
      p.hasCursor = true
      p.cursorUntil = Infinity
      const now = performance.now()
      if (now - lastRectRefresh > 450) {
        lastRectRefresh = now
        refreshBoundsRef.current()
      }
    }
    // A finger leaves no cursor behind: Sema watches it while it touches and for a moment after, then looks away
    // again, instead of staring at the last place touched (bloub ignores touch for that reason).
    const letGo = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') physRef.current.cursorUntil = performance.now() + TOUCH_LOOK_MS
    }
    const onLeave = () => {
      physRef.current.hasCursor = false
    }
    window.addEventListener('pointermove', seePointer, { passive: true })
    window.addEventListener('pointerdown', seePointer, { passive: true })
    window.addEventListener('pointerup', letGo, { passive: true })
    window.addEventListener('pointercancel', letGo, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', seePointer)
      window.removeEventListener('pointerdown', seePointer)
      window.removeEventListener('pointerup', letGo)
      window.removeEventListener('pointercancel', letGo)
      document.removeEventListener('pointerleave', onLeave)
      physRef.current.hasCursor = false
    }
  }, [followCursor])

  useLayoutEffect(() => {
    if (groundRef.current && hookRef.current && headRef.current && !rendererRef.current) {
      rendererRef.current = new LitRenderer(groundRef.current, hookRef.current, headRef.current)
    }

    let raf = 0
    let lastTs = performance.now()
    let lastEngineState: StateId | null = null
    let lastExprKey: SemaExpressionName | null = null
    let lastShapeKey: SemaShapeName | null = null
    let lastTailKey: SemaTailName | null = null
    let lastFaceKey = ''
    let lastBlinkKey = blinkKeyRef.current

    const stepFrame = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTs) * 0.001))
      lastTs = nowMs

      const p = physRef.current
      p.clock += dt
      const clock = p.clock
      const engine = engineRef.current!

      let activeState = statePropRef.current
      let activeExpr = exprPropRef.current
      const livePullMag = Math.hypot(p.targetDx, p.targetDy)
      const tailPullMag = Math.hypot(p.pullX, p.pullY)
      if (p.tailGrabbing && tailPullMag > 8) {
        activeState = 'idle'
        activeExpr = 'shy'
      } else if (p.dragging && Math.max(p.peakPullMag, livePullMag) > DRAG_MOOD_PULL) {
        // Carried about, Sema is delighted, one mood for the whole drag, kept even when brought back near its place. It
        // used to change mood with how far and how long it was pulled (surprised, scared, sad, angry), so its face
        // flipped every few frames (N119).
        p.peakPullMag = Math.max(p.peakPullMag, livePullMag)
        activeState = 'idle'
        activeExpr = 'excited'
      } else if (p.pressed && p.maxDistPx < POKE_SLOP_PX) {
        activeState = 'idle'
        activeExpr = 'surprised'
      } else if (p.overrideReaction && clock < p.overrideUntil) {
        activeState = p.overrideReaction.state
        if (p.overrideReaction.expression) activeExpr = p.overrideReaction.expression
      } else if (p.overrideReaction && clock >= p.overrideUntil) {
        p.overrideReaction = null
      }

      const beh = resolveSemaBehavior(activeState)
      const nextExprKey = beh.expressionOverride ?? activeExpr
      const nextShapeKey = shapePropRef.current
      const nextTailKey = tailPropRef.current

      if (beh.engineState !== lastEngineState) {
        engine.setState(beh.engineState, clock)
        lastEngineState = beh.engineState
      }
      if (nextExprKey !== lastExprKey) {
        engine.setExpression(resolveExpression(nextExprKey), clock)
        lastExprKey = nextExprKey
      }
      if (nextShapeKey !== lastShapeKey) {
        engine.setShape(resolveShapeRadii(nextShapeKey), clock)
        lastShapeKey = nextShapeKey
      }
      if (nextTailKey !== lastTailKey) {
        engine.setTail(resolveTailProfile(nextTailKey), clock)
        lastTailKey = nextTailKey
      }

      if (blinkKeyRef.current !== lastBlinkKey) {
        lastBlinkKey = blinkKeyRef.current
        engine.blink(clock)
      }

      // The look is aimed every frame, as bloub aims it: the engine glides toward each new aim from where it is. Aimed only
      // 25 times a second, every new aim restarted that glide at full speed, so the eyes moved in small surges (N119).
      const isFaceLook = variantRef.current === 'face'
      let lookYaw = 0
      let lookPitch = 0
      let lookMix = 0
      let lookWander = 0.12
      const levelRoll = isFaceLook ? 1 : 0

      if (p.tailGrabbing) {
        lookYaw = clamp((p.pullX / 30) * 14, -15, 15)
        lookPitch = clamp(-4 - (p.pullY / 28) * 5, -10, 4)
        lookMix = 0.72
      } else if (p.dragging) {
        lookYaw = clamp((p.dx / 44) * 20, -22, 22)
        lookPitch = clamp((-p.dy / 44) * 16, -18, 18)
        lookMix = 0.95
      } else if (lookAtRef.current) {
        lookYaw = clamp(lookAtRef.current.x * 34, -36, 36)
        lookPitch = clamp(-lookAtRef.current.y * 28, -30, 30)
        lookMix = 0.92
      } else if (beh.nodPitchAmp) {
        lookYaw = 4
        lookPitch = 6 + Math.sin(clock * Math.PI * 2 * 1.45) * beh.nodPitchAmp
        lookMix = 0.85
      } else if (followRef.current && !lookAtRef.current && p.hasCursor && performance.now() < p.cursorUntil && centerCacheRef.current.valid) {
        // Saturates smoothly instead of hitting a clamp, so the eyes never stop dead at one distance and jump at another.
        const { cx, cy } = centerCacheRef.current
        lookYaw = Math.tanh((p.cursorX - cx) / FOLLOW_REACH_PX) * 30
        lookPitch = -Math.tanh((p.cursorY - cy) / FOLLOW_REACH_PX) * 24
        lookMix = 0.88
      } else if (isFaceLook) {
        lookYaw = 0
        lookPitch = 0
        lookMix = 1
        lookWander = 0.12
      }

      if (lookMix > 0.01) {
        engine.setLook({ yaw: lookYaw, pitch: lookPitch, mix: lookMix, spin: 0, wander: lookWander, levelRoll }, clock)
      } else {
        engine.setLook(null, clock)
      }

      const f = engine.sample(clock)

      const kPos = p.dragging ? 240 : 195
      const dPos = p.dragging ? 20 : 12.5
      p.vx += ((p.targetDx - p.dx) * kPos - p.vx * dPos) * dt
      p.vy += ((p.targetDy - p.dy) * kPos - p.vy * dPos) * dt
      p.dx += p.vx * dt
      p.dy += p.vy * dt

      p.pokeVy += (((p.pressed && p.maxDistPx < POKE_SLOP_PX ? PRESS_SQUASH : 1) - p.pokeScaleY) * 240 - p.pokeVy * 14) * dt
      p.pokeScaleY += p.pokeVy * dt

      let extraY = 0
      let extraScaleY = 1
      // Breathing: a whole Sema at rest rises a little and settles every few seconds, the tail following a beat later on
      // its spring. Calm enough to sit beside a lesson; a face in its round frame keeps still, and nothing breathes when the
      // person asks for less motion (plan/design/sema.md, "Motion").
      if (breatheRef.current && variantRef.current === 'full' && !beh.bobAmp && !p.dragging) {
        if (Math.sin(clock * Math.PI * 2 / BREATH_SEC) > 0) extraY -= geomRef.current.artPx / geomRef.current.scale
      }
      if (beh.bobAmp && beh.bobFreq) {
        extraY += Math.sin(clock * Math.PI * 2 * beh.bobFreq) * beh.bobAmp
      }
      if (beh.speakBounce && speakLevelRef.current > 0.05) {
        const pulse = Math.sin(clock * 14) * 0.5 + 0.5
        extraScaleY += pulse * 0.045 * speakLevelRef.current
        extraY -= pulse * 3.5 * speakLevelRef.current
      }

      const isFaceMode = variantRef.current === 'face'
      const headX = p.dx
      const headY = p.dy + extraY
      const pullMag = Math.hypot(p.dx, p.dy)
      const pullAngleRad = Math.atan2(p.dy, p.dx)
      const stretchAmt = isFaceMode
        ? Math.min(0.12, pullMag * 0.01)
        : Math.min(MAX_STRETCH, pullMag * 0.0032)
      const stretchX = 1 + stretchAmt
      const pokeSy = isFaceMode
        ? clamp(p.pokeScaleY, 0.86, 1.14)
        : clamp(p.pokeScaleY, 0.74, 1.24) * extraScaleY
      const pokeSx = 1 / Math.sqrt(pokeSy)

      const pose3d = f.pose3d
      const semi = f.semicolon
      const choreo = semi.choreo
      const followLagX = pose3d.offX * R + choreo.extraOffX - headX * 0.14
      const followLagY =
        pose3d.offY * R +
        choreo.extraOffY -
        Math.min(0, headY) * 0.14 +
        (headY > 0 ? headY * 0.28 + stretchAmt * 65 : 0)
      p.tailVx += ((followLagX - p.tailX) * 190 - p.tailVx * 15) * dt
      p.tailVy += ((followLagY - p.tailY) * 190 - p.tailVy * 15) * dt
      p.tailX += p.tailVx * dt
      p.tailY += p.tailVy * dt

      const targetYaw = pose3d.yaw + choreo.extraYaw + clamp((headX - p.tailX) * 0.45, -18, 18)
      const targetPitch = pose3d.pitch + choreo.extraPitch
      const targetRoll = pose3d.roll + choreo.extraRoll + clamp((headX - p.tailX) * 0.35, -14, 14)
      p.tailYawV += ((targetYaw - p.tailYaw) * 125 - p.tailYawV * 13) * dt
      p.tailPitchV += ((targetPitch - p.tailPitch) * 125 - p.tailPitchV * 13) * dt
      p.tailRollV += ((targetRoll - p.tailRoll) * 135 - p.tailRollV * 13.5) * dt
      p.tailYaw += p.tailYawV * dt
      p.tailPitch += p.tailPitchV * dt
      p.tailRoll += p.tailRollV * dt

      const lerpK = Math.min(1, dt * 13)
      p.tailBodyRot += (pose3d.rot - p.tailBodyRot) * lerpK
      const targetSx = 1 + (pose3d.sx - 1) * 0.72
      const targetSy = 1 + (pose3d.sy - 1) * 0.72
      p.tailSx += (targetSx - p.tailSx) * lerpK
      p.tailSy += (targetSy - p.tailSy) * lerpK

      const tailGoal = showTailRef.current ? choreo.alphaMult : 0
      p.tailAlpha += (tailGoal - p.tailAlpha) * Math.min(1, dt * 11)
      const scaleGoal = showTailRef.current ? choreo.scaleMult : 0.45
      p.tailScale += (scaleGoal - p.tailScale) * Math.min(1, dt * 11)

      if (p.extraFace && clock >= p.extraFaceUntil) {
        p.extraFace = null
      }

      const rigFrame: RigFrame = {
        f,
        clock,
        dt,
        headX,
        headY,
        angle: pullAngleRad,
        stretch: stretchAmt > 0.002 ? stretchX : 1,
        pokeX: pokeSx,
        pokeY: pokeSy,
        expr: nextExprKey,
        dragging: p.dragging && livePullMag > 1,
        reacting: Boolean(p.overrideReaction),
        speak: beh.speakBounce ? speakLevelRef.current : 0,
        tail: {
          t: clock,
          yaw: p.tailYaw,
          pitch: p.tailPitch,
          roll: p.tailRoll,
          rot: p.tailBodyRot,
          x: p.tailX,
          y: p.tailY,
          sx: p.tailSx,
          sy: p.tailSy,
          scale: p.tailScale,
          alpha: p.tailAlpha,
        },
      }
      p.latestFrame = rigFrame

      const renderer = rendererRef.current
      if (renderer) {
        const g = geomRef.current
        renderer.draw(
          rigFrame,
          {
            skin: skinPropRef.current,
            face: p.extraFace,
            lid: 0,
            flick: p.flick.step(0, dt),
            grab: {
              x: p.grabX.step(p.pullX, dt),
              y: p.grabY.step(p.pullY, dt),
            },
            dark: isDarkRef.current,
            faceOnly: isFaceMode,
            edge: edgeRef.current,
          },
          {
            ox: g.ox,
            oy: g.oy,
            scale: g.scale,
            px: g.artPx,
            dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
            left: g.left,
            top: g.top,
          },
        )
        // The face state, for tests and the audit: it changes exactly when the face does (faceState.ts).
        if (renderer.faceKey !== lastFaceKey && hostRef.current) {
          lastFaceKey = renderer.faceKey
          hostRef.current.dataset.semaFace = lastFaceKey
        }
      }
    }

    if (animationPaused) {
      stepFrame(lastTs)
      return
    }

    // Stop requesting frames when off screen, in a kept-alive tab, or in a hidden
    // browser tab, and restart immediately on return (#130).
    let onScreen = true
    let running = false
    const host = hostRef.current
    const canRun = () => onScreen && !document.hidden

    const tick = (nowMs: number) => {
      if (!canRun()) {
        running = false
        raf = 0
        return
      }
      raf = requestAnimationFrame(tick)
      stepFrame(nowMs)
    }

    const start = () => {
      if (running || !canRun()) return
      running = true
      lastTs = performance.now()
      raf = requestAnimationFrame(tick)
    }

    const seen =
      host && typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(entries => {
            onScreen = entries.some(entry => entry.isIntersecting)
            start()
          })
        : null
    if (seen && host) seen.observe(host)
    const onVisibility = () => start()
    document.addEventListener('visibilitychange', onVisibility)

    running = true
    tick(lastTs)
    return () => {
      running = false
      cancelAnimationFrame(raf)
      seen?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [animationPaused])

  const isOverTail = (clientX: number, clientY: number, pointerType: string): boolean => {
    const renderer = rendererRef.current
    const r = physRef.current.latestFrame
    const el = hostRef.current
    if (!renderer || !r || !el || r.tail.alpha < 0.5 || renderer.balls.length === 0) return false
    const rect = el.getBoundingClientRect()
    const g = geomRef.current
    const x = clientX - rect.left
    const y = clientY - rect.top
    const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
    const slop = pointerType === 'touch' ? 10 : 6

    const hx = g.ox + r.headX * g.scale
    const hy = g.oy + r.headY * g.scale
    const headRadiusPx = R * g.scale
    const distHead = Math.hypot(x - hx, y - hy)
    if (distHead < headRadiusPx * 0.85 && y <= hy + headRadiusPx * 0.72) {
      return false
    }

    let minTailEdge = Infinity
    for (const b of renderer.balls) {
      const pt = apply(M, b.x, b.y)
      const d =
        Math.hypot(x - g.ox - (r.headX + pt.x) * g.scale, y - g.oy - (r.headY + pt.y) * g.scale) -
        b.r * g.scale
      if (d < minTailEdge) minTailEdge = d
    }
    return minTailEdge < slop
  }

  const triggerPoke = (fromPress: boolean) => {
    const p = physRef.current
    // From a press the body is already squished, so it springs up out of it. From the keyboard it dips first: the spring
    // makes the squash, so nothing jumps between two frames.
    p.pokeVy += fromPress ? 3.4 : -6
    p.flick.v += 160
    const reaction = POKE_REACTIONS[p.pokeIndex % POKE_REACTIONS.length]!
    p.pokeIndex += 1
    p.overrideReaction = reaction
    p.overrideUntil = p.clock + reaction.dur
    onPokeRef.current?.()
  }

  const applyDragMove = (
    pointerId: number,
    pointerType: string,
    buttons: number,
    clientX: number,
    clientY: number,
  ) => {
    const p = physRef.current
    if (p.pointerId !== pointerId) return
    if (pointerType === 'mouse' && buttons === 0) {
      finishActiveDrag(pointerId, clientX, clientY, true)
      return
    }

    if (p.tailGrabbing && !p.touchUndecided) {
      const g = geomRef.current
      const dx = (clientX - p.startClientX) / g.scale
      const dy = (clientY - p.startClientY) / g.scale
      const l = Math.hypot(dx, dy)
      p.tailMoved = Math.max(p.tailMoved, l)
      p.maxDistPx = Math.max(p.maxDistPx, Math.hypot(clientX - p.startClientX, clientY - p.startClientY))
      p.lastClientX = clientX
      p.lastClientY = clientY
      p.pullX = 30 * Math.tanh(dx / 56)
      p.pullY = dy >= 0 ? 28 * Math.tanh(dy / 56) : -10 * Math.tanh(-dy / 45)
      p.targetDx = p.pullX * 0.2
      p.targetDy = Math.max(0, p.pullY * 0.14)
      return
    }

    if (!p.dragging || p.touchUndecided) return
    const now = performance.now()
    const dtMove = Math.max(8, now - p.lastMoveTs) * 0.001
    p.velX = (clientX - p.lastClientX) / dtMove
    p.velY = (clientY - p.lastClientY) / dtMove
    p.lastClientX = clientX
    p.lastClientY = clientY
    p.lastMoveTs = now

    const dxPx = clientX - p.startClientX
    const dyPx = clientY - p.startClientY
    const dist = Math.hypot(dxPx, dyPx)
    if (dist > p.maxDistPx) p.maxDistPx = dist

    const rectW = Math.max(36, centerCacheRef.current.width || stageWidth)
    const unitScale = (VB * 2) / rectW
    const isFaceDrag = variantRef.current === 'face'
    const maxPull = isFaceDrag ? 14 : 50
    const pullGain = isFaceDrag ? 0.42 : 0.56
    const rawX = dxPx * unitScale * pullGain
    const rawY = dyPx * unitScale * pullGain
    const rawMag = Math.hypot(rawX, rawY)
    if (rawMag > 0.001) {
      const damped = maxPull * Math.tanh(rawMag / (isFaceDrag ? 28 : maxPull))
      p.targetDx = (rawX / rawMag) * damped
      p.targetDy = (rawY / rawMag) * damped
    } else {
      p.targetDx = 0
      p.targetDy = 0
    }
  }

  const finishActiveDrag = (
    pointerId: number,
    clientX: number,
    clientY: number,
    cancelled: boolean,
  ) => {
    const p = physRef.current
    if (p.pointerId === -1 || (pointerId !== -1 && p.pointerId !== pointerId)) return
    const activeId = p.pointerId
    detachWindowDragRef.current()
    try {
      hostRef.current?.releasePointerCapture(activeId)
    } catch {
      // ignore
    }

    p.pointerId = -1
    p.pressed = false
    p.touchUndecided = false

    if (p.tailGrabbing) {
      const strong = p.tailMoved > 10
      const releasedPullX = p.pullX
      p.tailGrabbing = false
      p.targetDx = 0
      p.targetDy = 0
      p.pullX = 0
      p.pullY = 0
      if (!cancelled) {
        p.flick.v += strong ? clamp(-releasedPullX * 2.2, -110, 110) : 160
        p.extraFace = 'giggle'
        p.extraFaceUntil = p.clock + (strong ? 1.4 : 1.0)
      }
      return
    }

    if (!p.dragging) return
    p.dragging = false
    p.targetDx = 0
    p.targetDy = 0

    if (cancelled) return

    const thresh = dragLaunchThreshRef.current
    const dxPx = clientX - p.startClientX
    const dyPx = clientY - p.startClientY
    if (thresh && p.maxDistPx >= thresh && onDragLaunchRef.current) {
      onDragLaunchRef.current({
        clientX,
        clientY,
        vx: p.velX || dxPx * 3,
        vy: p.velY || dyPx * 3,
      })
      return
    }

    if (p.maxDistPx < POKE_SLOP_PX) {
      triggerPoke(true)
    } else {
      // Let go, it bounces back and is pleased about it.
      p.pokeVy += 3.1
      p.overrideReaction = RELEASE_REACTION
      p.overrideUntil = p.clock + RELEASE_REACTION.dur
    }
  }

  dragRef.current = { move: applyDragMove, finish: finishActiveDrag }

  const attachWindowDrag = () => {
    detachWindowDragRef.current()
    const onWinMove = (ev: PointerEvent) => {
      if (lastHandledEventRef.current === ev) return
      lastHandledEventRef.current = ev
      applyDragMove(ev.pointerId, ev.pointerType, ev.buttons, ev.clientX, ev.clientY)
    }
    const onWinUp = (ev: PointerEvent) => {
      if (lastHandledEventRef.current === ev) return
      lastHandledEventRef.current = ev
      finishActiveDrag(ev.pointerId, ev.clientX, ev.clientY, false)
    }
    const onWinCancel = (ev: PointerEvent) => {
      if (lastHandledEventRef.current === ev) return
      lastHandledEventRef.current = ev
      finishActiveDrag(ev.pointerId, ev.clientX, ev.clientY, true)
    }
    const onWinBlur = () => {
      const p = physRef.current
      finishActiveDrag(-1, p.lastClientX, p.lastClientY, true)
    }
    window.addEventListener('pointermove', onWinMove)
    window.addEventListener('pointerup', onWinUp)
    window.addEventListener('pointercancel', onWinCancel)
    window.addEventListener('blur', onWinBlur)
    detachWindowDragRef.current = () => {
      window.removeEventListener('pointermove', onWinMove)
      window.removeEventListener('pointerup', onWinUp)
      window.removeEventListener('pointercancel', onWinCancel)
      window.removeEventListener('blur', onWinBlur)
      detachWindowDragRef.current = () => {}
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const p = physRef.current
    if (p.pointerId !== -1) return

    e.stopPropagation()
    e.preventDefault()
    refreshBoundsRef.current()

    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore synthetic events
    }

    p.pointerId = e.pointerId
    p.startClientX = e.clientX
    p.startClientY = e.clientY
    p.lastClientX = e.clientX
    p.lastClientY = e.clientY
    p.lastMoveTs = performance.now()
    p.velX = 0
    p.velY = 0
    p.maxDistPx = 0
    p.pressed = true
    p.pressedAt = performance.now()
    p.touchUndecided = e.pointerType === 'touch'

    attachWindowDrag()

    if (isOverTail(e.clientX, e.clientY, e.pointerType)) {
      p.tailGrabbing = true
      p.dragging = false
      p.tailMoved = 0
      p.pullX = 0
      p.pullY = 0
      return
    }

    p.dragging = true
    p.tailGrabbing = false
    p.peakPullMag = 0
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastHandledEventRef.current === e.nativeEvent) return
    lastHandledEventRef.current = e.nativeEvent
    applyDragMove(e.pointerId, e.pointerType, e.buttons, e.clientX, e.clientY)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastHandledEventRef.current === e.nativeEvent) return
    lastHandledEventRef.current = e.nativeEvent
    finishActiveDrag(e.pointerId, e.clientX, e.clientY, false)
  }

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastHandledEventRef.current === e.nativeEvent) return
    lastHandledEventRef.current = e.nativeEvent
    finishActiveDrag(e.pointerId, e.clientX, e.clientY, true)
  }

  const handleLostPointerCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = physRef.current
    if (p.pointerId === e.pointerId && (p.dragging || p.tailGrabbing)) {
      finishActiveDrag(e.pointerId, p.lastClientX, p.lastClientY, true)
    }
  }

  return (
    <div
      ref={hostRef}
      style={{ width: stageWidth, height: stageHeight }}
      className={`sx-pixel-sema${isFace ? ' sx-pixel-sema-face' : ''}${interactive ? ' is-interactive' : ''}${className ? ` ${className}` : ''}`}
      data-sema-renderer="pixel"
      data-sema-skin={skin}
      data-sema-variant={variant}
      data-sema-size={clampedSize}
      data-sema-following={following ? 'true' : 'false'}
      data-sema-shape={shape}
      data-sema-tail={tail}
      data-sema-expression={expression}
      data-sema-state={state}
      role={decorative ? undefined : interactive ? 'button' : 'img'}
      tabIndex={decorative ? -1 : interactive ? 0 : undefined}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : ariaLabel}
      onKeyDown={e => {
        if (!interactive || decorative || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        triggerPoke(false)
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handleLostPointerCapture}
    >
      <canvas
        ref={groundRef}
        className="sx-pixel-sema-layer"
        style={isFace ? { display: 'none' } : undefined}
        aria-hidden="true"
      />
      <canvas
        ref={hookRef}
        className="sx-pixel-sema-layer"
        style={isFace ? { display: 'none' } : undefined}
        aria-hidden="true"
      />
      <canvas ref={headRef} className="sx-pixel-sema-layer" aria-hidden="true" />
    </div>
  )
}
