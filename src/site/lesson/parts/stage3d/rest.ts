// Draws one picture after the other while something moves, and none when nothing does or nobody looks.
import { pacer } from './pacer'

export interface Film { wake(): void; end(): void }
/** `draw` makes the picture for a time, `dt` seconds after the one before, and says whether another one is needed. */
export function filmOf(draw: (time: number, dt: number) => boolean, sharpen: (level: number) => void): Film {
  const pace = pacer(sharpen)
  let [frame, last] = [0, 0]
  const step = (time: number) => {
    pace.frame(time)
    const dt = Math.max(0, Math.min(0.05, (time - last) / 1000))
    last = time
    const more = draw(time, dt)
    frame = more && document.visibilityState === 'visible' ? requestAnimationFrame(step) : 0
  }
  const wake = () => { if (!frame) { last = performance.now(); pace.rests(); frame = requestAnimationFrame(step) } }
  const seen = () => { if (document.visibilityState === 'visible') wake() }
  document.addEventListener('visibilitychange', seen)
  return { wake, end() { cancelAnimationFrame(frame); frame = -1; document.removeEventListener('visibilitychange', seen) } }
}
