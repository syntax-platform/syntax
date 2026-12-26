// Where balls come to rest in a round bowl: each new one in the lowest place that is left, against the glass or the others.
export interface Spot { x: number; y: number }

/** So many balls of radius `r` in a bowl of radius 1 round (0, 0), y downward, from the bottom up. */
function rest(many: number, r: number): Spot[] {
  const wall = 1 - r
  const put: Spot[] = [{ x: 0, y: wall }]
  const clear = (spot: Spot) => Math.hypot(spot.x, spot.y) <= wall + 1e-6 && put.every(one => Math.hypot(one.x - spot.x, one.y - spot.y) >= 2 * r - 1e-6)
  let free: Spot[] = []
  const beside = (ball: Spot) => {
    // Against the glass.
    const far = Math.hypot(ball.x, ball.y)
    if (far > 1e-9) {
      const along = (far * far + wall * wall - 4 * r * r) / (2 * far)
      const off = Math.sqrt(Math.max(-1, wall * wall - along * along))
      if (off >= 0) for (const side of [-1, 1]) free.push({ x: (ball.x * along - side * ball.y * off) / far, y: (ball.y * along + side * ball.x * off) / far })
    }
    // In the dip between two.
    for (const other of put) {
      const [dx, dy] = [other.x - ball.x, other.y - ball.y]
      const apart = Math.hypot(dx, dy)
      if (apart < 1e-9 || apart > 4 * r) continue
      const up = Math.sqrt(4 * r * r - (apart * apart) / 4)
      for (const side of [-1, 1]) free.push({ x: (ball.x + other.x) / 2 - (side * dy * up) / apart, y: (ball.y + other.y) / 2 + (side * dx * up) / apart })
    }
  }
  beside(put[0]!)
  while (put.length < many) {
    free = free.filter(clear)
    if (!free.length) break
    // The lowest, and of two as low the one nearer to the middle. Two sides take turns by twos, so that colours that
    // come in turn do not end up apart.
    const side = put.length % 4 < 2 ? 1 : -1
    const next = free.reduce((best, one) => (one.y > best.y + 1e-6 || (one.y > best.y - 1e-6 && (Math.abs(one.x) < Math.abs(best.x) - 1e-6 || (Math.abs(one.x) < Math.abs(best.x) + 1e-6 && one.x * side > best.x * side))) ? one : best))
    put.push(next)
    beside(next)
  }
  return put
}

const LARGEST = 0.24
const cache = new Map<string, { r: number; spots: Spot[] }>()
/** The largest balls of which so many lie under `brim`, and where they lie. */
export function pileOf(many: number, brim: number): { r: number; spots: Spot[] } {
  const key = `${many} ${brim}`
  const known = cache.get(key)
  if (known) return known
  const fits = (r: number) => { const spots = rest(many, r); return spots.length === many && spots.every(spot => spot.y - r >= brim) ? spots : null }
  let [r, spots] = [LARGEST, fits(LARGEST)]
  while (!spots) { r *= 0.97; spots = fits(r) }
  cache.set(key, { r, spots })
  return { r, spots }
}
