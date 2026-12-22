import { prefersReducedMotion } from '../../core/theme/reducedMotion'

export interface Clock {
  /** Draws from 0 to 1 in `ms`, or only the end where nothing should move. Started again, the one before stops. */
  run: (ms: number, draw: (t: number) => void) => void
  stop: () => void
  running: () => boolean
}

/** Time for what a script draws. It is an empty animation of the browser's own, so slowing or pausing a page's movements slows and pauses this with them. */
export function makeClock(on: Element): Clock {
  let time: Animation | null = null
  let frame = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    time?.cancel()
    time = null
  }
  return {
    stop,
    running: () => time !== null,
    run: (ms, draw) => {
      stop()
      if (prefersReducedMotion() || document.hidden || typeof on.animate !== 'function') return draw(1)
      time = on.animate([], { duration: ms })
      const step = () => {
        const t = time?.effect?.getComputedTiming().progress ?? 1
        if (t < 1) frame = requestAnimationFrame(step)
        else time = null
        draw(t)
      }
      frame = requestAnimationFrame(step)
    },
  }
}
