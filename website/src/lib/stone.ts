/** A letter of stone that can be broken. It breaks along the lines it has cracked in, because they are the same lines. */
export interface Chunk {
  canvas: HTMLCanvasElement
  /** Its middle, from the picture's corner, in the picture's pixels. */
  x: number
  y: number
}

interface Spread {
  /** Where its pixels lie on the cracks, nearest first. */
  line: { at: number; far: number }[]
  next: number
  reach: number
  gold: boolean
}

const DARK = [21, 17, 42, 255]
const LIT = [176, 180, 206, 255]
const GOLD = [255, 211, 77, 255]
const GLOW = [255, 246, 200, 255]
const between = (a: number, b: number) => a + Math.random() * (b - a)

export function stone(el: HTMLElement, count: number) {
  const img = el.querySelector('img')!
  const [w, h] = [img.naturalWidth, img.naturalHeight]
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h, className: 'skin' })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  el.append(canvas)
  img.style.visibility = 'hidden'

  const skin = ctx.getImageData(0, 0, w, h)
  const { data } = skin
  const solid = (at: number) => data[at * 4 + 3]! > 0
  const paint = (at: number, colour: readonly number[]) => data.set(colour, at * 4)

  // Every pixel of it belongs to the nearest of some points, by way of a little roughness: those are the pieces.
  const seeds: { x: number; y: number }[] = []
  for (let tries = 0; tries < 900 && seeds.length < count; tries++) {
    const seed = { x: Math.random() * w, y: Math.random() * h }
    if (solid(Math.floor(seed.y) * w + Math.floor(seed.x)) && seeds.every(other => Math.hypot(other.x - seed.x, other.y - seed.y) > Math.min(w, h) / Math.sqrt(count) / 1.4)) seeds.push(seed)
  }
  const [bend, turn] = [between(0.18, 0.3), Math.random() * 9]
  const owner = new Int16Array(w * h).fill(-1)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!solid(y * w + x)) continue
      const [px, py] = [x + Math.sin(y * bend + turn) * 1.8 + Math.sin(y * 1.3) * 0.7, y + Math.sin(x * bend + turn * 2) * 1.8 + Math.sin(x * 1.1) * 0.7]
      let best = 0
      for (let i = 1; i < seeds.length; i++) if (Math.hypot(seeds[i]!.x - px, seeds[i]!.y - py) < Math.hypot(seeds[best]!.x - px, seeds[best]!.y - py)) best = i
      owner[y * w + x] = best
    }
  const cracks = new Set<number>()
  for (let at = 0; at < w * h - w; at++) if (owner[at]! >= 0 && ((at % w < w - 1 && owner[at + 1]! >= 0 && owner[at + 1] !== owner[at]) || (owner[at + w]! >= 0 && owner[at + w] !== owner[at]))) cracks.add(at)

  const gone = new Set<number>()
  let spreads: Spread[] = []

  /** One piece as a picture of its own, with a dark edge where it broke. */
  function lift(i: number): Chunk | null {
    let [x0, y0, x1, y1] = [w, h, -1, -1]
    for (let at = 0; at < w * h; at++) if (owner[at] === i) [x0, y0, x1, y1] = [Math.min(x0, at % w), Math.min(y0, Math.floor(at / w)), Math.max(x1, at % w), Math.max(y1, Math.floor(at / w))]
    const [cw, ch] = [x1 - x0 + 1, y1 - y0 + 1]
    if (cw < 4 || ch < 4) return null
    const piece = Object.assign(document.createElement('canvas'), { width: cw, height: ch })
    const image = new ImageData(cw, ch)
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const at = (y + y0) * w + x + x0
        if (owner[at] !== i) continue
        const edge = [at - 1, at + 1, at - w, at + w].some(next => owner[next] !== i)
        image.data.set(edge ? DARK : data.subarray(at * 4, at * 4 + 4), (y * cw + x) * 4)
      }
    piece.getContext('2d')!.putImageData(image, 0, 0)
    return { canvas: piece, x: x0 + cw / 2, y: y0 + ch / 2 }
  }

  return {
    w,
    h,
    /** Cracks run out from a point. With gold, the light in it comes through them. */
    crack(x: number, y: number, reach: number, gold: boolean) {
      const line = [...cracks].map(at => ({ at, far: Math.hypot((at % w) - x, Math.floor(at / w) - y) })).filter(({ far }) => far < reach).sort((a, b) => a.far - b.far)
      spreads.push({ line, next: 0, reach: 0, gold })
    },
    /** The cracks go on for some pixels. True while any is still running. */
    run(pixels: number): boolean {
      if (!spreads.length) return false
      for (const spread of spreads) {
        spread.reach += pixels
        for (; spread.next < spread.line.length && spread.line[spread.next]!.far <= spread.reach; spread.next++) {
          const { at } = spread.line[spread.next]!
          if (gone.has(owner[at]!)) continue
          paint(at, spread.gold ? (at % 3 ? GOLD : GLOW) : DARK)
          for (const [next, colour] of [[at + w + 1, LIT], [at - 1, DARK]] as const) if (owner[next]! >= 0 && !gone.has(owner[next]!) && !cracks.has(next)) paint(next, spread.gold ? DARK : colour)
        }
      }
      spreads = spreads.filter(({ next, line }) => next < line.length)
      ctx.putImageData(skin, 0, 0)
      return spreads.length > 0
    },
    /** Its loosest pieces come off it: the ones nearest its outside, never its heart. */
    shed(many: number): Chunk[] {
      const order = seeds.map((seed, i) => ({ i, far: Math.hypot(seed.x - w / 2, seed.y - h / 2) })).filter(({ i }) => !gone.has(i)).sort((a, b) => b.far - a.far)
      return order.slice(0, many).flatMap(({ i }) => {
        const piece = lift(i)
        gone.add(i)
        for (let at = 0; at < w * h; at++) {
          if (owner[at] !== i) continue
          data.fill(0, at * 4, at * 4 + 4)
          for (const next of [at - 1, at + 1, at - w, at + w]) if (owner[next]! >= 0 && owner[next] !== i && !gone.has(owner[next]!)) paint(next, DARK)
        }
        ctx.putImageData(skin, 0, 0)
        return piece ? [piece] : []
      })
    },
    /** It comes apart. */
    shatter: (): Chunk[] => seeds.flatMap((_, i) => (gone.has(i) ? [] : lift(i) ?? [])),
    whole() {
      canvas.remove()
      img.style.visibility = ''
    },
  }
}
export type Stone = ReturnType<typeof stone>
