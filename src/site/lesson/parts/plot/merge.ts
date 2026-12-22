// Two handles that come together join like two drops: one outline round both, waisted where they meet.
export interface Drop { x: number; y: number; r: number }

const n = (value: number) => value.toFixed(2)
const round = ({ x, y, r }: Drop) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`

/** The outline round two drops, or null while they are further apart than `reach`. */
export function joined(a: Drop, b: Drop, reach: number): string | null {
  const far = Math.hypot(b.x - a.x, b.y - a.y)
  if (far >= reach) return null
  if (far <= Math.abs(a.r - b.r) + 0.8) return round(a.r >= b.r ? a : b)
  // The waist is a circle resting against both. It is small when they first touch and widens as they close.
  const close = 1 - far / reach
  const waist = Math.max((far - a.r - b.r) / 2 + 1, 1.2 + close ** 1.35 * 2 * Math.max(a.r, b.r))
  const toA = a.r + waist
  const toB = b.r + waist
  const along = (far * far + toA * toA - toB * toB) / (2 * far)
  const aside = Math.sqrt(Math.max(0, toA * toA - along * along))
  if (aside < 0.1) return null
  const ux = (b.x - a.x) / far
  const uy = (b.y - a.y) / far
  const touch = (drop: Drop, reachTo: number, side: number) => {
    const cx = a.x + ux * along + uy * aside * side
    const cy = a.y + uy * along - ux * aside * side
    return `${n(drop.x + ((cx - drop.x) * drop.r) / reachTo)} ${n(drop.y + ((cy - drop.y) * drop.r) / reachTo)}`
  }
  const arc = (r: number, large: boolean, sweep: 0 | 1, to: string) => `A${n(r)} ${n(r)} 0 ${large ? 1 : 0} ${sweep} ${to}`
  return `M${touch(a, toA, 1)}${arc(waist, false, 0, touch(b, toB, 1))}${arc(b.r, along < far, 1, touch(b, toB, -1))}${arc(waist, false, 0, touch(a, toA, -1))}${arc(a.r, along > 0, 1, touch(a, toA, 1))}Z`
}
