/**
 * One shared requestAnimationFrame loop for all visible animated Planets
 * (and optional orbit listeners). Renders once per frame with minimal CPU
 * overhead and pauses automatically when the document tab is hidden.
 */

type TickListener = (phaseSec: number, dtSec: number) => void

const activeListeners = new Set<TickListener>()
let rafId: number | null = null
let elapsedSec = 0
let lastNowMs: number | null = null
let visibilityWired = false

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}

function scheduleNext(): void {
  if (
    rafId === null &&
    activeListeners.size > 0 &&
    !isDocumentHidden() &&
    typeof window !== 'undefined' &&
    typeof window.requestAnimationFrame === 'function'
  ) {
    rafId = window.requestAnimationFrame(loop)
  }
}

function cancelLoop(): void {
  if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
  lastNowMs = null
}

function ensureVisibilityListener(): void {
  if (visibilityWired || typeof document === 'undefined') return
  visibilityWired = true
  document.addEventListener('visibilitychange', () => {
    if (isDocumentHidden()) {
      cancelLoop()
    } else {
      scheduleNext()
    }
  })
}

function loop(nowMs: number): void {
  rafId = null
  if (activeListeners.size === 0 || isDocumentHidden()) {
    lastNowMs = null
    return
  }

  const dtSec = lastNowMs === null ? 0 : Math.min(0.1, Math.max(0, (nowMs - lastNowMs) / 1000))
  lastNowMs = nowMs
  elapsedSec += dtSec

  for (const listener of activeListeners) {
    listener(elapsedSec, dtSec)
  }

  scheduleNext()
}

/** Subscribe a visible planet to the shared animation clock. Returns an unsubscribe function. */
export function subscribePlanetClock(listener: TickListener): () => void {
  ensureVisibilityListener()
  activeListeners.add(listener)
  scheduleNext()
  return () => {
    activeListeners.delete(listener)
    if (activeListeners.size === 0) {
      cancelLoop()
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
