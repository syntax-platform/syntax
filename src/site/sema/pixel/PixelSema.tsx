import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePageVisible } from '../../frame/pageVisibility'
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
  type StateId,
} from '../bloub'
import { LookController } from './face'
import {
  claimIdleCaptureSlot,
  createIdlePlaybackState,
  playIdleFrame,
  resetIdlePlaybackState,
  sharedSemaIdleCache,
  type IdleCycleConfig,
  type IdlePlaybackState,
} from './idleCache'
import { Spring, apply, clamp, deform } from './math'
import { LitRenderer, type RigFrame } from './renderer'
import { FRONT, playSemaMove, type SemaMove, type SemaRotation } from './turn'
import {
  SEMA_STRETCH_PRESETS,
  clampSemaSize,
  resolveArtPixelSize,
  selectSemaTier,
  type SemaStretchPreset,
  type SemaTier,
  type SemaVariant,
} from './tiers'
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

export interface PixelSemaRenderInfo {
  headCanvas: HTMLCanvasElement | null
  hookCanvas: HTMLCanvasElement | null
  groundCanvas: HTMLCanvasElement | null
  tier: SemaTier
  lookX: number
  lookY: number
  headTiltX: number
  headTiltY: number
  squashed: false | 'tight' | 'extreme'
  clock: number
}

export interface PixelSemaProps {
  state?: PixelSemaState
  expression?: SemaExpressionName
  shape?: SemaShapeName
  tail?: SemaTailName
  size?: number
  variant?: SemaVariant
  skin?: PixelSemaSkin
  interactive?: boolean
  followCursor?: boolean
  /** When true, Sema pays attention and follows the pointer anywhere on the page. */
  attention?: boolean
  onAttentionChange?: (active: boolean) => void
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
  rotation?: SemaRotation
  move?: SemaMove
  decorative?: boolean
  /** Preset deformation for testing / dev bench. */
  stretchPreset?: SemaStretchPreset
  /** Explicit blink lid amount in [0, 1] for testing / dev bench. */
  lidOverride?: number
  /** Explicit device pixel ratio (1 or 2) for dev bench. */
  dprOverride?: 1 | 2
  /** Incrementing counter to advance one animation frame while paused. */
  stepSignal?: number
  /** Callback fired after each rendered frame (used by dev bench zoom view). */
  onFrameRender?: (info: PixelSemaRenderInfo) => void
}

const R = RAYON_BOULE // 100
const VB = DEMI_VIEWBOX // 158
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

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const ATTENTION_IDLE_MS = 8000

/**
 * Approved lit pixel-art Sema. Drives bloub's BotEngine and renders the three
 * crisp pixel-art canvas layers (ground shadow, comma tail, lit head) with
 * per-tier hand-authored face stamps that are never resampled.
 */
export function PixelSema({
  state = 'idle',
  expression = 'neutral',
  shape = 'classic',
  tail = 'original',
  size = 120,
  variant = 'full',
  skin = 'blueberry',
  interactive = false,
  followCursor = true,
  attention,
  onAttentionChange,
  lookAt = null,
  speakLevel = 0,
  showTail = true,
  className,
  ariaLabel = 'Sema, your Syntax companion',
  onPoke,
  dragLaunchThresholdPx,
  onDragLaunch,
  animationPaused = false,
  rotation,
  move,
  decorative = false,
  stretchPreset = 'rest',
  lidOverride,
  dprOverride,
  stepSignal = 0,
  onFrameRender,
}: PixelSemaProps) {
  const pageVisible = usePageVisible()
  const turning = rotation !== undefined || move !== undefined
  const still = animationPaused || turning
  const yaw = rotation?.yaw ?? 0
  const pitch = rotation?.pitch ?? 0
  const moveRotation = useRef(FRONT)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const groundRef = useRef<HTMLCanvasElement | null>(null)
  const hookRef = useRef<HTMLCanvasElement | null>(null)
  const headRef = useRef<HTMLCanvasElement | null>(null)

  const engineRef = useRef<BotEngine | null>(null)
  if (!engineRef.current) {
    engineRef.current = new BotEngine(R)
  }
  const rendererRef = useRef<LitRenderer | null>(null)
  const lookCtrlRef = useRef<LookController>(new LookController())

  const [internalAttention, setInternalAttention] = useState<boolean>(Boolean(attention))
  const attentionControlled = attention !== undefined
  const attentionActive = attentionControlled ? Boolean(attention) : internalAttention

  const setAttentionActive = useCallback(
    (next: boolean) => {
      if (!attentionControlled) {
        setInternalAttention(prev => {
          if (prev === next) return prev
          return next
        })
      }
      onAttentionChange?.(next)
    },
    [attentionControlled, onAttentionChange],
  )

  const clampedSize = clampSemaSize(size)
  const tier: SemaTier = selectSemaTier(clampedSize)
  const isFace = variant === 'face'
  const effectiveShowTail = isFace ? false : showTail

  const clampedSizeRef = useRef(clampedSize)
  const statePropRef = useRef(state)
  const exprPropRef = useRef(expression)
  const shapePropRef = useRef(shape)
  const tailPropRef = useRef(tail)
  const skinPropRef = useRef(skin)
  const variantRef = useRef<SemaVariant>(variant)
  const tierRef = useRef<SemaTier>(tier)
  const followRef = useRef(followCursor)
  const attentionRef = useRef(attentionActive)
  const lookAtRef = useRef(lookAt)
  const speakLevelRef = useRef(speakLevel)
  const showTailRef = useRef(effectiveShowTail)
  const onPokeRef = useRef(onPoke)
  const dragLaunchThreshRef = useRef(dragLaunchThresholdPx)
  const onDragLaunchRef = useRef(onDragLaunch)
  const stretchPresetRef = useRef<SemaStretchPreset>(stretchPreset)
  const lidOverrideRef = useRef<number | undefined>(lidOverride)
  const dprOverrideRef = useRef<1 | 2 | undefined>(dprOverride)
  const onFrameRenderRef = useRef(onFrameRender)

  clampedSizeRef.current = clampedSize
  statePropRef.current = state
  exprPropRef.current = expression
  shapePropRef.current = shape
  tailPropRef.current = tail
  skinPropRef.current = skin
  variantRef.current = variant
  tierRef.current = tier
  followRef.current = followCursor
  attentionRef.current = attentionActive
  lookAtRef.current = lookAt
  speakLevelRef.current = speakLevel
  showTailRef.current = effectiveShowTail
  onPokeRef.current = onPoke
  dragLaunchThreshRef.current = dragLaunchThresholdPx
  onDragLaunchRef.current = onDragLaunch
  stretchPresetRef.current = stretchPreset
  lidOverrideRef.current = lidOverride
  dprOverrideRef.current = dprOverride
  onFrameRenderRef.current = onFrameRender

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
  // Face avatar: head fills ~86% of the circle's inner diameter (43% radius)
  // with the 2px grey border drawn on top via ::after.
  const faceInnerSize = Math.max(16, clampedSize - 4)
  const scale = isFace ? (faceInnerSize * 0.43) / R : stageHeight / vbHeight
  const ox = isFace ? clampedSize * 0.5 : VB * scale
  const oy = isFace ? clampedSize * 0.5 : -vbTop * scale
  const artPx = resolveArtPixelSize(clampedSize, variant)

  const geomRef = useRef({ stageWidth, stageHeight, scale, ox, oy, artPx, left: 0, top: 0 })
  geomRef.current.stageWidth = stageWidth
  geomRef.current.stageHeight = stageHeight
  geomRef.current.scale = scale
  geomRef.current.ox = ox
  geomRef.current.oy = oy
  geomRef.current.artPx = artPx

  const isDarkRef = useRef<boolean>(detectDark())
  const reducedMotionRef = useRef<boolean>(detectReducedMotion())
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
    overrideReaction: null as PokeReaction | null,
    overrideUntil: 0,
    pokeIndex: 0,
    dragHoldSec: 0,
    peakPullMag: 0,
    stretchMoodIdx: 0,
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
  const idlePlaybackRef = useRef<IdlePlaybackState>(createIdlePlaybackState())
  const idleStateRef = useRef({
    active: false,
    key: '',
    frameIndex: 0,
    lastClock: 0,
    propChangedAt: -10,
  })
  useEffect(() => {
    if (!mountedSyncRef.current) {
      mountedSyncRef.current = true
      return
    }
    const p = physRef.current
    idleStateRef.current.propChangedAt = p.clock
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

  useEffect(() => {
    reducedMotionRef.current = detectReducedMotion()
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => {
      reducedMotionRef.current = mq.matches
    }
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  const refreshBoundsRef = useRef<() => void>(() => {})
  const detachWindowDragRef = useRef<() => void>(() => {})
  const lastHandledEventRef = useRef<Event | null>(null)
  const stillClockRef = useRef<number>(0.6)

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
    if (still) return
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateCache) : null
    ro?.observe(el)
    if (!ro) updateCache()
    window.addEventListener('resize', updateCache, { passive: true })
    window.addEventListener('scroll', updateCache, { passive: true, capture: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', updateCache)
      window.removeEventListener('scroll', updateCache, true)
    }
  }, [size, showTail, still])

  useEffect(() => {
    return () => {
      detachWindowDragRef.current()
    }
  }, [])

  // Attention mode: one passive window pointermove listener, rAF-throttled,
  // removed when attention ends after ~8 s of no pointer movement or on a click elsewhere.
  useEffect(() => {
    if (!attentionActive || turning || !pageVisible) return
    let rafId = 0
    let pendingX = 0
    let pendingY = 0
    let hasPending = false
    let lastRectRefresh = 0
    let idleTimer: ReturnType<typeof setTimeout> | null = null

    const resetIdleTimer = () => {
      if (idleTimer !== null) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        idleTimer = null
        physRef.current.hasCursor = false
        setAttentionActive(false)
      }, ATTENTION_IDLE_MS)
    }

    const flushMove = () => {
      rafId = 0
      if (!hasPending) return
      hasPending = false
      physRef.current.cursorX = pendingX
      physRef.current.cursorY = pendingY
      physRef.current.hasCursor = true
      const now = performance.now()
      if (now - lastRectRefresh > 450 && hostRef.current) {
        lastRectRefresh = now
        refreshBoundsRef.current()
      }
    }

    const onAttentionMove = (e: PointerEvent) => {
      pendingX = e.clientX
      pendingY = e.clientY
      hasPending = true
      resetIdleTimer()
      if (!rafId) {
        rafId = requestAnimationFrame(flushMove)
      }
    }

    const onOutsideDown = (e: PointerEvent) => {
      const host = hostRef.current
      if (host && e.target instanceof Node && host.contains(e.target)) {
        resetIdleTimer()
        return
      }
      physRef.current.hasCursor = false
      setAttentionActive(false)
    }

    resetIdleTimer()
    window.addEventListener('pointermove', onAttentionMove, { passive: true })
    window.addEventListener('pointerdown', onOutsideDown, { passive: true })
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      if (idleTimer !== null) clearTimeout(idleTimer)
      window.removeEventListener('pointermove', onAttentionMove)
      window.removeEventListener('pointerdown', onOutsideDown)
    }
  }, [attentionActive, pageVisible, setAttentionActive, turning])

  // At rest: follow the pointer when within ~6 head widths of Sema, plus
  // follow the last touch point while touching.
  useEffect(() => {
    if (!followCursor || attentionActive || still || !pageVisible) return
    let rafId = 0
    let pendingX = 0
    let pendingY = 0
    let pendingIsTouch = false
    let hasPending = false
    let touchDown = false
    let lastRectRefresh = 0

    const flushRestMove = () => {
      rafId = 0
      if (!hasPending) return
      hasPending = false
      const now = performance.now()
      if ((!centerCacheRef.current.valid || now - lastRectRefresh > 450) && hostRef.current) {
        lastRectRefresh = now
        refreshBoundsRef.current()
      }
      const cache = centerCacheRef.current
      if (!cache.valid) return
      const headWidthPx = Math.max(24, 2 * R * geomRef.current.scale)
      const restRadius = headWidthPx * 6
      const dist = Math.hypot(pendingX - cache.cx, pendingY - cache.cy)
      if (pendingIsTouch || dist <= restRadius) {
        physRef.current.cursorX = pendingX
        physRef.current.cursorY = pendingY
        physRef.current.hasCursor = true
      } else {
        physRef.current.hasCursor = false
      }
    }

    const scheduleMove = (clientX: number, clientY: number, isTouch: boolean) => {
      pendingX = clientX
      pendingY = clientY
      pendingIsTouch = isTouch
      hasPending = true
      if (!rafId) {
        rafId = requestAnimationFrame(flushRestMove)
      }
    }

    const onRestMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && !touchDown) return
      scheduleMove(e.clientX, e.clientY, e.pointerType === 'touch')
    }
    const onTouchDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return
      touchDown = true
      scheduleMove(e.clientX, e.clientY, true)
    }
    const onTouchEnd = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return
      touchDown = false
      physRef.current.hasCursor = false
    }
    const onLeave = () => {
      physRef.current.hasCursor = false
    }

    document.addEventListener('pointermove', onRestMove, { passive: true })
    document.addEventListener('pointerdown', onTouchDown, { passive: true })
    document.addEventListener('pointerup', onTouchEnd, { passive: true })
    document.addEventListener('pointercancel', onTouchEnd, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      document.removeEventListener('pointermove', onRestMove)
      document.removeEventListener('pointerdown', onTouchDown)
      document.removeEventListener('pointerup', onTouchEnd)
      document.removeEventListener('pointercancel', onTouchEnd)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [followCursor, attentionActive, pageVisible, still])

  useLayoutEffect(() => {
    if (groundRef.current && hookRef.current && headRef.current && !rendererRef.current) {
      rendererRef.current = new LitRenderer(groundRef.current, hookRef.current, headRef.current)
    }
    if (!still || !pageVisible) return
    // Draw one settled still frame (or advance one 1/30s frame on stepSignal)
    // so paused / reduced-motion instances are never blank.
    const engine = engineRef.current!
    const renderer = rendererRef.current
    if (!renderer) return
    if (idleStateRef.current.active) {
      idleStateRef.current.active = false
      resetIdlePlaybackState(idlePlaybackRef.current)
      renderer.invalidateLayers()
    }
    const beh = resolveSemaBehavior(statePropRef.current)
    const nextExprKey = beh.expressionOverride ?? exprPropRef.current
    const sampleClock = 0.6 + stepSignal * (1 / 30)
    stillClockRef.current = sampleClock
    engine.setState(beh.engineState, 0)
    engine.setExpression(resolveExpression(nextExprKey), 0)
    engine.setShape(resolveShapeRadii(shapePropRef.current), 0)
    engine.setTail(resolveTailProfile(tailPropRef.current), 0)
    const nx = lookAtRef.current ? clamp(lookAtRef.current.x, -1, 1) : 0
    const ny = lookAtRef.current ? clamp(lookAtRef.current.y, -1, 1) : 0
    if (lookAtRef.current) {
      engine.setLook(
        {
          yaw: clamp(nx * 34 * tierRef.current.motionScale, -36, 36),
          pitch: clamp(-ny * 28 * tierRef.current.motionScale, -30, 30),
          mix: 0.92,
          spin: 0,
          wander: 0,
        },
        0,
      )
    } else {
      engine.setLook(null, 0)
    }
    const f = engine.sample(sampleClock)
    for (let i = 0; i < 24; i++) {
      renderer.face.step(nextExprKey, 0.04, { x: 0, y: 0, amount: 0 }, 1, 0, 0.25)
    }
    const lookState = lookCtrlRef.current.snap(nx, ny, tierRef.current, reducedMotionRef.current)
    const presetCfg = SEMA_STRETCH_PRESETS[stretchPresetRef.current] ?? SEMA_STRETCH_PRESETS.rest
    const g = geomRef.current
    const dpr = dprOverrideRef.current ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
    const stillFrame: RigFrame = {
      f,
      clock: sampleClock,
      dt: 1 / 30,
      headX: presetCfg.headX,
      headY: presetCfg.headY,
      angle: presetCfg.angle,
      stretch: presetCfg.stretch,
      pokeX: presetCfg.pokeX,
      pokeY: presetCfg.pokeY,
      expr: nextExprKey,
      dragging: false,
      reacting: false,
      speak: 0,
      tail: {
        t: sampleClock,
        yaw: f.pose3d.yaw,
        pitch: f.pose3d.pitch,
        roll: f.pose3d.roll,
        rot: f.pose3d.rot,
        x: f.pose3d.offX * R,
        y: f.pose3d.offY * R,
        sx: 1,
        sy: 1,
        scale: showTailRef.current ? 1 : 0.45,
        alpha: showTailRef.current ? 1 : 0,
      },
    }
    const draw = (angle: SemaRotation) => {
      moveRotation.current = angle
      renderer.draw(
        stillFrame,
        {
          skin: skinPropRef.current,
          face: null,
          lid: lidOverrideRef.current ?? 0,
          flick: 0,
          grab: { x: 0, y: 0 },
          dark: isDarkRef.current,
          tier: tierRef.current,
          variant: variantRef.current,
          lookX: lookState.lookX,
          lookY: lookState.lookY,
          headTiltX: lookState.tiltX,
          headTiltY: lookState.tiltY,
          rotation: angle,
        },
        {
          ox: g.ox,
          oy: g.oy,
          scale: g.scale,
          px: g.artPx,
          dpr,
          left: g.left,
          top: g.top,
        },
      )
      onFrameRenderRef.current?.({
        headCanvas: headRef.current,
        hookCanvas: hookRef.current,
        groundCanvas: groundRef.current,
        tier: tierRef.current,
        lookX: renderer.lastFaceResult?.lookX ?? lookState.lookX,
        lookY: renderer.lastFaceResult?.lookY ?? lookState.lookY,
        headTiltX: lookState.tiltX,
        headTiltY: lookState.tiltY,
        squashed: renderer.lastFaceResult?.squashed ?? false,
        clock: sampleClock,
      })
    }
    const angle = move ? FRONT : { yaw, pitch }
    draw(move && animationPaused ? moveRotation.current : angle)
    if (move && !animationPaused && hostRef.current) {
      return playSemaMove(hostRef.current, move, draw)
    }
  }, [
    still, pageVisible, animationPaused, yaw, pitch, move, clampedSize, variant, expression,
    state, shape, tail, skin, showTail, lookAt, stretchPreset, lidOverride, dprOverride, stepSignal,
  ])

  useLayoutEffect(() => {
    if (groundRef.current && hookRef.current && headRef.current && !rendererRef.current) {
      rendererRef.current = new LitRenderer(groundRef.current, hookRef.current, headRef.current)
    }
    if (still || !pageVisible) return

    let raf = 0
    let lastTs = performance.now()
    let lookUpdateTimer = 0
    let lastEngineState: StateId | null = null
    let lastExprKey: SemaExpressionName | null = null
    let lastShapeKey: SemaShapeName | null = null
    let lastTailKey: SemaTailName | null = null
    // Drawing the pixel art is the costly part of a frame. Off screen nothing
    // is drawn, and at rest Sema draws at 30 frames a second, which pixel art
    // cannot tell apart from 60; touch and drag get every frame.
    // When Sema cannot be seen (scrolled away, a kept-alive tab, a hidden
    // browser tab) the loop stops asking for frames at all, so a page with
    // Sema off screen scrolls exactly like a page without Sema.
    let onScreen = true
    let lastDrawMs = 0
    let running = false
    let skipUncachedFrames = 2
    const host = hostRef.current
    const canRun = () => onScreen && !document.hidden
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

    const buildIdleConfig = (): IdleCycleConfig => ({
      size: clampedSizeRef.current,
      variant: variantRef.current,
      showTail: showTailRef.current,
      expression: exprPropRef.current,
      shape: shapePropRef.current,
      tail: tailPropRef.current,
      skin: skinPropRef.current,
      dark: isDarkRef.current,
      lookAt: lookAtRef.current,
    })

    const isEligibleForIdleCache = (): boolean => {
      const p = physRef.current
      if (
        statePropRef.current !== 'idle' ||
        p.dragging ||
        p.tailGrabbing ||
        Boolean(p.overrideReaction) ||
        Boolean(p.extraFace) ||
        attentionRef.current ||
        (followRef.current && p.hasCursor) ||
        stretchPresetRef.current !== 'rest' ||
        lidOverrideRef.current !== undefined ||
        speakLevelRef.current > 0.05 ||
        reducedMotionRef.current
      ) {
        return false
      }
      if (idleStateRef.current.active) return true
      if (p.clock - idleStateRef.current.propChangedAt < 0.55) return false
      return (
        Math.abs(p.dx) <= 0.05 &&
        Math.abs(p.dy) <= 0.05 &&
        Math.abs(p.vx) <= 0.05 &&
        Math.abs(p.vy) <= 0.05 &&
        Math.abs(p.pokeScaleY - 1) <= 0.002 &&
        Math.abs(p.pokeVy) <= 0.02 &&
        Math.abs(p.flick.x) <= 0.05 &&
        Math.abs(p.flick.v) <= 0.05 &&
        Math.abs(p.grabX.x) <= 0.05 &&
        Math.abs(p.grabY.x) <= 0.05
      )
    }

    const tick = (nowMs: number) => {
      if (!canRun()) {
        running = false
        raf = 0
        return
      }
      raf = requestAnimationFrame(tick)

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTs) * 0.001))
      lastTs = nowMs

      if (
        isEligibleForIdleCache() &&
        groundRef.current &&
        hookRef.current &&
        headRef.current
      ) {
        const activeTier = tierRef.current
        const idle = idleStateRef.current
        if (idle.active && nowMs - lastDrawMs < activeTier.restFrameMs) {
          return
        }
        const cfg = buildIdleConfig()
        const cycle = sharedSemaIdleCache.getOrCreate(cfg)
        const keyChanged = idle.key !== cycle.key
        if (keyChanged) {
          idle.key = cycle.key
          idle.frameIndex = 0
          resetIdlePlaybackState(idlePlaybackRef.current)
        }
        if (keyChanged || !idle.active || nowMs - lastDrawMs >= activeTier.restFrameMs) {
          let frame
          if (cycle.complete) {
            frame = cycle.getFrame(idle.frameIndex)!
            idle.frameIndex = (idle.frameIndex + 1) % cycle.frameCount
          } else if (idle.frameIndex < cycle.frames.length) {
            frame = cycle.getFrame(idle.frameIndex)!
            idle.frameIndex = (idle.frameIndex + 1) % cycle.frameCount
          } else {
            if (skipUncachedFrames > 0) {
              skipUncachedFrames--
              return
            }
            if (cycle.frames.length === 0 && !claimIdleCaptureSlot(nowMs)) {
              return
            }
            frame = cycle.captureNextFrame()
            idle.frameIndex = cycle.complete ? 0 : cycle.frames.length
          }
          lastDrawMs = nowMs
          const g = geomRef.current
          const dpr = dprOverrideRef.current ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
          playIdleFrame(
            { ground: groundRef.current, hook: hookRef.current, head: headRef.current },
            frame,
            idlePlaybackRef.current,
            { px: g.artPx, dpr, left: g.left, top: g.top },
          )
          if (rendererRef.current && cycle.restBalls.length > 0 && rendererRef.current.balls !== cycle.restBalls) {
            rendererRef.current.balls = cycle.restBalls
          }
          idle.active = true
          idle.lastClock = frame.clock
          physRef.current.clock = frame.clock
          onFrameRenderRef.current?.({
            headCanvas: headRef.current,
            hookCanvas: hookRef.current,
            groundCanvas: groundRef.current,
            tier: activeTier,
            lookX: frame.lookX,
            lookY: frame.lookY,
            headTiltX: frame.headTiltX,
            headTiltY: frame.headTiltY,
            squashed: frame.squashed,
            clock: frame.clock,
          })
        }
        return
      }

      if (idleStateRef.current.active) {
        idleStateRef.current.active = false
        resetIdlePlaybackState(idlePlaybackRef.current)
        rendererRef.current?.invalidateLayers()
        const nx = lookAtRef.current ? clamp(lookAtRef.current.x, -1, 1) : 0
        const ny = lookAtRef.current ? clamp(lookAtRef.current.y, -1, 1) : 0
        lookCtrlRef.current.snap(nx, ny, tierRef.current, reducedMotionRef.current)
      }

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
      } else if (p.dragging && livePullMag > 10) {
        p.dragHoldSec += dt
        if (livePullMag > p.peakPullMag) p.peakPullMag = livePullMag
        activeState = 'idle'
        if (livePullMag >= 40 || (livePullMag >= 28 && p.dragHoldSec > 0.65)) {
          activeExpr = 'angry'
        } else if (livePullMag >= 22) {
          activeExpr = p.stretchMoodIdx % 2 === 0 ? 'scared' : 'sad'
        } else {
          activeExpr = 'surprised'
        }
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

      let normLookX = 0
      let normLookY = 0
      if (p.tailGrabbing) {
        normLookX = clamp(p.pullX / 30, -1, 1) * 0.5
        normLookY = clamp(0.2 + (p.pullY / 28) * 0.3, -0.4, 0.5)
      } else if (p.dragging) {
        normLookX = clamp(p.dx / 44, -1, 1)
        normLookY = clamp(p.dy / 44, -1, 1)
      } else if (lookAtRef.current) {
        normLookX = clamp(lookAtRef.current.x, -1, 1)
        normLookY = clamp(lookAtRef.current.y, -1, 1)
      } else if ((followRef.current || attentionRef.current) && p.hasCursor && centerCacheRef.current.valid) {
        const { cx, cy } = centerCacheRef.current
        const span = Math.max(120, Math.min(300, 2 * R * geomRef.current.scale * 3))
        normLookX = clamp((p.cursorX - cx) / span, -1, 1)
        normLookY = clamp((p.cursorY - cy) / span, -1, 1)
      }

      lookUpdateTimer += dt
      if (lookUpdateTimer >= 0.04) {
        lookUpdateTimer = 0
        const mScale = reducedMotionRef.current ? 0 : tierRef.current.motionScale
        let lookYaw = 0
        let lookPitch = 0
        let lookMix = 0

        if (p.tailGrabbing) {
          lookYaw = clamp((p.pullX / 30) * 14 * mScale, -15, 15)
          lookPitch = clamp((-4 - (p.pullY / 28) * 5) * mScale, -10, 4)
          lookMix = 0.72
        } else if (p.dragging) {
          lookYaw = clamp((p.dx / 44) * 32 * mScale, -34, 34)
          lookPitch = clamp((-p.dy / 44) * 26 * mScale, -28, 28)
          lookMix = 0.95
        } else if (lookAtRef.current) {
          lookYaw = clamp(normLookX * 34 * mScale, -36, 36)
          lookPitch = clamp(-normLookY * 28 * mScale, -30, 30)
          lookMix = 0.92
        } else if (beh.nodPitchAmp && !reducedMotionRef.current) {
          lookYaw = 4
          lookPitch = 6 + Math.sin(clock * Math.PI * 2 * 1.45) * beh.nodPitchAmp
          lookMix = 0.85
        } else if ((followRef.current || attentionRef.current) && p.hasCursor && centerCacheRef.current.valid) {
          lookYaw = normLookX * 30 * mScale
          lookPitch = -normLookY * 24 * mScale
          lookMix = 0.88
        }

        if (lookMix > 0.01) {
          engine.setLook(
            { yaw: lookYaw, pitch: lookPitch, mix: lookMix, spin: 0, wander: reducedMotionRef.current ? 0 : 0.12 },
            clock,
          )
        } else {
          engine.setLook(null, clock)
        }
      }

      const f = engine.sample(clock)

      const kPos = p.dragging ? 240 : 195
      const dPos = p.dragging ? 20 : 12.5
      p.vx += ((p.targetDx - p.dx) * kPos - p.vx * dPos) * dt
      p.vy += ((p.targetDy - p.dy) * kPos - p.vy * dPos) * dt
      p.dx += p.vx * dt
      p.dy += p.vy * dt

      p.pokeVy += ((1 - p.pokeScaleY) * 240 - p.pokeVy * 14) * dt
      p.pokeScaleY += p.pokeVy * dt

      let extraY = 0
      let extraScaleY = 1
      if (beh.bobAmp && beh.bobFreq) {
        extraY += Math.sin(clock * Math.PI * 2 * beh.bobFreq) * beh.bobAmp
      }
      if (beh.speakBounce && speakLevelRef.current > 0.05) {
        const pulse = Math.sin(clock * 14) * 0.5 + 0.5
        extraScaleY += pulse * 0.045 * speakLevelRef.current
        extraY -= pulse * 3.5 * speakLevelRef.current
      }

      const isFaceMode = variantRef.current === 'face'
      const usePreset = !p.dragging && !p.tailGrabbing && stretchPresetRef.current !== 'rest'
      const presetCfg = SEMA_STRETCH_PRESETS[stretchPresetRef.current] ?? SEMA_STRETCH_PRESETS.rest

      const headX = usePreset ? presetCfg.headX : p.dx
      const headY = usePreset ? presetCfg.headY : p.dy + (reducedMotionRef.current ? 0 : extraY)
      const pullMag = Math.hypot(p.dx, p.dy)
      const pullAngleRad = usePreset ? presetCfg.angle : Math.atan2(p.dy, p.dx)
      const stretchAmt = isFaceMode
        ? Math.min(0.1, pullMag * 0.008)
        : Math.min(0.24, pullMag * 0.0044)
      const stretchX = usePreset ? presetCfg.stretch : 1 + stretchAmt
      const pokeSy = usePreset
        ? presetCfg.pokeY
        : isFaceMode
          ? clamp(p.pokeScaleY, 0.86, 1.14)
          : clamp(p.pokeScaleY, 0.74, 1.24) * (reducedMotionRef.current ? 1 : extraScaleY)
      const pokeSx = usePreset ? presetCfg.pokeX : 1 / Math.sqrt(pokeSy)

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
      const activeTier = tierRef.current
      // Springs step every frame, drawn or not, so their timing never depends on the draw rate.
      const flick = p.flick.step(0, dt)
      const grab = { x: p.grabX.step(p.pullX, dt), y: p.grabY.step(p.pullY, dt) }
      const lookState = lookCtrlRef.current.step(normLookX, normLookY, dt, activeTier, reducedMotionRef.current)
      const handled = p.dragging || p.tailGrabbing || Boolean(p.overrideReaction) || attentionRef.current
      const due = handled || nowMs - lastDrawMs >= activeTier.restFrameMs
      if (renderer && due) {
        lastDrawMs = nowMs
        const g = geomRef.current
        const dpr = dprOverrideRef.current ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
        renderer.draw(
          rigFrame,
          {
            skin: skinPropRef.current,
            face: p.extraFace,
            lid: lidOverrideRef.current ?? 0,
            flick,
            grab,
            dark: isDarkRef.current,
            tier: activeTier,
            variant: variantRef.current,
            lookX: lookState.lookX,
            lookY: lookState.lookY,
            headTiltX: lookState.tiltX,
            headTiltY: lookState.tiltY,
          },
          {
            ox: g.ox,
            oy: g.oy,
            scale: g.scale,
            px: g.artPx,
            dpr,
            left: g.left,
            top: g.top,
          },
        )
        onFrameRenderRef.current?.({
          headCanvas: headRef.current,
          hookCanvas: hookRef.current,
          groundCanvas: groundRef.current,
          tier: activeTier,
          lookX: renderer.lastFaceResult?.lookX ?? lookState.lookX,
          lookY: renderer.lastFaceResult?.lookY ?? lookState.lookY,
          headTiltX: lookState.tiltX,
          headTiltY: lookState.tiltY,
          squashed: renderer.lastFaceResult?.squashed ?? false,
          clock,
        })
      }
    }

    // If a cached idle frame is already ready, blit it immediately (~0.05 ms)
    // on resume; otherwise schedule the first live capture on rAF so React's
    // commit task stays free of Sema rasterization.
    if (isEligibleForIdleCache() && groundRef.current && hookRef.current && headRef.current) {
      const existing = sharedSemaIdleCache.get(buildIdleConfig())
      const idle = idleStateRef.current
      const cachedFrame = existing?.getFrame(idle.key === existing.key ? idle.frameIndex : 0)
      if (existing && cachedFrame) {
        if (idle.key !== existing.key) {
          idle.key = existing.key
          idle.frameIndex = 0
          resetIdlePlaybackState(idlePlaybackRef.current)
        }
        const g = geomRef.current
        const dpr = dprOverrideRef.current ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
        playIdleFrame(
          { ground: groundRef.current, hook: hookRef.current, head: headRef.current },
          cachedFrame,
          idlePlaybackRef.current,
          { px: g.artPx, dpr, left: g.left, top: g.top },
        )
        if (rendererRef.current && existing.restBalls.length > 0) {
          rendererRef.current.balls = existing.restBalls
        }
        idle.active = true
        idle.lastClock = cachedFrame.clock
        physRef.current.clock = cachedFrame.clock
        lastDrawMs = lastTs
        skipUncachedFrames = 0
      }
    }
    start()
    return () => {
      running = false
      cancelAnimationFrame(raf)
      seen?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [still, pageVisible])

  const isOverTail = (clientX: number, clientY: number, pointerType: string): boolean => {
    if (variantRef.current === 'face') return false
    const renderer = rendererRef.current
    const r = physRef.current.latestFrame
    const el = hostRef.current
    const tailAlpha = r ? r.tail.alpha : idleStateRef.current.active && showTailRef.current ? 1 : 0
    if (!renderer || !el || tailAlpha < 0.5 || renderer.balls.length === 0) return false
    const rect = el.getBoundingClientRect()
    const g = geomRef.current
    const x = clientX - rect.left
    const y = clientY - rect.top
    const headX = r ? r.headX : 0
    const headY = r ? r.headY : 0
    const M = r ? deform(r.angle, r.stretch, r.pokeX, r.pokeY) : deform(0, 1, 1, 1)
    const slop = pointerType === 'touch' ? 10 : 6

    const hx = g.ox + headX * g.scale
    const hy = g.oy + headY * g.scale
    const headRadiusPx = R * g.scale
    const distHead = Math.hypot(x - hx, y - hy)
    if (distHead < headRadiusPx * 0.85 && y <= hy + headRadiusPx * 0.72) {
      return false
    }

    let minTailEdge = Infinity
    for (const b of renderer.balls) {
      const pt = apply(M, b.x, b.y)
      const d =
        Math.hypot(x - g.ox - (headX + pt.x) * g.scale, y - g.oy - (headY + pt.y) * g.scale) -
        b.r * g.scale
      if (d < minTailEdge) minTailEdge = d
    }
    return minTailEdge < slop
  }

  const triggerPoke = () => {
    const p = physRef.current
    p.pokeScaleY = 0.78
    p.pokeVy = 5.6
    p.flick.v += 160
    const reaction = POKE_REACTIONS[p.pokeIndex % POKE_REACTIONS.length]!
    p.pokeIndex += 1
    p.overrideReaction = reaction
    p.overrideUntil = p.clock + reaction.dur
    setAttentionActive(true)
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

    if (p.tailGrabbing) {
      const g = geomRef.current
      const dx = (clientX - p.startClientX) / g.scale
      const dy = (clientY - p.startClientY) / g.scale
      const l = Math.hypot(dx, dy)
      p.tailMoved = Math.max(p.tailMoved, l)
      p.lastClientX = clientX
      p.lastClientY = clientY
      p.pullX = 30 * Math.tanh(dx / 56)
      p.pullY = dy >= 0 ? 28 * Math.tanh(dy / 56) : -10 * Math.tanh(-dy / 45)
      p.targetDx = p.pullX * 0.2
      p.targetDy = Math.max(0, p.pullY * 0.14)
      return
    }

    if (!p.dragging) return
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
    // Face avatar mode clamps pull tightly so the head stays inside the circle
    // and never exposes more than a thin ring of background.
    const maxPull = variantRef.current === 'face' ? 12 : 50
    const pullGain = variantRef.current === 'face' ? 0.32 : 0.56
    const rawX = dxPx * unitScale * pullGain
    const rawY = dyPx * unitScale * pullGain
    const rawMag = Math.hypot(rawX, rawY)
    if (rawMag > 0.001) {
      const damped = maxPull * Math.tanh(rawMag / maxPull)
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

    if (p.maxDistPx < 7) {
      triggerPoke()
    } else {
      p.pokeVy += 3.1
      p.stretchMoodIdx += 1
      const releaseReaction: PokeReaction =
        p.peakPullMag >= 40 || p.dragHoldSec > 0.65
          ? { state: 'idle', expression: 'angry', dur: 1.35 }
          : p.peakPullMag >= 22
            ? {
                state: 'idle',
                expression: p.stretchMoodIdx % 2 === 0 ? 'sad' : 'unimpressed',
                dur: 1.25,
              }
            : { state: 'idle', expression: 'shy', dur: 1.1 }
      p.overrideReaction = releaseReaction
      p.overrideUntil = p.clock + releaseReaction.dur
    }
  }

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
    p.dragHoldSec = 0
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
      style={{
        width: stageWidth,
        height: stageHeight,
      }}
      className={`sx-pixel-sema${isFace ? ' sx-pixel-sema-face' : ''}${interactive ? ' is-interactive' : ''}${attentionActive ? ' is-attention' : ''}${className ? ` ${className}` : ''}`}
      data-sema-renderer="pixel"
      data-sema-skin={skin}
      data-sema-tier={tier.id}
      data-sema-variant={variant}
      data-sema-size={clampedSize}
      data-sema-attention={attentionActive ? 'true' : 'false'}
      role={decorative ? undefined : interactive ? 'button' : 'img'}
      tabIndex={decorative ? -1 : interactive ? 0 : undefined}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : ariaLabel}
      onClick={() => {
        if (!interactive || decorative) return
        if (!attentionRef.current) {
          setAttentionActive(true)
        }
      }}
      onKeyDown={e => {
        if (!interactive || decorative || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        triggerPoke()
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handleLostPointerCapture}
    >
      <canvas ref={groundRef} className="sx-pixel-sema-layer" aria-hidden="true" />
      <canvas ref={hookRef} className="sx-pixel-sema-layer" aria-hidden="true" />
      <canvas ref={headRef} className="sx-pixel-sema-layer" aria-hidden="true" />
    </div>
  )
}
