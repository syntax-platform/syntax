// Handwriting: the places a hand went through, made into one smooth line. A mouse and a finger draw a line as wide all
// along; a pen draws one that is wider where it is pressed.

/** How wide a line is, in squares. */
export const WIDTH = { fine: 0.075, wide: 0.17 } as const

/** Adds a place to what is being written, a little steadied, unless the hand has hardly moved. */
export function addTo(pts: number[], x: number, y: number, p: number, least: number, steady: number): void {
  const n = pts.length
  if (n) {
    const [lx, ly, lp] = [pts[n - 3]!, pts[n - 2]!, pts[n - 1]!]
    x = lx + (x - lx) * steady
    y = ly + (y - ly) * steady
    p = lp + (p - lp) * 0.35
    if (Math.hypot(x - lx, y - ly) < least) return
  }
  pts.push(x, y, p)
}

const short = (n: number) => String(Math.round(n * 1000) / 1000)

/** One line through the middles between the places, so it has no corners. */
export function linePath(pts: readonly number[]): string {
  if (!pts.length) return ''
  const at = (i: number) => `${short(pts[i]!)} ${short(pts[i + 1]!)}`
  if (pts.length < 6) return `M${at(0)}l.001 0`
  let d = `M${at(0)}`
  for (let i = 3; i < pts.length - 3; i += 3) d += `Q${at(i)} ${short((pts[i]! + pts[i + 3]!) / 2)} ${short((pts[i + 1]! + pts[i + 4]!) / 2)}`
  return `${d}L${at(pts.length - 3)}`
}

/** Drawn the same way round as the outline, or the two would cut each other out where they overlap. */
const dot = (x: number, y: number, r: number) => `M${short(x - r)} ${short(y)}a${short(r)} ${short(r)} 0 1 0 ${short(2 * r)} 0a${short(r)} ${short(r)} 0 1 0 ${short(-2 * r)} 0Z`

/** The outline of a line that is wider where the pen was pressed. */
export function penPath(pts: readonly number[], width: number): string {
  const wide = (p: number) => (width * (0.4 + 1.1 * Math.min(1, Math.max(0, p)))) / 2
  if (pts.length < 6) return pts.length ? dot(pts[0]!, pts[1]!, wide(pts[2]!)) : ''
  // The same smooth line as above, in short steps.
  const way: [number, number, number][] = [[pts[0]!, pts[1]!, wide(pts[2]!)]]
  for (let i = 3; i < pts.length - 3; i += 3) {
    const [x0, y0, r0] = way.at(-1)!
    const [cx, cy, cr] = [pts[i]!, pts[i + 1]!, wide(pts[i + 2]!)]
    const [x1, y1, r1] = [(cx + pts[i + 3]!) / 2, (cy + pts[i + 4]!) / 2, (cr + wide(pts[i + 5]!)) / 2]
    const steps = Math.min(5, Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.18)))
    for (let s = 1; s <= steps; s++) {
      const u = s / steps, v = 1 - u
      way.push([v * v * x0 + 2 * u * v * cx + u * u * x1, v * v * y0 + 2 * u * v * cy + u * u * y1, r0 + (r1 - r0) * u])
    }
  }
  way.push([pts.at(-3)!, pts.at(-2)!, wide(pts.at(-1)!)])
  const left: string[] = [], right: string[] = []
  let dots = ''
  let before: [number, number] | null = null
  way.forEach(([x, y, r], i) => {
    const [ax, ay] = way[Math.max(0, i - 1)]!, [bx, by] = way[Math.min(way.length - 1, i + 1)]!
    const long = Math.hypot(bx - ax, by - ay)
    const u: [number, number] = long ? [(bx - ax) / long, (by - ay) / long] : before ?? [1, 0]
    // Where the pen turns back on itself, and at both ends, the line is round.
    if (i === 0 || i === way.length - 1 || (before && before[0] * u[0] + before[1] * u[1] < 0.5)) dots += dot(x, y, r)
    left.push(`${short(x - u[1] * r)} ${short(y + u[0] * r)}`)
    right.push(`${short(x + u[1] * r)} ${short(y - u[0] * r)}`)
    before = u
  })
  return `M${[...left, ...right.reverse()].join('L')}Z${dots}`
}

/** Takes out the places a straight line would go through anyway. What is left looks the same and takes far less room. */
export function thin(pts: readonly number[], off = 0.012): number[] {
  const keep = new Uint8Array(pts.length / 3)
  const last = keep.length - 1
  if (last < 0) return []
  keep[0] = keep[last] = 1
  const parts: [number, number][] = [[0, last]]
  while (parts.length) {
    const [a, b] = parts.pop()!
    const [ax, ay, dx, dy] = [pts[a * 3]!, pts[a * 3 + 1]!, pts[b * 3]! - pts[a * 3]!, pts[b * 3 + 1]! - pts[a * 3 + 1]!]
    const long = Math.hypot(dx, dy)
    let most = off, at = -1
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [pts[i * 3]! - ax, pts[i * 3 + 1]! - ay]
      const away = long ? Math.abs(px * dy - py * dx) / long : Math.hypot(px, py)
      if (away > most) [most, at] = [away, i]
    }
    if (at >= 0) {
      keep[at] = 1
      parts.push([a, at], [at, b])
    }
  }
  const out: number[] = []
  // Smoothing goes through the middles, so places far apart would cut a bend: one is kept at least every few.
  let gap = 0
  keep.forEach((kept, i) => {
    if (!kept && ++gap < 4) return
    gap = 0
    out.push(tidy(pts[i * 3]!), tidy(pts[i * 3 + 1]!), Math.round(pts[i * 3 + 2]! * 100) / 100)
  })
  return out
}
const tidy = (n: number) => Math.round(n * 1000) / 1000
