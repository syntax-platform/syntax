/** A letter of stone that can be broken: the same picture, in pixels that can be taken away. */
export interface Chunk {
  canvas: HTMLCanvasElement
  /** Its middle, from the picture's corner, in the picture's pixels. */
  x: number
  y: number
}

interface Walker {
  x: number
  y: number
  angle: number
  left: number
  gold: boolean
}

const DARK = '#15112a'
const LIT = '#c3c7dc'
const between = (a: number, b: number) => a + Math.random() * (b - a)

export function stone(el: HTMLElement) {
  const img = el.querySelector('img')!
  const [w, h] = [img.naturalWidth, img.naturalHeight]
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h, className: 'skin' })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  el.append(canvas)
  img.style.visibility = 'hidden'
  let walkers: Walker[] = []

  const solid = (data: Uint8ClampedArray, x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3]! > 0

  return {
    w,
    h,
    /** Cracks that run out from a point. With gold, light comes through them. */
    crack(x: number, y: number, count: number, length: number, gold: boolean) {
      const turn = Math.random() * Math.PI * 2
      for (let i = 0; i < count; i++) walkers.push({ x, y, angle: turn + (i / count) * Math.PI * 2 + between(-0.4, 0.4), left: length * between(0.7, 1.2), gold })
    },
    /** The cracks go on for some pixels. True while any is still running. */
    run(pixels: number): boolean {
      for (let i = 0; i < pixels && walkers.length; i++) {
        for (const walker of [...walkers]) {
          walker.angle += between(-0.55, 0.55)
          walker.x += Math.cos(walker.angle)
          walker.y += Math.sin(walker.angle)
          walker.left--
          const [x, y] = [Math.round(walker.x), Math.round(walker.y)]
          // Only on the stone itself, never over the air around it.
          ctx.globalCompositeOperation = 'source-atop'
          ctx.fillStyle = LIT
          ctx.fillRect(x + 1, y + 1, 1, 1)
          ctx.fillStyle = DARK
          ctx.fillRect(x, y, 2, 1)
          if (walker.gold) {
            ctx.fillStyle = Math.random() < 0.5 ? '#ffd34d' : '#fff2b0'
            ctx.fillRect(x, y, 1, 1)
          }
          ctx.globalCompositeOperation = 'source-over'
          if (walker.left > 6 && Math.random() < 0.035) walkers.push({ ...walker, angle: walker.angle + (Math.random() < 0.5 ? 1 : -1), left: walker.left * 0.6 })
        }
        walkers = walkers.filter(walker => walker.left > 0 && walker.x > -2 && walker.y > -2 && walker.x < w + 2 && walker.y < h + 2)
      }
      return walkers.length > 0
    },
    /** Bites out of its edge. Says where they were. */
    chip(count: number, size: number): { x: number; y: number }[] {
      const { data } = ctx.getImageData(0, 0, w, h)
      const bites: { x: number; y: number }[] = []
      for (let tries = 0; tries < 400 && bites.length < count; tries++) {
        const [x, y] = [Math.floor(Math.random() * w), Math.floor(Math.random() * h)]
        if (!solid(data, x, y) || (solid(data, x - 1, y) && solid(data, x + 1, y) && solid(data, x, y - 1) && solid(data, x, y + 1))) continue
        bites.push({ x, y })
        const r = between(size * 0.6, size)
        for (let dy = -Math.ceil(r) - 1; dy <= r + 1; dy++)
          for (let dx = -Math.ceil(r) - 1; dx <= r + 1; dx++) {
            const far = Math.hypot(dx, dy) + between(-0.5, 0.5)
            if (far <= r) ctx.clearRect(x + dx, y + dy, 1, 1)
            else if (far <= r + 1.2 && solid(data, x + dx, y + dy)) {
              ctx.globalCompositeOperation = 'source-atop'
              ctx.fillStyle = DARK
              ctx.fillRect(x + dx, y + dy, 1, 1)
              ctx.globalCompositeOperation = 'source-over'
            }
          }
      }
      return bites
    },
    /** It comes apart: every pixel goes with the nearest of some points. */
    shatter(count: number): Chunk[] {
      const { data } = ctx.getImageData(0, 0, w, h)
      const seeds: { x: number; y: number }[] = []
      for (let tries = 0; tries < 900 && seeds.length < count; tries++) {
        const seed = { x: Math.random() * w, y: Math.random() * h }
        if (solid(data, Math.floor(seed.x), Math.floor(seed.y)) && seeds.every(other => Math.hypot(other.x - seed.x, other.y - seed.y) > Math.min(w, h) / Math.sqrt(count) / 1.5)) seeds.push(seed)
      }
      const nearest = (x: number, y: number) => {
        let best = 0
        for (let i = 1; i < seeds.length; i++) if (Math.hypot(seeds[i]!.x - x, seeds[i]!.y - y) < Math.hypot(seeds[best]!.x - x, seeds[best]!.y - y)) best = i
        return best
      }
      const owner = new Int16Array(w * h).fill(-1)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(data, x, y)) owner[y * w + x] = nearest(x, y)
      return seeds.flatMap((_, i) => {
        let [x0, y0, x1, y1] = [w, h, -1, -1]
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++)
            if (owner[y * w + x] === i) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
        const [cw, ch] = [x1 - x0 + 1, y1 - y0 + 1]
        if (cw < 4 || ch < 4) return []
        const piece = Object.assign(document.createElement('canvas'), { width: cw, height: ch })
        const image = new ImageData(cw, ch)
        for (let y = 0; y < ch; y++)
          for (let x = 0; x < cw; x++) {
            const at = (y + y0) * w + x + x0
            if (owner[at] !== i) continue
            const edge = [at - 1, at + 1, at - w, at + w].some(next => owner[next] !== i)
            image.data.set(edge ? [21, 17, 42, 255] : data.subarray(at * 4, at * 4 + 4), (y * cw + x) * 4)
          }
        piece.getContext('2d')!.putImageData(image, 0, 0)
        return [{ canvas: piece, x: x0 + cw / 2, y: y0 + ch / 2 }]
      })
    },
    whole() {
      canvas.remove()
      img.style.visibility = ''
    },
  }
}
export type Stone = ReturnType<typeof stone>
