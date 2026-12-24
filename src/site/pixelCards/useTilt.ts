import { useRef, type PointerEvent } from 'react'
import { useSpring, useTransform, type SpringOptions } from 'framer-motion'
import { usePrefersReducedMotion } from '../ui/useMedia'
import type { PixelLight } from './picture'

const SPRING: SpringOptions = { stiffness: 210, damping: 20, mass: 0.7 }

/**
 * A card that leans toward the mouse, with the light moving over it. Everything runs on motion values, so a leaning
 * card renders nothing. A finger scrolls the page instead, and with reduced motion the card stays flat.
 */
export function useTilt(degrees: number) {
  const still = usePrefersReducedMotion() || degrees <= 0
  const light = useRef<((light: PixelLight) => void) | null>(null)
  const x = useSpring(0, SPRING)
  const y = useSpring(0, SPRING)
  const near = useSpring(0, SPRING)

  return {
    light,
    /** -1 to 1 across and down the card, and 0 to 1 for how much the mouse is on it. */
    x,
    y,
    near,
    rotateX: useTransform(y, at => at * degrees),
    rotateY: useTransform(x, at => at * -degrees),
    handlers: {
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (still || event.pointerType === 'touch') return
        const box = event.currentTarget.getBoundingClientRect()
        const across = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1))
        const down = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1))
        x.set(across)
        y.set(down)
        near.set(1)
        light.current?.({ x: across, y: down })
      },
      onPointerLeave: () => {
        x.set(0)
        y.set(0)
        near.set(0)
        light.current?.(null)
      },
    },
  }
}
