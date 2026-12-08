import { clamp } from './math'

export interface SemaRotation { yaw: number; pitch: number }
export type SemaMove = 'turn' | 'loader'

export const FRONT: SemaRotation = { yaw: 0, pitch: 0 }
export const MOVE_DURATION = { turn: 1050, loader: 720 } as const

function ease(t: number) {
  return t * t * (3 - 2 * t)
}

// Cubic interpolation keeps the angular velocity continuous at both profiles.
function arc(time: number, duration: number, start: number, end: number, speedIn: number, speedOut: number) {
  const t = clamp(time / duration), u = 1 - t
  return start + (end - start) * ease(t) + duration * t * u * (u * speedIn - t * speedOut)
}

export function sampleSemaMove(move: SemaMove, ms: number): SemaRotation {
  if (ms <= 0 || ms >= MOVE_DURATION[move]) return FRONT
  if (move === 'loader') {
    const t = ms / MOVE_DURATION.loader
    return { yaw: 360 * ease(t), pitch: 8 * Math.sin(Math.PI * t) }
  }
  if (ms < 230) return { yaw: arc(ms, 230, 0, 90, 0, .55), pitch: 10 * Math.sin(Math.PI * ms / 820) }
  if (ms < 570) return { yaw: arc(ms - 230, 340, 90, 270, .55, .55), pitch: 10 * Math.sin(Math.PI * ms / 820) }
  if (ms < 820) return { yaw: arc(ms - 570, 250, 270, 366, .55, 0), pitch: 10 * Math.sin(Math.PI * ms / 820) }
  return { yaw: arc(ms - 820, 230, 366, 360, 0, 0), pitch: -2 * Math.sin(Math.PI * (ms - 820) / 230) }
}

export function playSemaMove(host: HTMLElement, move: SemaMove, draw: (rotation: SemaRotation) => void) {
  const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  let onScreen = typeof IntersectionObserver !== 'function'
  let raf = 0
  let elapsed = 0
  let previous: number | undefined
  let breath: Animation | undefined
  const duration = MOVE_DURATION[move]

  const sync = () => {
    if (!onScreen || document.hidden || preference?.matches) {
      cancelAnimationFrame(raf)
      raf = 0
      previous = undefined
      breath?.pause()
      if (preference?.matches) {
        breath?.cancel()
        breath = undefined
        elapsed = duration
        draw(FRONT)
      }
      return
    }
    if (elapsed < duration) {
      if (!raf) raf = requestAnimationFrame(tick)
    } else if (move === 'loader') {
      if (breath) breath.play()
      else breath = host.animate?.(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.018, .98)' }, { transform: 'scale(1)' }],
        { duration: 2000, iterations: Infinity, easing: 'ease-in-out' },
      )
    }
  }

  function tick(now: number) {
    raf = 0
    elapsed = Math.min(duration, elapsed + (previous === undefined ? 0 : now - previous))
    previous = now
    if (elapsed > 0) draw(sampleSemaMove(move, elapsed))
    sync()
  }

  const observer = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(entries => {
        onScreen = entries.some(entry => entry.isIntersecting)
        sync()
      })
    : null

  observer?.observe(host)
  preference?.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  sync()
  return () => {
    cancelAnimationFrame(raf)
    breath?.cancel()
    observer?.disconnect()
    preference?.removeEventListener('change', sync)
    document.removeEventListener('visibilitychange', sync)
  }
}

