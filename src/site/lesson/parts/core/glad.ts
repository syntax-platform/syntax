import { useRef, type CSSProperties } from 'react'

/** How much of the full movement the first, second and later right answers get. */
const GLAD = [1, 0.75, 0.55, 0.4]
let lesson = ''
let times = 0

/**
 * How lively the pieces are as they turn out right: `--glad`, 1 at first and quieter each time in one lesson. A page that is
 * opened again already right holds still.
 */
export function useGlad(right: boolean): CSSProperties {
  const glad = useRef<number | null>(right ? 0 : null)
  if (!right) glad.current = null
  else if (glad.current === null) {
    if (lesson !== location.pathname) { lesson = location.pathname; times = 0 }
    glad.current = GLAD[Math.min(times, GLAD.length - 1)]!
    times += 1
  }
  return { '--glad': glad.current ?? 1 } as CSSProperties
}
