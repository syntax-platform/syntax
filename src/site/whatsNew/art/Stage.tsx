// The frame every picture of a change stands in: one flat colour, its size in pixels, and whether somebody sees it.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import './art.css'

export interface Scene {
  wide: number
  high: number
  /** It is on the screen. Nothing moves before that, and nothing goes on after it. */
  seen: boolean
  /** It only shows how it ends. */
  still: boolean
}

/** `ground` is its colour by day and by night. */
export function Stage({ ground: [day, night], children }: { ground: readonly [day: string, night: string]; children: (scene: Scene) => ReactNode }) {
  const frame = useRef<HTMLSpanElement>(null)
  const [[wide, high], setSize] = useState([0, 0])
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = frame.current
    if (!el || typeof ResizeObserver === 'undefined' || typeof IntersectionObserver === 'undefined') return
    const room = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]))
    const sight = new IntersectionObserver(looks => setSeen(looks.at(-1)!.isIntersecting), { threshold: 0.6 })
    room.observe(el)
    sight.observe(el)
    return () => { room.disconnect(); sight.disconnect() }
  }, [])
  return (
    <span ref={frame} data-testid="change-art" className="sx-art" style={{ '--day': day, '--night': night } as CSSProperties} aria-hidden="true">
      {wide > 0 && children({ wide, high, seen, still: prefersReducedMotion() })}
    </span>
  )
}
