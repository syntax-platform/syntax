import sharp from 'sharp'
import { bayer, PixelStage } from '../../../src/site/pixelCards/stage'
import { hash } from '../../../src/site/welcome/signInScenes'
import type { RGB } from '../../../src/site/pixelCards/palette'
import { png } from './pixels'

/**
 * The letters of the title, drawn for it in the hand of the Syntax S (src/site/components/SyntaxLogo.tsx): one heavy
 * stroke with straight ends and the same round corner. `d` is the middle of the stroke, in a box HIGH high.
 */
const HIGH = 34
const STROKE = 9
const C = 7.5
const GLYPHS: Record<string, { wide: number; d: string; fill?: string }> = {
  L: { wide: 24, d: `M4.5 0V22a${C} ${C} 0 0 0 ${C} ${C}H24` },
  E: { wide: 24, d: `M24 4.5H12a${C} ${C} 0 0 0 -${C} ${C}V22a${C} ${C} 0 0 0 ${C} ${C}H24M4.5 17H21.5` },
  A: { wide: 29, d: `M4.5 34V12a${C} ${C} 0 0 1 ${C} -${C}H17a${C} ${C} 0 0 1 ${C} ${C}V34M4.5 22H24.5` },
  R: { wide: 28, d: 'M4.5 34V4.5H16.7a6.8 6.8 0 0 1 0 13.6H4.5M14.5 16L21.8 34' },
  N: { wide: 29, d: 'M4.5 0V34M24.5 0V34', fill: 'M0 0H10.5L29 34H18.5Z' },
  B: { wide: 28, d: 'M4.5 16.8H17a6.3 6.3 0 0 1 0 12.7H4.5V4.5H16a6.2 6.2 0 0 1 0 12.3' },
  Y: { wide: 29, d: `M4.5 0V9.5a${C} ${C} 0 0 0 ${C} ${C}H17a${C} ${C} 0 0 0 ${C} -${C}V0M14.5 17V34` },
  I: { wide: 9, d: 'M4.5 0V34' },
  G: { wide: 29, d: `M27 4.5H14a9.5 9.5 0 0 0 -9.5 9.5V20a9.5 9.5 0 0 0 9.5 9.5H24.5V18.5H15` },
  D: { wide: 29, d: 'M4.5 4.5H14a10.5 10.5 0 0 1 10.5 10.5V19a10.5 10.5 0 0 1 -10.5 10.5H4.5Z' },
  C: { wide: 27, d: `M27 4.5H14a9.5 9.5 0 0 0 -9.5 9.5V20a9.5 9.5 0 0 0 9.5 9.5H27` },
  F: { wide: 24, d: `M24 4.5H12a${C} ${C} 0 0 0 -${C} ${C}V34M4.5 18.5H21.5` },
  H: { wide: 29, d: 'M4.5 0V34M24.5 0V34M4.5 17H24.5' },
  K: { wide: 29, d: 'M4.5 0V34M7 18.5H12L22.5 0M13 17L23.5 34' },
  M: { wide: 38, d: 'M4.5 0V34M33.5 0V34', fill: 'M0 0H10.5L19 14.5L27.500 0H38L23.500 25H14.5Z' },
  S: { wide: 28, d: `M26.5 4.5H11a6.3 6.3 0 0 0 0 12.500H17a6.3 6.3 0 0 1 0 12.500H1.5` },
  T: { wide: 28, d: 'M0 4.5H28M14 4.5V34' },
  U: { wide: 29, d: `M4.5 0V22a${C} ${C} 0 0 0 ${C} ${C}H17a${C} ${C} 0 0 0 ${C} -${C}V0` },
  W: { wide: 38, d: `M4.5 0V22a${C} ${C} 0 0 0 ${C} ${C}H26a${C} ${C} 0 0 0 ${C} -${C}V0M19 8V29.5` },
  O: { wide: 30, d: 'M15 4.5a10.5 10.5 0 0 1 10.5 10.5V19a10.5 10.5 0 0 1 -21 0V15a10.5 10.5 0 0 1 10.5 -10.5Z' },
}
const GAP = 3
/** Where a rope can hold a letter: only where there is letter, as shares of its width. */
const ROPES: Record<string, number[]> = { L: [0.18], E: [0.45, 0.85], A: [0.36, 0.64], R: [0.2, 0.55], N: [0.16, 0.84], B: [0.2, 0.55], Y: [0.15, 0.88] }

export type Stuff = 'chalk' | 'stone' | 'gold'
/** Dark line, side, top, and the face from its foot to its head. */
const COLOURS: Record<Stuff, { line: RGB; side: RGB; top: RGB; face: readonly [RGB, RGB, RGB]; lit: RGB }> = {
  chalk: { line: [28, 22, 66], side: [98, 92, 158], top: [214, 214, 246], face: [[222, 222, 244], [242, 242, 252], [255, 255, 255]], lit: [255, 255, 255] },
  stone: { line: [28, 24, 48], side: [58, 56, 84], top: [140, 142, 168], face: [[92, 94, 122], [112, 114, 142], [126, 130, 156]], lit: [170, 174, 198] },
  gold: { line: [74, 28, 30], side: [168, 84, 24], top: [255, 226, 130], face: [[246, 164, 36], [255, 190, 52], [255, 212, 84]], lit: [255, 244, 190] },
}

export interface Letter {
  letter: string
  picture: string
  ropes: number[]
  /** The face, which is what stands and is hit, in art pixels. */
  w: number
  h: number
  /** How far the picture reaches past the face, up and to the right for its depth, and all round for its line. */
  deep: number
  /** From the start of the word. */
  x: number
}

/** A word in one stuff, as letters that stand side by side. */
export async function word(text: string, stuff: Stuff, size: number): Promise<Letter[]> {
  let x = 0
  const letters: Letter[] = []
  for (const letter of text) {
    if (letter === ' ') {
      x += Math.round(11 * size)
      continue
    }
    const w = Math.round(GLYPHS[letter]!.wide * size)
    const h = Math.round(HIGH * size)
    const deep = Math.max(3, Math.round(4.4 * size))
    const picture = `data:image/png;base64,${Buffer.from(await png(await draw(letter, stuff, w, h, deep))).toString('base64')}`
    letters.push({ letter, picture, ropes: ROPES[letter] ?? [], w, h, deep, x })
    x += w + Math.round(GAP * size) + 1
  }
  return letters
}

async function draw(letter: string, stuff: Stuff, w: number, h: number, deep: number): Promise<PixelStage> {
  const { wide, d, fill } = GLYPHS[letter]!
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${wide} ${HIGH}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="#fff" stroke-width="${STROKE}"/>${fill ? `<path d="${fill}" fill="#fff"/>` : ''}</svg>`
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && data[(y * info.width + x) * info.channels + 3]! > 127
  const edge = 1
  const s = new PixelStage(w + deep + edge * 2, h + deep + edge * 2)
  const c = COLOURS[stuff]
  const put = (x: number, y: number, colour: RGB) => s.setBgPixel(x + edge, y + edge + deep, colour)
  for (let z = deep; z >= 1; z--)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) put(x + z, y - z, solid(x, y - 1) ? c.side : c.top)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue
      const at = (1 - y / h) * 2.4 - 0.4
      const tone = Math.max(0, Math.min(2, Math.floor(at) + (at - Math.floor(at) > bayer(x, y) ? 1 : 0)))
      const lit = !solid(x, y - 1) || !solid(x - 1, y)
      const rough = stuff === 'stone' && hash(x * 3.1 + y * 17.7 + letter.charCodeAt(0)) > 0.93
      put(x, y, rough ? c.side : lit ? c.lit : c.face[tone]!)
    }
  // One dark line round the whole of it.
  const filled = s.pixels.slice()
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h && filled[(y * s.w + x) * 4 + 3]! > 0
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) if (!has(x, y) && (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1))) s.setBgPixel(x, y, c.line)
  return s
}

/** A letter in a block of rows: from the block's left edge, and up from its foot. */
export interface Placed extends Letter {
  left: number
  up: number
}
export interface Block {
  letters: Placed[]
  w: number
  h: number
}

/** Rows of words as one block with one left edge, or as stairs that go down to the right over `stairs`. */
export async function block(rows: readonly string[], stuff: Stuff, size: number, stairs?: number): Promise<Block> {
  const drawn = await Promise.all(rows.map(row => word(row, stuff, size)))
  const { h, deep } = drawn[0]![0]!
  const step = h + deep + Math.max(2, Math.round(3 * size))
  const long = drawn.map(row => row.at(-1)!.x + row.at(-1)!.w + deep)
  const from = (i: number) => (stairs ? Math.round(((stairs - long[i]!) * i) / (rows.length - 1)) : 0)
  return {
    letters: drawn.flatMap((row, i) => row.map(letter => ({ ...letter, left: from(i) + letter.x, up: (rows.length - 1 - i) * step }))),
    w: stairs ?? Math.max(...long),
    h: (rows.length - 1) * step + h + deep,
  }
}
