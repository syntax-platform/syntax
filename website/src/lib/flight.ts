/**
 * The paper plane's flight, worked out when the website is built: points along its path at equal distances, each with
 * the way the path is heading there. The plane is moved by a transform through these points, and the trail is a dot at
 * each point that shows as the plane passes and then fades, so nothing but transform and opacity moves (N41).
 */
type Point = [number, number]

/** A path of cubic curves, as `M x y C x y x y x y C ...`, with absolute numbers only. */
function curves(d: string): Point[][] {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number)
  const out: Point[][] = []
  let at: Point = [n[0]!, n[1]!]
  for (let i = 2; i + 5 < n.length; i += 6) {
    const c: Point[] = [at, [n[i]!, n[i + 1]!], [n[i + 2]!, n[i + 3]!], [n[i + 4]!, n[i + 5]!]]
    out.push(c)
    at = c[3]!
  }
  return out
}

function on([a, b, c, d]: Point[], t: number): Point {
  const u = 1 - t
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return [w[0]! * a![0] + w[1]! * b![0] + w[2]! * c![0] + w[3]! * d![0], w[0]! * a![1] + w[1]! * b![1] + w[2]! * c![1] + w[3]! * d![1]]
}

export interface Stop {
  x: number
  y: number
  /** Degrees, 0 pointing right. */
  heading: number
  /** How far along the whole path, 0 to 1. */
  at: number
}

/** `count` stops spread evenly along the path by distance. */
export function stops(d: string, count: number): Stop[] {
  const fine: Point[] = []
  for (const c of curves(d)) for (let i = fine.length ? 1 : 0; i <= 200; i++) fine.push(on(c, i / 200))
  const lengths = [0]
  for (let i = 1; i < fine.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]))
  const total = lengths.at(-1)!
  const out: Stop[] = []
  let j = 1
  for (let k = 0; k < count; k++) {
    const want = (total * k) / (count - 1)
    while (j < fine.length - 1 && lengths[j]! < want) j++
    const [a, b] = [fine[j - 1]!, fine[j]!]
    const f = lengths[j] === lengths[j - 1] ? 0 : (want - lengths[j - 1]!) / (lengths[j]! - lengths[j - 1]!)
    out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, heading: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, at: k / (count - 1) })
  }
  // Keep each heading within half a turn of the one before, so the plane never spins the long way round between stops.
  for (let k = 1; k < out.length; k++) {
    while (out[k]!.heading - out[k - 1]!.heading > 180) out[k]!.heading -= 360
    while (out[k]!.heading - out[k - 1]!.heading < -180) out[k]!.heading += 360
  }
  return out
}
