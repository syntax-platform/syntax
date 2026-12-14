// Moves elements to where the layout says, with look-1.md 6's curves and times (build-1.md, 3). Each element's
// running move is kept here, so where it is at any moment is worked out, never read back from the page: reading
// styles between writes was most of the cost of a press (look-1.md 8). A second press turns every move round from
// where it is.
import { logWarn } from '../core/log'
import type { Pose } from './layout'

let saidStill = false

export type Curve = readonly [number, number, number, number]

/** Everything that flies: fast away, a long soft landing, no bounce. */
export const THROWN: Curve = [0.16, 1, 0.3, 1]
/** The site's --sx-ease-out, for small things. */
export const EASE_OUT: Curve = [0.2, 0.8, 0.2, 1]
export const EASE_IN: Curve = [0.42, 0, 1, 1]

const css = (curve: Curve) => `cubic-bezier(${curve.join(', ')})`

/** The value of a CSS cubic-bezier at a point in time from 0 to 1, as the browser draws it. */
export function ease(curve: Curve, time: number): number {
  if (time <= 0) return 0
  if (time >= 1) return 1
  const [x1, y1, x2, y2] = curve
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let lo = 0
  let hi = 1
  let t = time
  for (let i = 0; i < 24; i += 1) {
    const x = at(x1, x2, t)
    if (Math.abs(x - time) < 1e-5) break
    if (x < time) lo = t
    else hi = t
    t = (lo + hi) / 2
  }
  return at(y1, y2, t)
}

export interface Size {
  w: number
  h: number
}

/**
 * The transform for a pose. Poses name the top left of the scaled box; elements scale and turn about their middle,
 * so the move is the same whichever way it is drawn.
 */
export function transformOf(pose: Pose, size: Size): string {
  const x = pose.x - (size.w * (1 - pose.scale)) / 2
  const y = pose.y - (size.h * (1 - pose.scale)) / 2
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${pose.rotate.toFixed(2)}deg) scale(${pose.scale.toFixed(4)})`
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k

function poseBetween(from: Pose, to: Pose, k: number): Pose {
  return {
    x: mix(from.x, to.x, k),
    y: mix(from.y, to.y, k),
    scale: mix(from.scale, to.scale, k),
    rotate: mix(from.rotate, to.rotate, k),
    opacity: mix(from.opacity, to.opacity, k),
  }
}

interface Running {
  el: HTMLElement
  size: Size
  from: Pose
  to: Pose
  start: number
  delay: number
  duration: number
  curve: Curve
  animation: Animation | null
}

export interface MoveOptions {
  /** Fly from where it is; otherwise it is simply placed. */
  fly: boolean
  delay?: number
  duration?: number
  curve?: Curve
  /** Reduced motion: no travel, a fade of this length when the opacity changes. */
  fadeOnly?: number
}

const same = (a: Pose, b: Pose) =>
  Math.abs(a.x - b.x) < 0.5 &&
  Math.abs(a.y - b.y) < 0.5 &&
  Math.abs(a.scale - b.scale) < 0.002 &&
  Math.abs(a.rotate - b.rotate) < 0.1 &&
  Math.abs(a.opacity - b.opacity) < 0.01

export class Flight {
  private running = new Map<string, Running>()

  constructor(private now: () => number = () => performance.now()) {}

  /** Where an element is now, worked out from its move. Undefined until it has been placed once. */
  poseAt(key: string, at = this.now()): Pose | undefined {
    const move = this.running.get(key)
    if (!move) return undefined
    const time = move.duration <= 0 ? 1 : (at - move.start - move.delay) / move.duration
    return poseBetween(move.from, move.to, ease(move.curve, Math.min(1, Math.max(0, time))))
  }

  /** The pose an element is going to. */
  targetOf(key: string): Pose | undefined {
    return this.running.get(key)?.to
  }

  isMoving(at = this.now()): boolean {
    for (const move of this.running.values()) if (at < move.start + move.delay + move.duration) return true
    return false
  }

  /** Sends an element to a pose. Nothing is read from the page. */
  move(key: string, el: HTMLElement, size: Size, to: Pose, options: MoveOptions): void {
    const at = this.now()
    const previous = this.running.get(key)
    const from = previous && previous.el === el ? this.poseAt(key, at)! : undefined
    previous?.animation?.cancel()
    const place = () => {
      el.style.transform = transformOf(to, size)
      el.style.opacity = to.opacity === 1 ? '' : String(to.opacity)
    }
    const canFly = typeof el.animate === 'function'
    if (!canFly && !saidStill) {
      saidStill = true
      logWarn('library', 'library.no_motion', 'This browser cannot move the cards, so they appear in place.', {})
    }
    if (!from || !options.fly || same(from, to) || !canFly) {
      place()
      this.running.set(key, { el, size, from: to, to, start: at, delay: 0, duration: 0, curve: THROWN, animation: null })
      return
    }
    place()
    if (options.fadeOnly !== undefined) {
      const animation = el.animate([{ opacity: from.opacity }, { opacity: to.opacity }], {
        duration: options.fadeOnly,
        easing: 'ease-out',
        fill: 'backwards',
      })
      const startPose = { ...to, opacity: from.opacity }
      this.running.set(key, { el, size, from: startPose, to, start: at, delay: 0, duration: options.fadeOnly, curve: [0, 0, 0.58, 1], animation })
      this.finish(key, animation)
      return
    }
    const delay = options.delay ?? 0
    const duration = options.duration ?? 480
    const curve = options.curve ?? THROWN
    const animation = el.animate(
      [
        { transform: transformOf(from, size), opacity: from.opacity },
        { transform: transformOf(to, size), opacity: to.opacity },
      ],
      { duration, delay, easing: css(curve), fill: 'backwards' },
    )
    this.running.set(key, { el, size, from, to, start: at, delay, duration, curve, animation })
    this.finish(key, animation)
  }

  private finish(key: string, animation: Animation): void {
    animation.onfinish = () => {
      const move = this.running.get(key)
      if (move?.animation === animation) move.animation = null
      animation.cancel()
    }
  }

  /** Forgets an element that left the page. */
  forget(key: string): void {
    this.running.get(key)?.animation?.cancel()
    this.running.delete(key)
  }

  /** Every key placed so far. */
  keys(): IterableIterator<string> {
    return this.running.keys()
  }
}
