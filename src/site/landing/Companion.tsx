import { useRef } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'
import { PixelSema, type PixelSemaState } from '../sema/pixel/PixelSema'

export function Companion({ state, size }: { state: PixelSemaState; size: number }) {
  const host = useRef<HTMLSpanElement>(null)
  const visible = useInView(host, { margin: '100px' })
  const still = useReducedMotion()
  return <span ref={host} className="land-companion" aria-hidden="true">
    <PixelSema key={still ? state : undefined} decorative interactive={false} showTail={false} size={size}
      state={state === 'sleep' ? 'idle' : state} expression={state === 'sleep' ? 'sleepy' : undefined}
      animationPaused={!visible || !!still} followCursor={visible && !still && state !== 'sleep'} />
  </span>
}
