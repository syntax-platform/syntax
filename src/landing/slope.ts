/** The landing page's question: drag B so the line from A climbs 2 for every 1 across. */
export const SLOPE_START = { a: [-2, -1] as const, b: [2, 1] as const }
export const TARGET_SLOPE = 2

export type SlopeVerdict =
  | { right: true; rise: number; run: number; message: string }
  | { right: false; rise: number; run: number; message: string }

export function checkSlope(a: readonly [number, number], b: readonly [number, number]): SlopeVerdict {
  const run = b[0] - a[0]
  const rise = b[1] - a[1]
  if (run === 0) {
    return { right: false, rise, run, message: 'The line is straight up, so it never moves across. Move the point to the side.' }
  }
  const slope = rise / run
  if (Math.abs(slope - TARGET_SLOPE) < 1e-9) {
    return { right: true, rise, run, message: `Right. It climbs ${Math.abs(rise)} over ${Math.abs(run)} across, which is 2 for every 1.` }
  }
  if (slope === 0) return { right: false, rise, run, message: 'This line is flat. Make it climb.' }
  const amount = readable(Math.abs(slope))
  if (slope < 0) return { right: false, rise, run, message: `This line goes down ${amount} for every 1 across. Make it climb.` }
  const hint = slope < TARGET_SLOPE ? 'Make it steeper.' : 'Make it less steep.'
  return { right: false, rise, run, message: `This line climbs ${amount} for every 1 across. ${hint}` }
}

function readable(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
