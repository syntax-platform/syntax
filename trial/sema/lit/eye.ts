/**
 * Eyes in whole pixels.
 *
 * An eye is a capsule `w` by `h` pixels whose ends are rounded by a fixed profile, so its outline
 * depends on its size alone. Two eyes of one size are the same shape pixel for pixel, and a side can
 * never grow a stray pixel. A lean slides whole rows (or, for a flat eye, whole columns), so every
 * edge stays a clean stair and the eye keeps its thickness.
 */
export interface EyeShape {
  w: number
  h: number
  /** A lean, in pixels: how far the bottom row sits from the top row (tall eye) or the right end from the left (flat eye). */
  slant: number
  /** A lid rests on the eye: its top edge is flat. */
  lidded: boolean
  /** Which eye of the pair: -1 the left, 1 the right. An odd width sits away from the nose, so the pair stays mirrored. */
  side: number
}

/** How far each line is set in at an end, counted from the end, by the length of the capsule's short side. */
const ROUND: number[][] = [[], [], [], [], [1], [1], [1], [2, 1], [2, 1], [2, 1], [3, 2, 1], [3, 2, 1], [3, 2, 1, 1]]

/**
 * How far line `i` of `n` slides for a lean of `slant` pixels end to end. The two halves mirror each
 * other, so a leaning eye is the same shape turned upside down.
 */
function slide(i: number, n: number, slant: number) {
  if (n < 2 || !slant) return 0
  const far = i > (n - 1) / 2, k = far ? n - 1 - i : i, part = Math.abs(slant) * k / (n - 1)
  const whole = Math.floor(part + .5 - 1e-9)
  return Math.sign(slant) * (far ? Math.abs(slant) - whole : whole)
}

/** The eye's pixels as [x, y] from its centre: (0, 0) is the pixel just right of and below the centre. */
export function eyeCells(s: EyeShape): [number, number][] {
  const { w, h } = s, tall = h >= w, long = tall ? h : w
  const inset = ROUND[Math.min(tall ? w : h, ROUND.length - 1)]!
  const out: [number, number][] = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    // How far this pixel is from the nearer end, and from the nearer side.
    const end = tall ? Math.min(j, h - 1 - j) : Math.min(i, w - 1 - i)
    const side = tall ? Math.min(i, w - 1 - i) : s.lidded ? h - 1 - j : Math.min(j, h - 1 - j)
    const cut = end < inset.length && end < long / 2 && !(s.lidded && tall && j < h / 2) ? inset[end]! : 0
    if (side < cut) continue
    out.push(tall ? [i + slide(j, h, s.slant), j] : [i, j + slide(i, w, s.slant)])
  }
  // A lean can leave one pixel standing proud of an edge. Take those off, so every step is at least two pixels long.
  if (s.slant && Math.min(w, h) >= 3) for (let pass = 0; pass < 2; pass++) {
    const has = new Set(out.map(c => c[0] + ',' + c[1]))
    const lone = (x: number, y: number) => +has.has((x - 1) + ',' + y) + +has.has((x + 1) + ',' + y) + +has.has(x + ',' + (y - 1)) + +has.has(x + ',' + (y + 1)) < 2
    const keep = out.filter(([x, y]) => !lone(x, y))
    if (keep.length === out.length) break
    out.length = 0
    out.push(...keep)
  }
  // Centre the whole shape. An odd size cannot sit on the centre: across it sits away from the nose, down it sits up.
  const xs = out.map(c => c[0]), ys = out.map(c => c[1])
  const left = Math.min(...xs), wide = Math.max(...xs) - left + 1, top = Math.min(...ys), high = Math.max(...ys) - top + 1
  const x0 = s.side < 0 ? -Math.ceil(wide / 2) : -Math.floor(wide / 2), y0 = -Math.ceil(high / 2)
  return out.map(([x, y]) => [x - left + x0, y - top + y0])
}

/**
 * A lean in whole pixels of travel over `length` lines, at most `most`. One pixel of travel is only a
 * kink, so a lean shows from two pixels up. Where the two halves could not mirror each other (an odd
 * travel over an odd length), the travel is one less.
 */
export function slantOf(tan: number, length: number, most = Infinity) {
  let travel = Math.min(most, Math.round(Math.abs(tan) * (length - 1)))
  if (length % 2 && travel % 2) travel--
  return travel >= 2 ? Math.sign(tan) * travel : 0
}

/** Keeps a value through a short dip. Used for the open height of an eye, so a blink changes nothing around it. */
export class Through {
  private value = NaN
  private low = 0
  constructor(private readonly seconds = .6) {}
  step(now: number, dt: number) {
    if (Number.isNaN(this.value) || now >= this.value - .05) { this.value = now; this.low = 0 }
    else if ((this.low += dt) > this.seconds) { this.value = now; this.low = 0 }
    return this.value
  }
}
