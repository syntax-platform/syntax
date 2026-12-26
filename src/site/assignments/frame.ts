// The frame round one question in a picture of a whole page. All in the picture's own pixels, so it says the same
// at any size on screen.
import type { Part } from './model'

export interface Size { wide: number; high: number }
/** What a hand has hold of: the frame itself, one or two of its sides, or bare paper, where a new frame begins. */
export type Hold = 'new' | 'move' | { left: boolean; right: boolean; top: boolean; bottom: boolean }

const between = (least: number, n: number, most: number) => Math.min(most, Math.max(least, n))
/** A frame smaller than this has no question in it. */
export const leastOf = ({ wide, high }: Size): number => Math.max(wide, high) * 0.03

export function holdAt(part: Part | null, x: number, y: number, reach: number): Hold {
  if (!part) return 'new'
  const { x: l, y: t, w, h } = part
  if (x < l - reach || x > l + w + reach || y < t - reach || y > t + h + reach) return 'new'
  // Inside, a small frame keeps a middle to be carried by.
  const [i, j] = [Math.min(reach, w / 4), Math.min(reach, h / 4)]
  const sides = { left: x < l + i, right: x > l + w - i, top: y < t + j, bottom: y > t + h - j }
  return sides.left || sides.right || sides.top || sides.bottom ? sides : 'move'
}

/** The frame after a hand went from one place to another. Null when what it drew is too small to be meant. */
export function pulled(part: Part | null, hold: Hold, from: readonly [number, number], to: readonly [number, number], size: Size): Part | null {
  const { wide, high } = size, least = leastOf(size)
  if (hold === 'new' || !part) {
    const [ax, bx] = [between(0, from[0], wide), between(0, to[0], wide)], [ay, by] = [between(0, from[1], high), between(0, to[1], high)]
    const w = Math.abs(ax - bx), h = Math.abs(ay - by)
    return w < least || h < least ? null : { x: Math.min(ax, bx), y: Math.min(ay, by), w, h, wide, high }
  }
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  if (hold === 'move') return { ...part, x: between(0, part.x + dx, wide - part.w), y: between(0, part.y + dy, high - part.h) }
  let [l, t, r, b] = [part.x, part.y, part.x + part.w, part.y + part.h]
  if (hold.left) l = between(0, l + dx, r - least)
  if (hold.right) r = between(l + least, r + dx, wide)
  if (hold.top) t = between(0, t + dy, b - least)
  if (hold.bottom) b = between(t + least, b + dy, high)
  return { x: l, y: t, w: r - l, h: b - t, wide, high }
}

/** Where a frame begins without a hand: across the page, near its top, as most questions lie. */
export const firstFrame = ({ wide, high }: Size): Part => ({ x: wide * 0.05, y: high * 0.06, w: wide * 0.9, h: high * 0.24, wide, high })

/** The same frame after the picture has been turned once to the right. */
export const turnedPart = ({ x, y, w, h, wide, high }: Part): Part => ({ x: high - y - h, y: x, w: h, h: w, wide: high, high: wide })

export function partWords({ x, y, w, h, wide, high }: Part): string {
  const of = (n: number, all: number) => `${Math.round((n / all) * 100)}%`
  return `Frame ${of(x, wide)} from the left, ${of(y, high)} from the top, ${of(w, wide)} wide and ${of(h, high)} high.`
}
