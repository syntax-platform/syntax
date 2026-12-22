import { ART_PX } from '../welcome/signInScenes'

/**
 * Where words or the S stand on the landscape, it clears behind them: to white by day and the deep of night by night, with
 * one thin step of pixels at its edge. Each clearing is drawn once, whole, inside its own canvas.
 */
const CLEARED = { light: [255, 255, 255], dark: [13, 10, 38] } as const

/** The step at the edge, in art pixels: every second one. */
const EDGE = 2

/** `far` is how far a point of the canvas, in CSS pixels, is from what is cleared; under 0 it is inside. */
function draw(canvas: HTMLCanvasElement, width: number, height: number, theme: keyof typeof CLEARED, far: (x: number, y: number) => number) {
  const cols = Math.floor(width / ART_PX)
  const rows = Math.floor(height / ART_PX)
  canvas.width = cols
  canvas.height = rows
  canvas.style.width = `${cols * ART_PX}px`
  canvas.style.height = `${rows * ART_PX}px`
  const ctx = canvas.getContext('2d')
  if (!ctx || !cols || !rows) return
  const image = ctx.createImageData(cols, rows)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = far((x + 0.5) * ART_PX, (y + 0.5) * ART_PX) / ART_PX
      if (d < 0 || (d < EDGE && (x + y) % 2 === 0)) image.data.set([...CLEARED[theme], 255], (y * cols + x) * 4)
    }
  }
  ctx.putImageData(image, 0, 0)
}

/** Behind a row of words: the canvas's own box, its corners rounded, the step inside its edge. */
export function clearBox(canvas: HTMLCanvasElement, width: number, height: number, theme: keyof typeof CLEARED): void {
  const w = Math.floor(width / ART_PX) * ART_PX
  const h = Math.floor(height / ART_PX) * ART_PX
  const edge = EDGE * ART_PX
  const round = 14
  draw(canvas, width, height, theme, (x, y) => {
    const dx = Math.max(edge + round - x, x - (w - edge - round), 0)
    const dy = Math.max(edge + round - y, y - (h - edge - round), 0)
    return Math.hypot(dx, dy) - round
  })
}

/** Behind the S and in its shape, `reach` of the S's own units wide (its box is 38). The canvas is `around` of them larger on each side. */
export function clearS(canvas: HTMLCanvasElement, size: number, reach: number, around: number, theme: keyof typeof CLEARED): void {
  const unit = size / 38
  const all = size + 2 * around * unit
  draw(canvas, all, all, theme, (x, y) => {
    const sx = x / unit - around + 13
    const sy = y / unit - around + 13
    return (Math.min(hook(sx, sy), hook(64 - sx, 64 - sy)) - reach) * unit
  })
}

const HALF_STROKE = 4.25

const bar = (x: number, y: number, x0: number, x1: number, at: number) => Math.hypot(Math.max(x0 - x, x - x1, 0), y - at)

/** How far a point is from the upper half of the S, in the S's own units (SYNTAX_S); the lower half is it turned round. */
function hook(x: number, y: number): number {
  const turn = x < 25.25 ? Math.abs(Math.hypot(x - 25.25, y - 24.75) - 7.25) : Infinity
  return Math.min(bar(x, y, 25.25, 46, 17.5), bar(x, y, 25.25, 32.15, 32), turn) - HALF_STROKE
}
