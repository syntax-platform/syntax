import type { Box } from './define.js'

/** How a drawing lies on the screen: its units times `scale`, moved by `x` and `y`. */
export interface View { scale: number; x: number; y: number }

/** An image can be endlessly far away. The picture opens no wider than this many times, and what is farther stays outside. */
export const WIDEST = 3

const middle = (from: number, to: number, scale: number, room: number) => room / 2 - scale * (from + to) / 2

/** The piece `frame`, and all of `reach` too, as large as the room allows. */
export function fitted(frame: Box, reach: Box | undefined, wide: number, high: number): View {
  const least = Math.min(wide / (frame.right - frame.left), high / (frame.bottom - frame.top))
  const all = reach ? { left: Math.min(frame.left, reach.left), right: Math.max(frame.right, reach.right), top: Math.min(frame.top, reach.top), bottom: Math.max(frame.bottom, reach.bottom) } : frame
  const scale = Math.max(least / WIDEST, Math.min(wide / (all.right - all.left), high / (all.bottom - all.top)))
  // What is too far to show is left out on its own side, and the frame stays whole.
  const held = (from: number, to: number, shown: number, edges: [number, number]): [number, number] => {
    if (to - from <= shown) return [from, to]
    const first = Math.min(Math.max(from, edges[1] - shown), edges[0])
    return [first, first + shown]
  }
  return {
    scale,
    x: middle(...held(all.left, all.right, wide / scale, [frame.left, frame.right]), scale, wide),
    y: middle(...held(all.top, all.bottom, high / scale, [frame.top, frame.bottom]), scale, high),
  }
}

/** Opened wider until `reach` is in the picture, with the point `grip` where it is on the screen. Never closer than it was. */
export function widened(at: View, grip: { x: number; y: number }, reach: Box, least: number, wide: number, high: number): View {
  const x = at.scale * grip.x + at.x, y = at.scale * grip.y + at.y
  /** The scale at which a length of the drawing takes this much of the screen. */
  const fits = (room: number, length: number) => (length > 0 ? room / length : Infinity)
  const scale = Math.min(at.scale, Math.max(least, Math.min(
    fits(x, grip.x - reach.left), fits(wide - x, reach.right - grip.x), fits(y, grip.y - reach.top), fits(high - y, reach.bottom - grip.y))))
  return { scale, x: x - scale * grip.x, y: y - scale * grip.y }
}
