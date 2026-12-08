/**
 * One shared requestAnimationFrame loop for all visible animated Planets.
 * Throttled to ~16 fps so slow pixel-art self-rotation stays crisp with
 * minimal CPU overhead even when many planets are mounted at once.
 */

type TickListener = (phaseSec: number) => void

const FRAME_INTERVAL_MS = 62 // ~16 fps

const activeListeners = new Set<TickListener>()
let rafId: number | null = null
let startTimeMs = 0
let lastTickMs = 0

function loop(nowMs: number): void {
  rafId = null
  if (activeListeners.size === 0) return

  if (startTimeMs === 0) {
    startTimeMs = nowMs
    lastTickMs = nowMs - FRAME_INTERVAL_MS
  }

  if (nowMs - lastTickMs >= FRAME_INTERVAL_MS) {
    lastTickMs = nowMs
    const phaseSec = (nowMs - startTimeMs) / 1000
    for (const listener of activeListeners) {
      listener(phaseSec)
    }
  }

  if (activeListeners.size > 0 && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(loop)
  }
}

/** Subscribe a visible planet to the shared animation clock. Returns an unsubscribe function. */
export function subscribePlanetClock(listener: TickListener): () => void {
  activeListeners.add(listener)
  if (rafId === null && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(loop)
  }
  return () => {
    activeListeners.delete(listener)
    if (activeListeners.size === 0 && rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId)
      rafId = null
    }
  }
}

/** Current count of active animated planets (exposed for diagnostics and tests). */
export function getActivePlanetClockCount(): number {
  return activeListeners.size
}

/** Subscribe to prefers-reduced-motion media query changes. */
export function subscribeReducedMotion(onChange: (reduced: boolean) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  const handler = () => onChange(mq.matches)
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }
  mq.addListener(handler)
  return () => mq.removeListener(handler)
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
