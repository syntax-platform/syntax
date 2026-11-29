import { C, type ColorSlot } from './palette.ts'

/** A low resolution frame: one color slot per logical pixel, row major. */
export interface PixelFrame {
  width: number
  height: number
  pixels: Uint8Array
}

export function createFrame(width: number, height: number): PixelFrame {
  return { width, height, pixels: new Uint8Array(width * height) }
}

export function setPx(frame: PixelFrame, x: number, y: number, slot: number): void {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return
  frame.pixels[y * frame.width + x] = slot
}

export function getPx(frame: PixelFrame, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return C.none
  return frame.pixels[y * frame.width + x]!
}

/** A sprite is a list of equal length rows; `.` and space are transparent. */
export type Sprite = readonly string[]

/** Characters every sprite may use. Sprites can override these per call. */
export const LEGEND: Readonly<Record<string, ColorSlot>> = {
  '#': C.eye,
  e: C.eyeLow,
  o: C.shine,
  w: C.white,
  m: C.mouth,
  r: C.tongue,
  k: C.blush,
  K: C.blushSoft,
  p: C.pink,
  y: C.gold,
  i: C.ink,
  O: C.outline,
  g: C.check,
  n: C.notif,
}

export function spriteWidth(sprite: Sprite): number {
  let w = 0
  for (const row of sprite) w = Math.max(w, row.length)
  return w
}

export function mirrorSprite(sprite: Sprite): string[] {
  const w = spriteWidth(sprite)
  return sprite.map((row) => row.padEnd(w, '.').split('').reverse().join(''))
}

export interface StampOptions {
  /** Replace every opaque pixel with this slot (used for one color props). */
  tint?: number
  /** Per call legend overrides, for example `{ '*': C.shine }`. */
  legend?: Readonly<Record<string, number>>
  /** Only draw rows with y below this value (used for clipping). */
  clipBottom?: number
}

/** Draws a sprite with its top left corner at (x, y). */
export function stamp(frame: PixelFrame, sprite: Sprite, x: number, y: number, opts: StampOptions = {}): void {
  for (let r = 0; r < sprite.length; r++) {
    const row = sprite[r]!
    const py = y + r
    if (opts.clipBottom !== undefined && py >= opts.clipBottom) continue
    for (let col = 0; col < row.length; col++) {
      const ch = row[col]!
      if (ch === '.' || ch === ' ') continue
      const slot = opts.tint ?? opts.legend?.[ch] ?? LEGEND[ch]
      if (slot === undefined) continue
      setPx(frame, x + col, py, slot)
    }
  }
}

/** Draws a sprite centered on (cx, cy), rounding toward the top left. */
export function stampCentered(frame: PixelFrame, sprite: Sprite, cx: number, cy: number, opts: StampOptions = {}): void {
  const w = spriteWidth(sprite)
  stamp(frame, sprite, Math.round(cx) - Math.floor(w / 2), Math.round(cy) - Math.floor(sprite.length / 2), opts)
}

/** Counts opaque pixels. Handy in tests. */
export function countOpaque(frame: PixelFrame): number {
  let n = 0
  for (const v of frame.pixels) if (v !== C.none) n++
  return n
}
