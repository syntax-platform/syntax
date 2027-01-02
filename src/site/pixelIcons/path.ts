export type Point = readonly [number, number]

const COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }
const kept = new Map<string, Point[][]>()

/** The numbers after a letter. An arc's two flags are one figure each, and may stand against what follows. */
function numbersOf(text: string, arcs: boolean): number[] {
  const out: number[] = []
  const number = /[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/iy, flag = /[\s,]*([01])/y
  for (let at = 0; ; ) {
    const next = arcs && (out.length % 7 === 3 || out.length % 7 === 4) ? flag : number
    next.lastIndex = at
    const found = next.exec(text)
    if (!found) return out
    out.push(Number(found[1]))
    at = next.lastIndex
  }
}

/** The lines of an SVG path as points close together, so that they can be moved, measured and drawn by plain sums. */
export function readPath(d: string): Point[][] {
  const known = kept.get(d)
  if (known) return known
  const lines: Point[][] = []
  let line: Point[] = []
  let x = 0, y = 0, fromX = 0, fromY = 0, pullX = 0, pullY = 0, before = ''
  const to = (px: number, py: number) => { line.push([px, py]) }
  for (const [, letter, numbers] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const up = letter!.toUpperCase(), own = letter !== up
    const all = numbersOf(numbers!, up === 'A')
    const each = COUNT[up]!
    for (let n = 0; n === 0 || n < all.length; n += each || 1) {
      const a = all.slice(n, n + each), ox = own ? x : 0, oy = own ? y : 0
      const act = up === 'M' && n > 0 ? 'L' : up
      const startX = x, startY = y
      if (act === 'M') {
        x = fromX = a[0]! + ox; y = fromY = a[1]! + oy
        lines.push((line = [[x, y]]))
      } else if (act === 'Z') {
        x = fromX; y = fromY
        to(x, y)
        lines.push((line = [[x, y]]))
      } else if (act === 'L' || act === 'H' || act === 'V') {
        if (act !== 'V') x = a[0]! + ox
        if (act !== 'H') y = a[act === 'V' ? 0 : 1]! + oy
        to(x, y)
      } else if (act === 'A') {
        x = a[5]! + ox; y = a[6]! + oy
        arc(startX, startY, a[0]!, a[1]!, a[2]!, !!a[3], !!a[4], x, y, to)
      } else {
        const p = a.map((value, i) => value + (i % 2 ? oy : ox))
        const smooth = (act === 'S' && /[CS]/.test(before)) || (act === 'T' && /[QT]/.test(before))
        if (act === 'S' || act === 'T') p.unshift(smooth ? 2 * x - pullX : x, smooth ? 2 * y - pullY : y)
        const cubic = p.length === 6
        pullX = p.at(-4)!; pullY = p.at(-3)!
        x = p.at(-2)!; y = p.at(-1)!
        for (let i = 1; i <= 16; i++) {
          const t = i / 16, u = 1 - t
          const at = (s: number, k: number) => cubic
            ? u * u * u * s + 3 * u * u * t * p[k]! + 3 * u * t * t * p[k + 2]! + t * t * t * p[k + 4]!
            : u * u * s + 2 * u * t * p[k]! + t * t * p[k + 2]!
          to(at(startX, 0), at(startY, 1))
        }
      }
      before = act
    }
  }
  const out = lines.filter(one => one.length > 1)
  kept.set(d, out)
  return out
}

/** SVG's own sums for an arc between two points. */
function arc(x1: number, y1: number, rx: number, ry: number, tilt: number, large: boolean, sweep: boolean, x2: number, y2: number, to: (x: number, y: number) => void): void {
  const turn = tilt * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn)
  const hx = (x1 - x2) / 2, hy = (y1 - y2) / 2
  const px = cos * hx + sin * hy, py = cos * hy - sin * hx
  const over = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2)
  if (over > 1) { rx *= over; ry *= over }
  const under = (rx * py) ** 2 + (ry * px) ** 2
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - under) / under))
  const mx = k * rx * py / ry, my = -k * ry * px / rx
  const cx = cos * mx - sin * my + (x1 + x2) / 2, cy = sin * mx + cos * my + (y1 + y2) / 2
  const start = Math.atan2((py - my) / ry, (px - mx) / rx)
  let by = Math.atan2((-py - my) / ry, (-px - mx) / rx) - start
  if (sweep && by < 0) by += 2 * Math.PI
  if (!sweep && by > 0) by -= 2 * Math.PI
  const steps = Math.max(4, Math.ceil(Math.abs(by) / 0.2))
  for (let i = 1; i <= steps; i++) {
    const a = start + by * i / steps, ax = rx * Math.cos(a), ay = ry * Math.sin(a)
    to(cos * ax - sin * ay + cx, sin * ax + cos * ay + cy)
  }
}
