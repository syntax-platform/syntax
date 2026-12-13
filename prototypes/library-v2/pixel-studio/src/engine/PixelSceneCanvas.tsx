import { useEffect, useRef } from 'react'
import { buildPixelPalette, type SyntaxHue } from './palette'
import { renderPixelScene, type SceneId } from './scenes'
import { PixelStage, STAGE_H, STAGE_W } from './stage'

type TickFn = (sec: number) => void
const subscribers = new Set<TickFn>()
let rafHandle = 0
let startTime = 0
let lastFrame = 0

function tick(now: number) {
  if (!startTime) startTime = now
  // Authentic crisp 18fps pixel-art cadence (55ms step) -> silky & super low CPU!
  if (now - lastFrame >= 55) {
    lastFrame = now
    const sec = (now - startTime) / 1000
    for (const fn of subscribers) fn(sec)
  }
  if (subscribers.size > 0) rafHandle = requestAnimationFrame(tick)
  else rafHandle = 0
}

function subscribeClock(fn: TickFn): () => void {
  subscribers.add(fn)
  if (!rafHandle && typeof requestAnimationFrame !== 'undefined') {
    rafHandle = requestAnimationFrame(tick)
  }
  return () => {
    subscribers.delete(fn)
    if (subscribers.size === 0 && rafHandle) {
      cancelAnimationFrame(rafHandle)
      rafHandle = 0
    }
  }
}

function prefersReduced(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export interface PixelSceneCanvasProps {
  scene: SceneId
  hue: SyntaxHue
  dark: boolean
  finished?: boolean
  paused?: boolean
  slow?: boolean
  /** Live interactive pointer light offset (-1..1). Moves the 3D pixel shading in real time! */
  lightOffset?: { x: number; y: number; active: boolean }
  className?: string
}

/**
 * Reusable zero-GC 3D-shaded animated pixel art cover canvas.
 * Pauses automatically when scrolled offscreen or under prefers-reduced-motion.
 */
export function PixelSceneCanvas({
  scene,
  hue,
  dark,
  finished = false,
  paused = false,
  slow = false,
  lightOffset,
  className,
}: PixelSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<PixelStage | null>(null)
  const imageDataRef = useRef<ImageData | null>(null)
  const visibleRef = useRef<boolean>(true)
  const lightRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const lastSecRef = useRef<number>(0)

  lightRef.current = lightOffset ?? { x: 0, y: 0, active: false }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = STAGE_W
    canvas.height = STAGE_H
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    if (!stageRef.current) stageRef.current = new PixelStage()
    if (!imageDataRef.current) imageDataRef.current = ctx.createImageData(STAGE_W, STAGE_H)

    const pal = buildPixelPalette(hue, dark)
    const stage = stageRef.current
    const imgData = imageDataRef.current

    const paint = (sec: number) => {
      if (!visibleRef.current) return
      lastSecRef.current = sec
      const lo = lightRef.current
      stage.setLightOffset(lo.x, lo.y)
      renderPixelScene(stage, scene, pal, slow ? sec * 0.25 : sec, {
        finished,
        pointerX: lo.active ? (lo.x + 1) * 0.5 : null,
      })
      stage.blit(ctx, imgData)
    }

    // Observe visibility so offscreen canvases use zero CPU
    let io: IntersectionObserver | null = null
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        entries => {
          const vis = entries[0]?.isIntersecting ?? true
          visibleRef.current = vis
          if (vis) paint(lastSecRef.current)
        },
        { rootMargin: '64px' },
      )
      io.observe(canvas)
    }

    paint(lastSecRef.current)
    if (paused || prefersReduced()) {
      return () => io?.disconnect()
    }

    const unsub = subscribeClock(paint)
    return () => {
      unsub()
      io?.disconnect()
    }
  }, [scene, hue, dark, finished, paused, slow])

  // Immediate repaint on live pointer light move when paused (e.g. Studio Inspector!)
  useEffect(() => {
    if (!paused && !prefersReduced()) return
    const canvas = canvasRef.current
    const stage = stageRef.current
    const imgData = imageDataRef.current
    if (!canvas || !stage || !imgData) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pal = buildPixelPalette(hue, dark)
    const lo = lightRef.current
    stage.setLightOffset(lo.x, lo.y)
    renderPixelScene(stage, scene, pal, lastSecRef.current, {
      finished,
      pointerX: lo.active ? (lo.x + 1) * 0.5 : null,
    })
    stage.blit(ctx, imgData)
  }, [lightOffset?.x, lightOffset?.y, lightOffset?.active, paused, scene, hue, dark, finished])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        imageRendering: 'pixelated',
      }}
    />
  )
}
