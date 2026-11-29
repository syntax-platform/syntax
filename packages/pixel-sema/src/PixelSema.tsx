import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { drawFrame, pickScale } from './canvas.ts'
import { PixelSemaEngine, type PixelStateName } from './engine.ts'
import type { SemaExpressionName } from '@syntax/sema'
import { PALETTES, type PixelTheme } from './palette.ts'
import { GRID_H, GRID_W } from './render.ts'

export interface PixelSemaProps {
  /** Animation state. Default `idle`. */
  state?: PixelStateName
  /** Resting face. Default `neutral`. */
  expression?: SemaExpressionName
  /** Target height in CSS pixels. Snapped so each art pixel is whole device pixels. Default 96. */
  size?: number
  /** Color theme. Default: the document `data-theme`, then the system setting. */
  theme?: PixelTheme
  /** Poke with a click, tap, Enter or Space, and drag around. Default true. */
  interactive?: boolean
  /** Turn the head toward the pointer. Default true. */
  followCursor?: boolean
  /** Fixed gaze in -1..1 (positive y is down). Wins over the cursor. */
  lookAt?: { x: number; y: number } | null
  /** 0..1 mouth level while `state` is `speaking`. */
  speakLevel?: number
  /** Freeze on the current frame. */
  animationPaused?: boolean
  /** Called on every poke. */
  onPoke?: () => void
  /** Accessible name. Default `Sema`. */
  ariaLabel?: string
  /** Draw the soft ground shadow. Default true. */
  showShadow?: boolean
  /** Seed for blinks and fidgets, so several Semas do not blink in sync. Default 7. */
  seed?: number
  className?: string
  style?: CSSProperties
}

const FPS = 15
const DRAG_START_PX = 4
const LOOK_RANGE_PX = 180

function readDocumentTheme(): PixelTheme | null {
  if (typeof document === 'undefined') return null
  const t = document.documentElement.dataset.theme
  return t === 'dark' || t === 'light' ? t : null
}

function useResolvedTheme(theme: PixelTheme | undefined): PixelTheme {
  const [auto, setAuto] = useState<PixelTheme>(() => {
    const doc = readDocumentTheme()
    if (doc) return doc
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark'
    return 'light'
  })
  useEffect(() => {
    if (theme || typeof window === 'undefined') return
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const read = () => setAuto(readDocumentTheme() ?? (mq?.matches ? 'dark' : 'light'))
    const obs = new MutationObserver(read)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    mq?.addEventListener('change', read)
    read()
    return () => {
      obs.disconnect()
      mq?.removeEventListener('change', read)
    }
  }, [theme])
  return theme ?? auto
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  )
  useEffect(() => {
    const mq = typeof window === 'undefined' ? undefined : window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const read = () => setReduced(mq.matches)
    mq.addEventListener('change', read)
    return () => mq.removeEventListener('change', read)
  }, [])
  return reduced
}

const clamp1 = (v: number) => (v < -1 ? -1 : v > 1 ? 1 : v)

/**
 * Pixel art Sema. Runs the original bloub engine and draws its live 3D head
 * as pixel art on a canvas whose backing store is a whole multiple of the
 * device pixel grid, so every art pixel is a crisp square at any size.
 */
export function PixelSema({
  state = 'idle',
  expression = 'neutral',
  size = 96,
  theme,
  interactive = true,
  followCursor = true,
  lookAt = null,
  speakLevel,
  animationPaused = false,
  onPoke,
  ariaLabel = 'Sema',
  showShadow = true,
  seed = 7,
  className,
  style,
}: PixelSemaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const engineRef = useRef<PixelSemaEngine | null>(null)
  if (!engineRef.current) engineRef.current = new PixelSemaEngine({ seed })
  const resolvedTheme = useResolvedTheme(theme)
  const reducedMotion = usePrefersReducedMotion()
  const [dpr, setDpr] = useState(() => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))
  const scale = pickScale(size, dpr, GRID_H)
  const cssW = (GRID_W * scale) / dpr
  const cssH = (GRID_H * scale) / dpr

  // Live values the animation loop reads without restarting.
  const live = useRef({ theme: resolvedTheme, reducedMotion, speakLevel, showShadow, scale, onPoke })
  live.current = { theme: resolvedTheme, reducedMotion, speakLevel, showShadow, scale, onPoke }
  const drag = useRef({ active: false, moved: false, startX: 0, startY: 0, lastX: 0, lastY: 0, lastT: 0, offX: 0, offY: 0 })
  const kick = useRef<() => void>(() => {})

  const now = () => performance.now() / 1000

  useEffect(() => {
    const engine = engineRef.current!
    engine.setState(state, now())
    engine.setExpression(expression, now())
    kick.current()
  }, [state, expression])

  // Gaze: a fixed point, the pointer, or free roaming.
  useEffect(() => {
    const engine = engineRef.current!
    if (lookAt) {
      engine.setLookTarget({ x: clamp1(lookAt.x), y: clamp1(lookAt.y) })
      return
    }
    if (!followCursor || typeof window === 'undefined') {
      engine.setLookTarget(null)
      return
    }
    const onMove = (e: globalThis.PointerEvent) => {
      const el = canvasRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height * 0.33
      engine.setLookTarget({ x: clamp1((e.clientX - cx) / LOOK_RANGE_PX), y: clamp1((e.clientY - cy) / LOOK_RANGE_PX) })
    }
    const onLeave = () => engine.setLookTarget(null)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      engine.setLookTarget(null)
    }
  }, [followCursor, lookAt?.x, lookAt?.y, lookAt === null])

  // Animation loop: steps at a pixel art frame rate and snaps to device pixels.
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const engine = engineRef.current!
    let raf = 0
    let last = -1
    let frameCount = 0
    let snapX = 0
    let snapY = 0
    const paint = () => {
      const t = now()
      const l = live.current
      const frame = engine.frame(t, { reducedMotion: l.reducedMotion, speakLevel: l.speakLevel, shadow: l.showShadow })
      ctx.imageSmoothingEnabled = false
      drawFrame(ctx, frame, PALETTES[l.theme], l.scale)
    }
    const place = () => {
      const d = drag.current
      if (!d.active) {
        d.offX *= 0.6
        d.offY *= 0.6
        if (Math.abs(d.offX) < 0.5) d.offX = 0
        if (Math.abs(d.offY) < 0.5) d.offY = 0
      }
      const ratio = window.devicePixelRatio || 1
      if (frameCount % 30 === 0) {
        // Cancel any sub pixel layout offset so art pixels land on device pixels.
        const prev = canvas.style.transform
        canvas.style.transform = 'none'
        const r = canvas.getBoundingClientRect()
        canvas.style.transform = prev
        snapX = (Math.round(r.left * ratio) - r.left * ratio) / ratio
        snapY = (Math.round(r.top * ratio) - r.top * ratio) / ratio
      }
      const x = Math.round((d.offX + snapX) * ratio) / ratio
      const y = Math.round((d.offY + snapY) * ratio) / ratio
      canvas.style.transform = x || y ? `translate(${x}px, ${y}px)` : 'none'
    }
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop)
      const ratio = window.devicePixelRatio || 1
      if (ratio !== dpr) setDpr(ratio)
      if (last >= 0 && ms - last < 1000 / FPS) return
      last = ms
      frameCount++
      place()
      paint()
    }
    kick.current = () => {
      if (animationPaused) paint()
    }
    paint()
    if (!animationPaused) raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [animationPaused, dpr, scale, resolvedTheme])

  const poke = () => {
    engineRef.current!.poke(now())
    live.current.onPoke?.()
    kick.current()
  }

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const d = drag.current
    Object.assign(d, { active: true, moved: false, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, lastT: now() })
  }
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    if (!d.active) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.moved && Math.hypot(dx, dy) < DRAG_START_PX) return
    d.moved = true
    const t = now()
    const dt = Math.max(1 / 240, t - d.lastT)
    engineRef.current!.setDrag({ vx: (e.clientX - d.lastX) / dt, vy: (e.clientY - d.lastY) / dt })
    Object.assign(d, { offX: dx, offY: dy, lastX: e.clientX, lastY: e.clientY, lastT: t })
  }
  const onPointerUp = () => {
    const d = drag.current
    if (!d.active) return
    d.active = false
    engineRef.current!.setDrag(null)
    if (!d.moved) poke()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!interactive) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      poke()
    }
  }

  return (
    <canvas
      ref={canvasRef}
      width={GRID_W * scale}
      height={GRID_H * scale}
      className={className}
      role={interactive ? 'button' : 'img'}
      aria-label={ariaLabel}
      tabIndex={interactive ? 0 : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      style={{
        width: `${cssW}px`,
        height: `${cssH}px`,
        imageRendering: 'pixelated',
        touchAction: interactive ? 'none' : undefined,
        cursor: interactive ? 'grab' : undefined,
        display: 'block',
        ...style,
      }}
    />
  )
}
