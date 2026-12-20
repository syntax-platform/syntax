// A plot drawn in a terminal, shorter in a short window so the words under it still fit. Each letter holds 2 by 4 dots (braille), so a curve looks like a curve.
import { curvesAt, type PlotInput } from '../kinds/plot.js'
import { bold, dim } from './terminal.js'

const DOTS = [[1, 8], [2, 16], [4, 32], [64, 128]]

export function chart(input: PlotInput, values: Record<string, number>, colours: readonly ((text: string) => string)[], columns = 48, rows = Math.min(13, Math.max(7, (process.stdout.rows || 40) - 24))): string[] {
  const { x, y } = input
  const cells = Array.from({ length: rows }, () => Array<string>(columns).fill(' '))
  const column = (v: number) => Math.round(((v - x.min) / (x.max - x.min)) * (columns - 1))
  const row = (v: number) => Math.round(((y.max - v) / (y.max - y.min)) * (rows - 1))
  const put = (r: number, c: number, text: string) => { if (cells[r]?.[c] !== undefined) cells[r]![c] = text }

  const across = Math.min(rows - 1, Math.max(0, row(0)))
  const up = Math.min(columns - 1, Math.max(0, column(0)))
  for (let c = 0; c < columns; c++) put(across, c, dim('─'))
  for (let r = 0; r < rows; r++) put(r, up, dim('│'))
  put(across, up, dim('┼'))

  Object.values(curvesAt(input, values)).forEach((curve, i) => {
    const dots = Array.from({ length: rows }, () => Array<number>(columns).fill(0))
    const wide = columns * 2
    const tall = rows * 4
    let before: number | null = null
    for (let dx = 0; dx < wide; dx++) {
      const height = curve(x.min + (dx / (wide - 1)) * (x.max - x.min))
      const dy = Math.round(((y.max - height) / (y.max - y.min)) * (tall - 1))
      if (!Number.isFinite(dy)) { before = null; continue }
      // A steep curve jumps many dots at once. The gap is filled, but never across the whole picture.
      const from = before === null || Math.abs(dy - before) > tall ? dy : before
      for (let at = Math.max(0, Math.min(from, dy)); at <= Math.min(tall - 1, Math.max(from, dy)); at++) dots[at >> 2]![dx >> 1]! |= DOTS[at & 3]![dx & 1]!
      before = dy
    }
    dots.forEach((line, r) => line.forEach((bits, c) => bits && put(r, c, colours[i % colours.length]!(String.fromCharCode(0x2800 + bits)))))
  })

  for (const point of input.points) {
    put(row(values[`${point.name}.y`]!), column(values[`${point.name}.x`]!), point.drag === 'none' ? bold('◎') : bold(colours[0]!('●')))
  }
  const ends = (text: string) => text.slice(0, 8)
  const label = `${ends(String(x.min))}${(x.label ?? '').padStart(Math.round((columns + (x.label ?? '').length) / 2) - 4)}`
  return [
    ...(y.label ? [dim(y.label)] : []),
    ...cells.map((line, r) => line.join('') + (r === 0 ? dim(` ${y.max}`) : r === rows - 1 ? dim(` ${y.min}`) : '')),
    dim(label.padEnd(columns - String(x.max).length) + x.max),
  ]
}
