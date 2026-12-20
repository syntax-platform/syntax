import { createContext, useContext, useEffect, useRef, type AnchorHTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { m, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion'
import './pressFace.css'

/**
 * How a face answers the pointer (owner, 2026-12-13, after trying three versions with their own mouse):
 * - "lean", for a big card: a resting pointer is a finger on the face. The middle goes in by REST, the edge nearest the
 *   finger LEAN further and the edge across from it LEAN less, so nothing ever rises. The owner found 2.6 too strong and
 *   0.9 too weak.
 * - "ready", for a tile: a resting pointer only lifts the face LIFT, a sign it can be pressed.
 * Held down, both sink PRESS_SINK and tip toward the finger, the edge under it PRESS_TIP further and the edge across from
 * it as much less, so it still never rises or goes past the 6px side. On a big card the lean turns into the held tip as
 * one movement, and back again on release.
 */
export type PressFeel = 'lean' | 'ready'
const REST = 1.5
const LEAN = 1.5
const LIFT = 0.8
const PRESS_SINK = 3
const PRESS_TIP = 1.6
/** A face wider than this moves less, so a big card is calmer than a small tile and not only larger. */
const CALM_FROM = 260

/**
 * A pointer sweeping across a leaning face rests on it more lightly: at SWEEP pixels a millisecond and faster the face
 * goes in half as far, and below DRIFT not less at all. Speed is smoothed over about SMOOTH milliseconds, and once the
 * pointer has been still for SETTLE milliseconds the face sinks back to its full depth (owner, 2026-12-13).
 */
const DRIFT = 0.3
const SWEEP = 1.5
const SMOOTH = 80
const SETTLE = 120
const LIGHTEST = 0.5

/** Where the finger is, with some weight: it lags a little behind the pointer and settles without a wobble. */
const WEIGHT = { stiffness: 210, damping: 30, mass: 1.15 }

/** Follows the finger closely and settles without a bounce: a key has no wobble. */
const FOLLOW = { stiffness: 420, damping: 38, mass: 1 }
const PRESS = { stiffness: 1500, damping: 78, mass: 1 }
/** Lighter and back again, slower than the pointer is followed, so the depth never jumps. */
const EASE = { stiffness: 260, damping: 34, mass: 1 }

/** The glint's middle, in hundredths of the face's width from its left, and how much of it shows. */
interface Light {
  across: MotionValue<number>
  shown: MotionValue<number>
}
const LightContext = createContext<Light | null>(null)

export interface PressFaceProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  ref?: Ref<HTMLAnchorElement>
  /** "ready" (the default) for a tile, "lean" for a big card. */
  feel?: PressFeel
}

/**
 * A large raised link: a face standing on a darker side, as one wide key. The side never moves. Under a mouse a tile
 * lifts a hair and a big card leans toward the pointer; held down, either sinks and tips toward the finger and follows
 * it with a little weight. The light shows what the face did: the part that has gone in falls into shade, the part
 * across from it catches the light, and a soft glint slides over the face. What the key looks like (its size, colour
 * and side) belongs to whoever uses it; pressFace.css says how.
 */
export function PressFace({ feel = 'ready', children, className, onPointerEnter, onPointerMove, onPointerLeave, onPointerDown, onPointerUp, onPointerCancel, onKeyDown, ...rest }: PressFaceProps) {
  const still = useReducedMotion() ?? false
  const off = rest['aria-disabled'] === true || rest['aria-disabled'] === 'true'
  // Measured once, in page coordinates, as the pointer comes in. The side does not move, so it stays right.
  const box = useRef({ left: 0, top: 0, width: 1, height: 1 })
  const x = useSpring(0, FOLLOW)
  const y = useSpring(0, FOLLOW)
  const resting = useSpring(0, FOLLOW)
  const pressed = useSpring(0, PRESS)
  const heavyX = useSpring(0, WEIGHT)
  const heavyY = useSpring(0, WEIGHT)
  // How far in the face goes, 1 when the pointer is still or slow, LIGHTEST when it sweeps.
  const depth = useSpring(1, EASE)
  const speed = useRef({ x: 0, y: 0, at: 0, smooth: 0, settle: 0 })
  useEffect(() => () => window.clearTimeout(speed.current.settle), [])

  /** How the face sits: how far it sinks, how far its near edge goes in further, and where the finger is. */
  const pose = () => {
    const down = pressed.get()
    const over = resting.get() * (1 - down)
    const calm = Math.min(1, CALM_FROM / box.current.width)
    const sink = PRESS_SINK * down
    const tip = PRESS_TIP * calm * down
    if (feel === 'ready') return { sink: sink - LIFT * over, tip, at: [heavyX.get(), heavyY.get()] }
    // The lean follows the pointer closely, the held tip with weight; between the two, the finger is part of each.
    const lean = over * depth.get()
    const mix = (light: number, heavy: number) => light + (heavy - light) * down
    return { sink: sink + REST * calm * lean, tip: tip + LEAN * calm * lean, at: [mix(x.get(), heavyX.get()), mix(y.get(), heavyY.get())] }
  }

  const transform = useTransform(() => {
    const { sink, tip, at } = pose()
    if (Math.abs(sink) < 0.003 && tip < 0.003) return 'none'
    const { width, height } = box.current
    const px = at[0] * 2
    const py = at[1] * 2
    // We look at the key from a little in front, so "in" is drawn as down the screen, over the side. Leaning left or
    // right is a slant; leaning to the front or back is a stretch; the turn makes the pressed corner go away from us.
    // In a corner the two share one tip, so the corner across from the finger stays where it was and never rises.
    const share = tip / Math.max(1, Math.abs(px) + Math.abs(py))
    const slant = Math.atan((px * share) / (width / 2))
    const stretch = 1 + (py * share) / (height / 2)
    const turn = (half: number) => Math.asin(Math.min(0.5, (1.53 * tip) / half))
    return (
      `translateY(${sink.toFixed(3)}px) skewY(${slant.toFixed(5)}rad) scaleY(${stretch.toFixed(5)}) ` +
      `perspective(${Math.max(900, width * 4.6).toFixed(0)}px) translateZ(${(-1.53 * tip).toFixed(2)}px) rotateX(${(-py * turn(height / 2)).toFixed(5)}rad) rotateY(${(px * turn(width / 2)).toFixed(5)}rad)`
    )
  })

  // The shade's middle lies beyond the pointer, outside the face when the pointer is near an edge. So what shows is a
  // slope from dark to light across the face, never a spot that sits on the pointer (pressFace.css).
  const shadeX = useTransform(() => `${((pose().at[0] * 150) / SHADE_SIZE).toFixed(3)}%`)
  const shadeY = useTransform(() => `${((pose().at[1] * 150) / SHADE_SIZE).toFixed(3)}%`)
  // The light shows only what the face did: the slope it tips into, and a little of how far it sank. In the middle it
  // goes in level, with no slope to show, so only a little of the shade stays.
  const shade = useTransform(() => {
    const down = pressed.get()
    const { at } = pose()
    const slope = Math.min(1, Math.hypot(at[0], at[1]) * 2.4)
    const leaning = feel === 'lean' ? resting.get() * depth.get() * (0.3 + 0.7 * slope) : 0
    return leaning * (1 - down) + Math.min(1, down * (0.25 + slope))
  })
  // The face tips toward the pointer, so the glint slides the other way.
  const across = useTransform(() => 50 - pose().at[0] * 90)
  const shown = useTransform(() => resting.get() * (1 - pressed.get()))
  const light = useRef<Light>({ across, shown })
  const glint = useTransform(() => `translateX(${(across.get() - 50).toFixed(3)}%)`)

  const place = (event: PointerEvent<HTMLElement>) => {
    const { left, top, width, height } = box.current
    const within = (value: number) => Math.max(-0.5, Math.min(0.5, value))
    return [within((event.pageX - left) / width - 0.5), within((event.pageY - top) / height - 0.5)] as const
  }
  const press = (value: 0 | 1) => (still ? pressed.jump(value) : pressed.set(value))
  const follow = (event: PointerEvent<HTMLElement>) => {
    const was = speed.current
    const gap = Math.max(1, event.timeStamp - was.at)
    const now = Math.hypot(event.pageX - was.x, event.pageY - was.y) / gap
    const smooth = was.smooth + (now - was.smooth) * (1 - Math.exp(-gap / SMOOTH))
    window.clearTimeout(was.settle)
    speed.current = { x: event.pageX, y: event.pageY, at: event.timeStamp, smooth, settle: window.setTimeout(calm, SETTLE) }
    const fast = Math.min(1, Math.max(0, (smooth - DRIFT) / (SWEEP - DRIFT)))
    depth.set(1 - (1 - LIGHTEST) * fast)
  }
  const calm = () => {
    speed.current.smooth = 0
    depth.set(1)
  }

  return (
    <a
      // Held down and moved, a link would be dragged away instead of tipping.
      draggable={false}
      {...rest}
      className={`sx-press${className ? ` ${className}` : ''}`}
      onPointerEnter={event => {
        onPointerEnter?.(event)
        if (off) return
        const at = event.currentTarget.getBoundingClientRect()
        box.current = { left: at.left + window.scrollX, top: at.top + window.scrollY, width: at.width || 1, height: at.height || 1 }
        if (still || event.pointerType !== 'mouse') return
        // The finger lands where it lands: the shade starts there and does not slide in from the last place.
        const [px, py] = place(event)
        x.jump(px)
        y.jump(py)
        heavyX.jump(px)
        heavyY.jump(py)
        window.clearTimeout(speed.current.settle)
        speed.current = { x: event.pageX, y: event.pageY, at: event.timeStamp, smooth: 0, settle: 0 }
        depth.jump(1)
        resting.set(1)
      }}
      onPointerMove={event => {
        onPointerMove?.(event)
        if (off || still) return
        // A finger on a touch screen moves the tip only while it is down.
        if (event.pointerType !== 'mouse' && pressed.get() < 0.01) return
        const [px, py] = place(event)
        x.set(px)
        y.set(py)
        heavyX.set(px)
        heavyY.set(py)
        if (feel === 'lean') follow(event)
      }}
      onPointerLeave={event => {
        const leave = () => {
          onPointerLeave?.(event)
          window.clearTimeout(speed.current.settle)
          resting.set(0)
          press(0)
        }
        // A small button laid over the face, such as a card's menu, marked data-press-keep and kept beside the face:
        // the pointer is still on the card, so the face stays as it is until the pointer leaves both.
        const face = event.currentTarget
        const to = event.relatedTarget instanceof Element ? event.relatedTarget.closest('[data-press-keep]') : null
        if (!to || !to.parentElement?.contains(face)) return leave()
        press(0)
        to.addEventListener('pointerleave', (next: Event) => {
          const onward = (next as MouseEvent).relatedTarget
          if (!(onward instanceof Node && face.contains(onward))) leave()
        }, { once: true })
      }}
      onPointerDown={event => {
        onPointerDown?.(event)
        if (off || event.button !== 0) return
        // The finger lands where it lands, and the tip starts there. With reduced motion nothing tips: it goes in level.
        if (event.pointerType !== 'mouse' && !still) {
          const [px, py] = place(event)
          heavyX.jump(px)
          heavyY.jump(py)
        }
        press(1)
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
        // A key on the keyboard presses the middle, unless a mouse is resting on the face.
        if (resting.get() < 0.01) {
          heavyX.jump(0)
          heavyY.jump(0)
        }
        press(1)
        window.setTimeout(() => press(0), 110)
      }}
    >
      <m.span className="sx-press-face" style={{ transform }}>
        <LightContext value={light.current}>{children}</LightContext>
        <m.span className="sx-press-shade" aria-hidden="true" style={{ x: shadeX, y: shadeY, opacity: shade }} />
        <m.span className="sx-press-glint" aria-hidden="true" style={{ transform: glint, opacity: shown }} />
      </m.span>
    </a>
  )
}

/** The shade is this many times as wide and as high as the face (pressFace.css: inset -110% on every side). */
const SHADE_SIZE = 3.2

/**
 * The name on a PressFace. Under the pointer it is underlined and rests a shade softer, and where the glint passes, its
 * letters and the line under them are fully bright. The bright words are a copy seen through a window: the window slides
 * one way and the copy the other, so only transforms move. `--press-text-left` is how far the name starts from the
 * face's left edge.
 */
export function PressName({ children }: { children: string }) {
  const light = useContext(LightContext)
  return (
    <span className="sx-press-name">
      <span className="sx-press-name-words">{children}</span>
      {light && <Glinting words={children} light={light} />}
    </span>
  )
}

function Glinting({ words, light }: { words: string; light: Light }) {
  // From the middle of the name to the middle of the glint: cqw is a hundredth of the face's width.
  const away = (way: 1 | -1) => () => `translateX(calc(${way} * (${light.across.get().toFixed(3)}cqw - var(--press-text-left, 0px) - 50%)))`
  const pane = useTransform(away(1))
  const copy = useTransform(away(-1))
  return (
    <m.span className="sx-press-name-window" aria-hidden="true" style={{ transform: pane, opacity: light.shown }}>
      <m.span className="sx-press-name-copy" data-words={words} style={{ transform: copy }} />
    </m.span>
  )
}
