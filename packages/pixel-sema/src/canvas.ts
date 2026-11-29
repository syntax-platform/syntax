import type { PixelFrame } from './grid.ts'

/**
 * Picks a whole number of device pixels per logical pixel so every Sema pixel
 * is the same size and sits on the device pixel grid. Never below 1.
 */
export function pickScale(cssSize: number, devicePixelRatio: number, gridSize: number): number {
  const dpr = devicePixelRatio > 0 ? devicePixelRatio : 1
  return Math.max(1, Math.round((cssSize * dpr) / gridSize))
}

/**
 * Draws a frame with crisp square pixels: one filled rectangle per run of
 * equal colors. The canvas must be `frame.width * scale` device pixels wide.
 */
export function drawFrame(ctx: CanvasRenderingContext2D, frame: PixelFrame, palette: readonly string[], scale: number): void {
  ctx.clearRect(0, 0, frame.width * scale, frame.height * scale)
  for (let y = 0; y < frame.height; y++) {
    let x = 0
    while (x < frame.width) {
      const slot = frame.pixels[y * frame.width + x]!
      let run = 1
      while (x + run < frame.width && frame.pixels[y * frame.width + x + run] === slot) run++
      if (slot !== 0) {
        ctx.fillStyle = palette[slot] ?? '#ff00ff'
        ctx.fillRect(x * scale, y * scale, run * scale, scale)
      }
      x += run
    }
  }
}
