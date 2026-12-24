import type { Art } from './pixelShade'

const canvasImageDataCache = new WeakMap<HTMLCanvasElement, ImageData>()

/** Paint a rendered Art sprite onto a canvas context, reusing ImageData to avoid GC churn. */
export function drawPlanetToCanvas(canvas: HTMLCanvasElement, art: Art): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (canvas.width !== art.w || canvas.height !== art.h) {
    canvas.width = art.w
    canvas.height = art.h
  }
  let image = canvasImageDataCache.get(canvas)
  if (!image || image.width !== art.w || image.height !== art.h) {
    image = ctx.createImageData(art.w, art.h)
    canvasImageDataCache.set(canvas, image)
  }
  art.put(ctx, image)
}
