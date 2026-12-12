import { useEffect, useState } from 'react'
import type { SemaLookPoint } from './Sema'

/**
 * Where Sema glances next. Each look holds for a beat, like someone glancing
 * around a room: aside, up, a quick peek the other way, then back to you.
 * Centre comes up often so Sema keeps meeting your eye.
 */
const GLANCES: readonly { x: number; y: number; holdMs: number }[] = [
  { x: 0, y: 0, holdMs: 2600 },
  { x: -0.85, y: -0.15, holdMs: 1500 },
  { x: -0.55, y: -0.7, holdMs: 1100 },
  { x: 0, y: 0, holdMs: 2200 },
  { x: 0.9, y: 0.1, holdMs: 1300 },
  { x: 0.4, y: 0.65, holdMs: 900 },
  { x: 0, y: 0, holdMs: 2400 },
  { x: 0.75, y: -0.6, holdMs: 1200 },
  { x: -0.9, y: 0.2, holdMs: 800 },
  { x: 0, y: 0, holdMs: 2800 },
]

/** Cycles through the glances while not paused; holds the centre when paused. */
export function useGlance(paused: boolean): SemaLookPoint {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (paused) return
    const timer = window.setTimeout(
      () => setIndex(i => (i + 1) % GLANCES.length),
      GLANCES[index]!.holdMs,
    )
    return () => window.clearTimeout(timer)
  }, [index, paused])
  const look = paused ? GLANCES[0]! : GLANCES[index]!
  return { x: look.x, y: look.y }
}

/**
 * True once the mouse has been still for `idleMs` (and from the start on
 * touch screens, which have no hover cursor to follow).
 */
export function usePointerIdle(idleMs = 2500): boolean {
  const [idle, setIdle] = useState(true)
  useEffect(() => {
    let timer = 0
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), idleMs)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.clearTimeout(timer)
    }
  }, [idleMs])
  return idle
}
