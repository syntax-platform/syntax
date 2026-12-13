import { useRef, type AnchorHTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { m, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import './pressFace.css'

/**
 * In pixels, over a side 6 deep. Under a resting finger the middle goes in by REST; the edge nearest the finger goes in
 * LEAN further and the edge across from it LEAN less, so nothing ever rises. A full press takes the whole face to FULL. Resting is a hint, not a press: the
 * owner found 2.6 too strong and 0.9 too weak (2026-12-13).
 */
const REST = 1.5
const LEAN = 1.5
const FULL = 4.5

/** Follows the finger closely and settles without a bounce: a key has no wobble. */
const FOLLOW = { stiffness: 420, damping: 38, mass: 1 }
const PRESS = { stiffness: 1500, damping: 78, mass: 1 }

export interface PressFaceProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  ref?: Ref<HTMLAnchorElement>
}

/**
 * A large raised link: a face standing on a darker side, as one wide key. The side never moves. A mouse over it is a
 * finger resting on the key: the face goes in a little, deepest under the pointer, and that deep spot follows the
 * pointer around. A press sends the whole face down. What the key looks like (its size, colour and side) belongs to
 * whoever uses it; pressFace.css says how.
 */
export function PressFace({ children, className, onPointerEnter, onPointerMove, onPointerLeave, onPointerDown, onPointerUp, onPointerCancel, onKeyDown, ...rest }: PressFaceProps) {
  const still = useReducedMotion() ?? false
  const off = rest['aria-disabled'] === true || rest['aria-disabled'] === 'true'
  // Measured once, in page coordinates, as the pointer comes in. The side does not move, so it stays right.
  const box = useRef({ left: 0, top: 0, width: 1, height: 1 })
  const x = useSpring(0, FOLLOW)
  const y = useSpring(0, FOLLOW)
  const resting = useSpring(0, FOLLOW)
  const pressed = useSpring(0, PRESS)

  const transform = useTransform(() => {
    const down = pressed.get()
    const lean = resting.get() * (1 - down)
    const px = x.get() * 2
    const py = y.get() * 2
    if (lean < 0.002 && down < 0.002) return 'none'
    const { width, height } = box.current
    // We look at the key from a little in front, so "in" is drawn as down the screen, over the side. Leaning left or
    // right is a slant; leaning to the front or back is a stretch; the turn makes the pressed corner go away from us.
    // In a corner the two share one lean, so the corner across from the finger stays where it was and never rises.
    const share = (LEAN * lean) / Math.max(1, Math.abs(px) + Math.abs(py))
    const slant = Math.atan((px * share) / (width / 2))
    const stretch = 1 + (py * share) / (height / 2)
    const turn = (half: number) => Math.asin(Math.min(0.5, 2.3 / half)) * lean
    return (
      `translateY(${(REST * lean + FULL * down).toFixed(3)}px) skewY(${slant.toFixed(5)}rad) scaleY(${stretch.toFixed(5)}) ` +
      `perspective(${Math.max(900, width * 4.6).toFixed(0)}px) translateZ(${(-2.3 * lean).toFixed(2)}px) rotateX(${(-py * turn(height / 2)).toFixed(5)}rad) rotateY(${(px * turn(width / 2)).toFixed(5)}rad)`
    )
  })
  // The dent: soft shade that sits under the pointer. It is 1.6 times the face's size (pressFace.css).
  const dentX = useTransform(() => `${x.get() * 62.5}%`)
  const dentY = useTransform(() => `${y.get() * 62.5}%`)
  const dent = useTransform(() => resting.get() * (1 - pressed.get() * 0.6))

  const place = (event: PointerEvent<HTMLElement>) => {
    const { left, top, width, height } = box.current
    const within = (value: number) => Math.max(-0.5, Math.min(0.5, value))
    return [within((event.pageX - left) / width - 0.5), within((event.pageY - top) / height - 0.5)] as const
  }
  const press = (value: 0 | 1) => (still ? pressed.jump(value) : pressed.set(value))

  return (
    <a
      {...rest}
      className={`sx-press${className ? ` ${className}` : ''}`}
      onPointerEnter={event => {
        onPointerEnter?.(event)
        if (off) return
        const at = event.currentTarget.getBoundingClientRect()
        box.current = { left: at.left + window.scrollX, top: at.top + window.scrollY, width: at.width || 1, height: at.height || 1 }
        if (still || event.pointerType !== 'mouse') return
        // The finger lands where it lands: the dent starts there and does not slide in from the last place.
        const [px, py] = place(event)
        x.jump(px)
        y.jump(py)
        resting.set(1)
      }}
      onPointerMove={event => {
        onPointerMove?.(event)
        if (off || still || event.pointerType !== 'mouse') return
        const [px, py] = place(event)
        x.set(px)
        y.set(py)
      }}
      onPointerLeave={event => {
        onPointerLeave?.(event)
        resting.set(0)
        press(0)
      }}
      onPointerDown={event => {
        onPointerDown?.(event)
        if (!off && event.button === 0) press(1)
      }}
      onPointerUp={event => {
        onPointerUp?.(event)
        press(0)
      }}
      onPointerCancel={event => {
        onPointerCancel?.(event)
        resting.set(0)
        press(0)
      }}
      onKeyDown={(event: KeyboardEvent<HTMLAnchorElement>) => {
        onKeyDown?.(event)
        if (off || event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return
        press(1)
        window.setTimeout(() => press(0), 110)
      }}
    >
      <m.span className="sx-press-face" style={{ transform }}>
        {children}
        <m.span className="sx-press-dent" aria-hidden="true" style={{ x: dentX, y: dentY, opacity: dent }} />
      </m.span>
    </a>
  )
}
