import { useEffect, useRef } from 'react'
import type { SchoolMarkKind } from './dataset'

type TickFn = (sec: number) => void
const listeners = new Set<TickFn>()
let rafId = 0
let t0 = 0
let last = 0

function loop(now: number) {
  if (!t0) t0 = now
  if (now - last >= 84) {
    last = now
    const sec = (now - t0) / 1000
    for (const fn of listeners) fn(sec)
  }
  if (listeners.size > 0) rafId = requestAnimationFrame(loop)
  else rafId = 0
}

function subClock(fn: TickFn): () => void {
  listeners.add(fn)
  if (!rafId && typeof requestAnimationFrame !== 'undefined') {
    rafId = requestAnimationFrame(loop)
  }
  return () => {
    listeners.delete(fn)
    if (listeners.size === 0 && rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }
}

function prefersReduced(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Animated pixel-art school shield / spark / brackets emblem (14x14 art grid).
 * Crisp integer pixels, calm breathing gleam, zero blur.
 */
export function PixelSchoolMark({
  kind,
  size = 28,
  onColor = false,
  dark = false,
}: {
  kind: SchoolMarkKind
  size?: number
  onColor?: boolean
  dark?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    const G = 14
    canvas.width = G
    canvas.height = G

    const p = (x: number, y: number, c: string) => {
      if (x < 0 || y < 0 || x >= G || y >= G) return
      ctx.fillStyle = c
      ctx.fillRect(x, y, 1, 1)
    }

    const draw = (t: number) => {
      ctx.clearRect(0, 0, G, G)
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2)

      if (kind === 'shield') {
        const edge = onColor ? 'rgba(255,255,255,0.92)' : dark ? '#91b3ff' : '#1b3da8'
        const fill = onColor ? 'rgba(255,255,255,0.26)' : dark ? '#243a75' : '#2656e8'
        const hi = onColor ? 'rgba(255,255,255,0.52)' : dark ? '#5580f5' : '#5882ff'
        const star = pulse > 0.55 ? '#fff7d1' : '#ffd86b'

        for (let y = 1; y <= 12; y++) {
          const half = y <= 7 ? 5 : Math.max(0, 5 - (y - 7))
          for (let x = 7 - half; x <= 6 + half; x++) {
            const isEdge = y === 1 || x === 7 - half || x === 6 + half || (y === 12 && (x === 6 || x === 7))
            if (isEdge) p(x, y, edge)
            else if (x < 7 && y < 7) p(x, y, hi)
            else p(x, y, fill)
          }
        }
        // Gleaming pixel compass inside shield
        p(6, 5, star)
        p(7, 5, star)
        p(6, 6, star)
        p(7, 6, star)
        p(6, 4, star)
        p(7, 7, star)
        p(5, 6, star)
        p(8, 5, star)
        return
      }

      if (kind === 'spark') {
        // Example Tutoring: warm animated pixel 4-point lantern spark
        const edge = onColor ? 'rgba(255,255,255,0.92)' : dark ? '#f5cd6a' : '#855704'
        const mid = onColor ? 'rgba(255,255,255,0.45)' : dark ? '#c9931c' : '#d6971a'
        const core = '#fffbe0'
        const reach = pulse > 0.5 ? 5 : 4

        for (let d = -reach; d <= reach; d++) {
          p(6 + d, 6, edge)
          p(7 + d, 7, edge)
          p(6, 6 + d, edge)
          p(7, 7 + d, edge)
        }
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (Math.abs(dx) + Math.abs(dy) <= 2) {
              p(6 + dx, 6 + dy, mid)
              p(7 + dx, 7 + dy, mid)
            }
          }
        }
        p(6, 6, core)
        p(7, 6, core)
        p(6, 7, core)
        p(7, 7, core)
        return
      }

      // Brackets mark
      const col = onColor ? '#ffffff' : dark ? '#b799ff' : '#6c3ce5'
      for (let y = 3; y <= 10; y++) {
        p(2, y, col)
        p(11, y, col)
      }
      p(3, 3, col); p(4, 3, col); p(3, 10, col); p(4, 10, col)
      p(9, 3, col); p(10, 3, col); p(9, 10, col); p(10, 10, col)
      const dot = pulse > 0.5 ? '#ffffff' : col
      p(6, 6, dot); p(7, 6, dot); p(6, 7, dot); p(7, 7, dot)
    }

    draw(0)
    if (prefersReduced()) return
    return subClock(draw)
  }, [kind, onColor, dark])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        imageRendering: 'pixelated',
        display: 'block',
        flexShrink: 0,
      }}
    />
  )
}

/**
 * Tiny animated pixel gleam star stamped on shiny finished cards.
 */
export function PixelGleamStar({ size = 16 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    canvas.width = 10
    canvas.height = 10

    const draw = (t: number) => {
      ctx.clearRect(0, 0, 10, 10)
      const arm = Math.sin(t * 2.6) > 0 ? 4 : 3
      ctx.fillStyle = 'rgba(255,255,255,0.68)'
      for (let d = -arm; d <= arm; d++) {
        ctx.fillRect(5 + d, 5, 1, 1)
        ctx.fillRect(5, 5 + d, 1, 1)
      }
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(4, 4, 3, 3)
      ctx.fillRect(5, 3, 1, 5)
      ctx.fillRect(3, 5, 5, 1)
    }

    draw(0)
    if (prefersReduced()) return
    return subClock(draw)
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        imageRendering: 'pixelated',
        display: 'block',
      }}
    />
  )
}
