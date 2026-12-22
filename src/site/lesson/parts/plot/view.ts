// Where the plane sits in the drawing, and how it is ruled.
export interface Range { min: number; max: number }

export const WIDTH = 400

export interface View {
  height: number
  left: number
  right: number
  top: number
  bottom: number
  /** Drawing units for one step across and one up. The same, unless the two axes measure very different things. */
  scale: [number, number]
  x: Range
  y: Range
  sx(x: number): number
  sy(y: number): number
  toX(px: number): number
  toY(py: number): number
}

export function viewOf(x: Range, y: Range): View {
  // Numbers stand outside a plane that starts at its axis, so nothing drawn from the corner runs through them.
  const left = x.min >= 0 ? 42 : 20
  const right = WIDTH - 28
  const top = 28
  const under = y.min >= 0 ? 30 : 14
  const shape = (y.max - y.min) / (x.max - x.min)
  // Square units keep a circle round and a right angle right.
  const tall = (right - left) * (shape >= 0.28 && shape <= 1.15 ? shape : 0.78)
  const bottom = top + tall
  const across = (right - left) / (x.max - x.min)
  const up = tall / (y.max - y.min)
  return {
    left, right, top, bottom, x, y,
    height: bottom + under,
    scale: [across, up],
    sx: value => left + (value - x.min) * across,
    sy: value => bottom - (value - y.min) * up,
    toX: px => x.min + (px - left) / across,
    toY: py => y.min + (bottom - py) / up,
  }
}

export const round = (value: number, step: number) => Math.round(Math.round(value / step) * step * 1e9) / 1e9
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function format(value: number): string {
  const short = Math.round(value * 100) / 100
  return String(short === 0 ? 0 : short).replace('-', '\u2212')
}

export const stepsBetween = (min: number, max: number, step: number): number[] => {
  const out: number[] = []
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) out.push(round(v, step))
  return out
}

/** The lines of the grid, and which of them carry a number: as many as can be read without crowding. */
export function ruling(range: Range, scale: number): { step: number; lines: number[]; numbered: number[] } {
  const power = 10 ** Math.floor(Math.log10((range.max - range.min) / 5))
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].map(part => part * power)
  const step = steps.find(size => size * scale >= 22)!
  const named = [1, 2, 5, 10].map(part => part * step).find(size => size * scale >= 38)!
  const lines = stepsBetween(range.min, range.max, step)
  return { step, lines, numbered: lines.filter(line => line !== 0 && Math.abs(line / named - Math.round(line / named)) < 1e-6) }
}
