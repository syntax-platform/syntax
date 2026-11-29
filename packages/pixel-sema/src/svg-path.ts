/**
 * Reads the SVG path strings that bloub produces (absolute M, L, C, A and Z)
 * and flattens them into polygons, so pixel-sema can rasterize exactly the
 * shapes the engine computed.
 */

export interface Pt {
  x: number
  y: number
}

const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi

function tokenize(d: string): (string | number)[] {
  const out: (string | number)[] = []
  const re = /([MLCAZHV])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(d))) out.push(m[1] ? m[1] : Number(m[2]))
  return out
}

/** Flattens an SVG elliptical arc (endpoint form) into points, excluding the start. */
function arcPoints(p0: Pt, rx: number, ry: number, rotDeg: number, large: number, sweep: number, p1: Pt): Pt[] {
  if (rx === 0 || ry === 0) return [p1]
  const phi = (rotDeg * Math.PI) / 180
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)
  const dx = (p0.x - p1.x) / 2
  const dy = (p0.y - p1.y) / 2
  const x1 = cos * dx + sin * dy
  const y1 = -sin * dx + cos * dy
  let arx = Math.abs(rx)
  let ary = Math.abs(ry)
  const lambda = (x1 * x1) / (arx * arx) + (y1 * y1) / (ary * ary)
  if (lambda > 1) {
    arx *= Math.sqrt(lambda)
    ary *= Math.sqrt(lambda)
  }
  const num = arx * arx * ary * ary - arx * arx * y1 * y1 - ary * ary * x1 * x1
  const den = arx * arx * y1 * y1 + ary * ary * x1 * x1
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / (den || 1)))
  const cxp = (coef * arx * y1) / ary
  const cyp = (-coef * ary * x1) / arx
  const cx = cos * cxp - sin * cyp + (p0.x + p1.x) / 2
  const cy = sin * cxp + cos * cyp + (p0.y + p1.y) / 2
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    return a
  }
  const t1 = angle(1, 0, (x1 - cxp) / arx, (y1 - cyp) / ary)
  let dt = angle((x1 - cxp) / arx, (y1 - cyp) / ary, (-x1 - cxp) / arx, (-y1 - cyp) / ary)
  if (!sweep && dt > 0) dt -= Math.PI * 2
  if (sweep && dt < 0) dt += Math.PI * 2
  const steps = Math.max(2, Math.ceil(Math.abs(dt) / (Math.PI / 12)))
  const pts: Pt[] = []
  for (let i = 1; i <= steps; i++) {
    const t = t1 + (dt * i) / steps
    pts.push({ x: cx + arx * Math.cos(t) * cos - ary * Math.sin(t) * sin, y: cy + arx * Math.cos(t) * sin + ary * Math.sin(t) * cos })
  }
  return pts
}

/** Flattens a path into subpaths. `closed` tells whether each one ended with Z. */
export function flattenPath(d: string, curveSteps = 6): { pts: Pt[]; closed: boolean }[] {
  const tokens = tokenize(d)
  const subpaths: { pts: Pt[]; closed: boolean }[] = []
  let cur: { pts: Pt[]; closed: boolean } | null = null
  let pos: Pt = { x: 0, y: 0 }
  let cmd = ''
  let i = 0
  const num = () => tokens[i++] as number
  while (i < tokens.length) {
    const t = tokens[i]
    if (typeof t === 'string') {
      cmd = t.toUpperCase()
      i++
      if (cmd === 'Z') {
        if (cur) cur.closed = true
        cur = null
        continue
      }
    }
    if (cmd === 'M') {
      pos = { x: num(), y: num() }
      cur = { pts: [pos], closed: false }
      subpaths.push(cur)
      cmd = 'L'
    } else if (cmd === 'L') {
      pos = { x: num(), y: num() }
      if (!cur) subpaths.push((cur = { pts: [], closed: false }))
      cur.pts.push(pos)
    } else if (cmd === 'C') {
      const c1 = { x: num(), y: num() }
      const c2 = { x: num(), y: num() }
      const p = { x: num(), y: num() }
      if (!cur) subpaths.push((cur = { pts: [pos], closed: false }))
      for (let s = 1; s <= curveSteps; s++) {
        const u = s / curveSteps
        const v = 1 - u
        cur.pts.push({
          x: v * v * v * pos.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * p.x,
          y: v * v * v * pos.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * p.y,
        })
      }
      pos = p
    } else if (cmd === 'A') {
      const rx = num()
      const ry = num()
      const rot = num()
      const large = num()
      const sweep = num()
      const p = { x: num(), y: num() }
      if (!cur) subpaths.push((cur = { pts: [pos], closed: false }))
      cur.pts.push(...arcPoints(pos, rx, ry, rot, large, sweep, p))
      pos = p
    } else {
      // Unknown command or stray number: skip it rather than loop forever.
      i++
    }
  }
  return subpaths.filter((s) => s.pts.length > 0)
}

/** Parses `matrix(a,b,c,d,e,f)`. */
export function parseMatrix(m: string): [number, number, number, number, number, number] | null {
  const nums = m.match(NUMBER)
  if (!nums || nums.length < 6) return null
  const v = nums.slice(0, 6).map(Number)
  return [v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, v[5]!]
}

export function bbox(pts: Pt[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pts) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}
