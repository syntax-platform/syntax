export type V3 = [number, number, number]

export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

type RGBA = [number, number, number, number]
const table = new Map<string, RGBA>()
function rgba(hex: string): RGBA {
  let c = table.get(hex)
  if (!c) {
    const a = hex.length >= 9 ? parseInt(hex.slice(7, 9), 16) : 255
    table.set(
      hex,
      (c = [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16),
        a,
      ]),
    )
  }
  return c
}

/** A small pixel-art sprite. Each cell holds one solid color or nothing. */
export class Art {
  cells: (string | null)[]
  readonly w: number
  readonly h: number
  constructor(w: number, h: number, cells: (string | null)[] = new Array(w * h).fill(null)) {
    this.w = w
    this.h = h
    this.cells = cells
  }
  set(x: number, y: number, color: string) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = color
  }
  stamp(rows: readonly string[], x: number, y: number, colors: Record<string, string>) {
    rows.forEach((row, j) =>
      [...row].forEach((mark, i) => {
        const c = colors[mark]
        if (c) this.set(Math.round(x) + i, Math.round(y) + j, c)
      }),
    )
  }
  put(ctx: CanvasRenderingContext2D, image = ctx.createImageData(this.w, this.h), previous?: Art) {
    const pixels = image.data
    if (!previous) pixels.fill(0)
    let changed = !previous
    const priorCells = previous?.cells
    for (let i = 0; i < this.cells.length; i++) {
      const color = this.cells[i]
      if (priorCells && color === priorCells[i]) continue
      const offset = i * 4
      if (color) {
        const channels = rgba(color)
        pixels[offset] = channels[0]
        pixels[offset + 1] = channels[1]
        pixels[offset + 2] = channels[2]
        pixels[offset + 3] = channels[3]
      } else if (priorCells) {
        pixels.fill(0, offset, offset + 4)
      }
      changed = true
    }
    if (changed) ctx.putImageData(image, 0, 0)
  }
}

/** Tidies a tone map: no nubs on the edge, no orphan pixels inside. -1 is empty. */
export function cleanup(t: Int16Array, w: number, h: number, minNeighbors = 4, tipAfterY = h) {
  const full = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && t[y * w + x]! >= 0
  const drop: number[] = []
  for (let y = 0, index = 0; y < h; y++)
    for (let x = 0; x < w; x++, index++) {
      if (t[index]! < 0) continue
      const needed = y > tipAfterY ? minNeighbors : 4
      if (
        needed <= 4 &&
        x > 0 &&
        x < w - 1 &&
        t[index - 1]! >= 0 &&
        t[index + 1]! >= 0 &&
        t[index - w]! >= 0 &&
        t[index + w]! >= 0
      )
        continue
      const count =
        +full(x - 1, y - 1) +
        +full(x, y - 1) +
        +full(x + 1, y - 1) +
        +full(x - 1, y) +
        +full(x + 1, y) +
        +full(x - 1, y + 1) +
        +full(x, y + 1) +
        +full(x + 1, y + 1)
      if (count < needed) drop.push(index)
    }
  for (const i of drop) t[i] = -1
  const src = t.slice()
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x,
        value = src[i]!
      if (value < 0) continue
      const left = src[i - 1]!,
        right = src[i + 1]!,
        up = src[i - w]!,
        down = src[i + w]!
      if (left === value || right === value || up === value || down === value) continue
      if (+(left >= 0) + +(right >= 0) + +(up >= 0) + +(down >= 0) < 3) continue
      if (left >= 0 && (left === right || left === up || left === down)) t[i] = left
      else if (right >= 0 && (right === up || right === down)) t[i] = right
      else if (up >= 0 && up === down) t[i] = up
      else t[i] = left >= 0 ? left : right
    }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const dissolve = (x: number, y: number, alpha: number) =>
  alpha > (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16

/** Minimal 6-step pixel shading palette for Planets. */
export interface ShadePalette {
  ramp: readonly string[]
  spec: string
  bounce: string
  rim: string
}

const KEY = norm([-0.5, -0.66, 0.68])
const FILL = norm([0.35, 0.75, 0.45])
const RIM = norm([0.86, -0.1, -0.28])
const HALF = norm([-0.46, -0.6, 0.66])
export const SPEC = 100,
  BOUNCE = 101,
  RIMTONE = 102

export function tone(n: V3, ao: number, glossy: boolean, rim = true): number {
  const d = dot(n, KEY)
  const key = Math.pow(clamp((d + 0.28) / 1.28), 1.25)
  const light = (key * 0.88 + (0.5 - 0.5 * n[1]) * 0.12) * (1 - ao * 0.74)
  if (glossy) {
    const shine = dot(n, HALF)
    if (shine > 0.98 && Math.pow(clamp(shine), 70) > 0.52) return SPEC
  }
  const edge = 1 - clamp(n[2])
  if (rim && d < 0.12 && edge > 0.74 && dot(n, RIM) > 0.66) return RIMTONE
  if (d < -0.1 && edge > 0.42 && edge < 0.86 && dot(n, FILL) > 0.8 && ao < 0.3) return BOUNCE
  return light > 0.885
    ? 5
    : light > 0.68
      ? 4
      : light > 0.29
        ? 3
        : light > 0.155
          ? 2
          : light > 0.05
            ? 1
            : 0
}

export const toneColor = (palette: ShadePalette, t: number) =>
  t === SPEC
    ? palette.spec
    : t === BOUNCE
      ? palette.bounce
      : t === RIMTONE
        ? palette.rim
        : palette.ramp[t]!

const RIM_SCREEN = (() => {
  const l = Math.hypot(RIM[0], RIM[1])
  return [RIM[0] / l, RIM[1] / l] as const
})()

export function rimBand(tones: Int16Array, W: number, H: number) {
  const inside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < W && y < H && tones[y * W + x]! >= 0
  const marks: number[] = []
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = tones[y * W + x]!
      if (t < 0 || t > 3) continue
      let ox = 0,
        oy = 0
      if (!inside(x - 1, y)) ox -= 1
      if (!inside(x + 1, y)) ox += 1
      if (!inside(x, y - 1)) oy -= 1
      if (!inside(x, y + 1)) oy += 1
      if (ox === 0 && oy === 0) continue
      const l = Math.hypot(ox, oy)
      if ((ox * RIM_SCREEN[0] + oy * RIM_SCREEN[1]) / l > 0.55) marks.push(y * W + x)
    }
  for (const i of marks) tones[i] = RIMTONE
}

export function addOutline(
  art: Art,
  tones: Int16Array,
  W: number,
  H: number,
  ramp: readonly string[],
  alpha = 1,
  darkFloor = 0,
) {
  if (alpha <= 0.02) return
  const score = (t: number) => (t === SPEC ? 5 : t >= 100 ? 1 : t)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const idx = y * W + x
      if (tones[idx]! >= 0) continue
      const left = x > 0 ? tones[idx - 1]! : -1
      const right = x + 1 < W ? tones[idx + 1]! : -1
      const up = y > 0 ? tones[idx - W]! : -1
      const down = y + 1 < H ? tones[idx + W]! : -1
      if (Math.max(left, right, up, down) < 0 || !dissolve(x, y, alpha)) continue
      const best = Math.max(score(left), score(right), score(up), score(down))
      const rampIdx = best >= 4 ? 2 : best >= 2 ? 1 : darkFloor
      art.set(x, y, ramp[rampIdx]!)
    }
}
