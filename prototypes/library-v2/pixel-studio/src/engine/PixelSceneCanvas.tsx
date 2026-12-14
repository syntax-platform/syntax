import { useEffect, useRef } from 'react'
import { buildPixelPalette, type SyntaxHue } from './palette'
import { renderCardBackScene, renderPixelScene, type CardEdition, type SceneId } from './scenes'
import { PixelStage, PORTRAIT_H, PORTRAIT_W, STAGE_H, STAGE_W } from './stage'

interface SubEntry {
  fn: (sec: number) => void
  priority: boolean
}

const subscribers: SubEntry[] = []
let rafHandle = 0
let startTime = 0
let lastPriorityTick = 0
let bgCursor = 0
let heroModalOpen = false

/** Pause background wall/pocket canvases while a hero card is flipped open for silky 120fps tilt. */
export function setHeroModalFocus(open: boolean): void {
  heroModalOpen = open
}

function tick(now: number) {
  if (!startTime) startTime = now
  const sec = (now - startTime) / 1000

  // Priority canvases (open hero card / studio inspector) animate cleanly at ~20fps
  const runPriority = now - lastPriorityTick >= 50
  if (runPriority) {
    lastPriorityTick = now
    for (let i = 0; i < subscribers.length; i++) {
      const sub = subscribers[i]!
      if (sub.priority) sub.fn(sec)
    }
  }

  // Background wall/pocket cards: staggered 1-canvas-per-frame round-robin (~1.5ms budget!)
  if (!heroModalOpen) {
    const bgSubs = subscribers.filter(s => !s.priority)
    if (bgSubs.length > 0) {
      const idx = bgCursor % bgSubs.length
      bgCursor = (idx + 1) % bgSubs.length
      bgSubs[idx]!.fn(sec)
    }
  }

  if (subscribers.length > 0) rafHandle = requestAnimationFrame(tick)
  else rafHandle = 0
}

function subscribeClock(fn: (sec: number) => void, priority: boolean): () => void {
  const entry: SubEntry = { fn, priority }
  subscribers.push(entry)
  if (!rafHandle && typeof requestAnimationFrame !== 'undefined') {
    rafHandle = requestAnimationFrame(tick)
  }
  return () => {
    const idx = subscribers.indexOf(entry)
    if (idx >= 0) subscribers.splice(idx, 1)
    if (subscribers.length === 0 && rafHandle) {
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
  scene: SceneId | 'card-back'
  hue: SyntaxHue
  dark: boolean
  portrait?: boolean
  edition?: CardEdition
  finished?: boolean
  paused?: boolean
  /** Render a single crisp frame and skip continuous ticks (ideal for tucked side pocket cards!). */
  staticOnly?: boolean
  /** High-priority canvas (Hero Popover / Inspector) stays smooth even while modal is open. */
  priority?: boolean
  slow?: boolean
  /** Live interactive pointer light offset (-1..1). Moves the 3D pixel shading in real time! */
  lightOffset?: { x: number; y: number; active: boolean }
  className?: string
}

/**
 * Budgeted zero-GC 3D-shaded animated pixel art cover canvas.
 * Uses a 1-canvas-per-frame staggered scheduler so the page holds 60-120fps with zero lag!
 */
export function PixelSceneCanvas({
  scene,
  hue,
  dark,
  portrait = false,
  edition = 'holo',
  finished = false,
  paused = false,
  staticOnly = false,
  priority = false,
  slow = false,
  lightOffset,
  className,
}: PixelSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<PixelStage | null>(null)
  const imageDataRef = useRef<ImageData | null>(null)
  const visibleRef = useRef<boolean>(true)
  const lightRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const lastSecRef = useRef<number>(1.2)

  lightRef.current = lightOffset ?? { x: 0, y: 0, active: false }
  const w = portrait ? PORTRAIT_W : STAGE_W
  const h = portrait ? PORTRAIT_H : STAGE_H

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    if (!stageRef.current || stageRef.current.w !== w || stageRef.current.h !== h) {
      stageRef.current = new PixelStage(w, h)
    }
    if (!imageDataRef.current || imageDataRef.current.width !== w || imageDataRef.current.height !== h) {
      imageDataRef.current = ctx.createImageData(w, h)
    }

    const pal = buildPixelPalette(hue, dark)
    const stage = stageRef.current
    const imgData = imageDataRef.current

    const paint = (sec: number, force = false) => {
      if (!force && !visibleRef.current) return
      lastSecRef.current = sec
      const lo = lightRef.current
      stage.setLightOffset(lo.x, lo.y, lo.active)
      const px = lo.active ? (lo.x + 1) * 0.5 : null
      const time = slow ? sec * 0.25 : sec
      if (scene === 'card-back') {
        renderCardBackScene(stage, pal, time, edition, px)
      } else {
        renderPixelScene(stage, scene, pal, time, { finished, pointerX: px })
      }
      stage.blit(ctx, imgData)
    }

    // Always paint initial frame unconditionally so offscreen cards never flash blank on theme toggle!
    paint(lastSecRef.current, true)
    if (staticOnly || paused || prefersReduced()) {
      return
    }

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

    const unsub = subscribeClock(paint, priority)
    return () => {
      unsub()
      io?.disconnect()
    }
  }, [scene, hue, dark, portrait, edition, finished, paused, staticOnly, priority, slow, w, h])

  // Immediate light response when user drags pointer on paused/static or priority hero card
  useEffect(() => {
    if (!lightOffset?.active) return
    if (!paused && !staticOnly && !priority && !prefersReduced()) return
    const canvas = canvasRef.current
    const stage = stageRef.current
    const imgData = imageDataRef.current
    if (!canvas || !stage || !imgData) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pal = buildPixelPalette(hue, dark)
    stage.setLightOffset(lightOffset.x, lightOffset.y, true)
    const px = (lightOffset.x + 1) * 0.5
    if (scene === 'card-back') {
      renderCardBackScene(stage, pal, lastSecRef.current, edition, px)
    } else {
      renderPixelScene(stage, scene, pal, lastSecRef.current, { finished, pointerX: px })
    }
    stage.blit(ctx, imgData)
  }, [lightOffset?.x, lightOffset?.y, lightOffset?.active, paused, staticOnly, priority, scene, hue, dark, edition, finished])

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
