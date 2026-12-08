import { Art, cleanup, dissolve } from './art'
import { headBasis, smooth, type Deform, type V3 } from './math'
import { addOutline, rimBand, SKINS, tone, toneColor, type Skin } from './shade'
import { tubeAt, type Ball, type TubeHit } from './tail'
import type { SemaRotation } from './turn'

interface Shape {
  radii: Float32Array
  cx: number
  cy: number
  depth: number
  mean: number
}

const SLICES = 32
const RINGS = 16
const VERTEX = 7

function headMesh({ radii, depth }: Shape) {
  const vertices = new Float32Array((RINGS + 1) * SLICES * VERTEX)
  const step = radii.length / SLICES
  for (let ring = 0; ring <= RINGS; ring++) {
    const latitude = Math.PI * ring / RINGS
    const span = Math.sin(latitude), height = Math.cos(latitude)
    for (let slice = 0; slice < SLICES; slice++) {
      const sample = slice * step
      const angle = Math.PI * 2 * slice / SLICES - Math.PI
      const x = Math.cos(angle), y = Math.sin(angle)
      const radius = radii[sample]!
      const next = radii[(sample + 1) % radii.length]!
      const prev = radii[(sample + radii.length - 1) % radii.length]!
      const slope = (next - prev) * radii.length / (4 * Math.PI * radius)
      const i = (ring * SLICES + slice) * VERTEX
      vertices[i] = x * radius * span
      vertices[i + 1] = y * radius * span
      vertices[i + 2] = height * depth
      vertices[i + 3] = (x + y * slope) * span / radius
      vertices[i + 4] = (y - x * slope) * span / radius
      vertices[i + 5] = height / depth
      vertices[i + 6] = height
    }
  }
  return vertices
}

const TRIANGLES = (() => {
  const indices: number[] = []
  for (let ring = 0; ring < RINGS; ring++) {
    for (let slice = 0; slice < SLICES; slice++) {
      const a = (ring * SLICES + slice) * VERTEX
      const b = (ring * SLICES + (slice + 1) % SLICES) * VERTEX
      if (ring > 0) indices.push(a, b + SLICES * VERTEX, b)
      if (ring < RINGS - 1) indices.push(a, a + SLICES * VERTEX, b + SLICES * VERTEX)
    }
  }
  return indices
})()

interface Frame {
  shape: Shape
  rotation: SemaRotation
  front: Art
  unit: number
  deform: Deform
  inverse: Deform
  skin: Skin
  dark: boolean
  outline: boolean
  headAlpha: number
  tailAlpha: number
  balls: Ball[]
}

export class TurnRaster {
  private shape?: Shape
  private mesh = new Float32Array(0)
  private readonly projected = new Float32Array((RINGS + 1) * SLICES * VERTEX)
  private depth = new Float32Array(0)
  private tones = new Int16Array(0)
  private face: (string | null)[] = []
  private readonly normal: V3 = [0, 0, 0]
  private readonly hits = new Uint32Array(35)
  private readonly depths = new Float64Array(35)
  private readonly row: Ball[] = []
  private readonly hit: TubeHit = { n: [0, 0, 0], z: 0, s: 0 }

  draw(frame: Frame) {
    const { shape, rotation, front, unit, deform: M, inverse: inv, skin, dark, outline, headAlpha, tailAlpha, balls } = frame
    const W = front.w
    const H = front.h + (balls.length ? Math.ceil(210 / unit) : 0)
    const ax = W / 2, ay = front.h / 2
    const { f, right, down } = headBasis(rotation.yaw, rotation.pitch, 0)
    const { projected, normal } = this
    if (this.depth.length !== W * H) {
      this.depth = new Float32Array(W * H)
      this.tones = new Int16Array(W * H)
      this.face = new Array<string | null>(W * H)
    }
    const { depth, tones, face } = this
    depth.fill(-Infinity)
    tones.fill(-1)
    face.fill(null)

    const showFace = f[2] > 1e-4
    if (headAlpha > .02 && shape.mean > 1) {
      if (this.shape !== shape) {
        this.shape = shape
        this.mesh = headMesh(shape)
      }
      const mesh = this.mesh
      for (let i = 0; i < mesh.length; i += VERTEX) {
        const x = mesh[i]!, y = mesh[i + 1]!, z = mesh[i + 2]!
        const vx = x * right[0] + y * down[0] + z * f[0]
        const vy = x * right[1] + y * down[1] + z * f[1]
        projected[i] = ax + (M.a * vx + M.c * vy) / unit
        projected[i + 1] = ay + (M.b * vx + M.d * vy) / unit
        projected[i + 2] = x * right[2] + y * down[2] + z * f[2]
        const nx = mesh[i + 3]!, ny = mesh[i + 4]!, nz = mesh[i + 5]!
        const vxN = nx * right[0] + ny * down[0] + nz * f[0]
        const vyN = nx * right[1] + ny * down[1] + nz * f[1]
        projected[i + 3] = inv.a * vxN + inv.b * vyN
        projected[i + 4] = inv.c * vxN + inv.d * vyN
        projected[i + 5] = inv.z * (nx * right[2] + ny * down[2] + nz * f[2])
      }

      for (let i = 0; i < TRIANGLES.length; i += 3) {
        const a = TRIANGLES[i]!, b = TRIANGLES[i + 1]!, c = TRIANGLES[i + 2]!
        const x0 = projected[a]!, y0 = projected[a + 1]!
        const x1 = projected[b]!, y1 = projected[b + 1]!
        const x2 = projected[c]!, y2 = projected[c + 1]!
        const dx1 = x1 - x0, dy1 = y1 - y0, dx2 = x2 - x0, dy2 = y2 - y0
        const area = dx1 * dy2 - dy1 * dx2
        if (area <= 1e-6) continue
        const left = Math.max(0, Math.floor(Math.min(x0, x1, x2)))
        const top = Math.max(0, Math.floor(Math.min(y0, y1, y2)))
        const edge = Math.min(W, Math.ceil(Math.max(x0, x1, x2)))
        const bottom = Math.min(H, Math.ceil(Math.max(y0, y1, y2)))
        for (let y = top; y < bottom; y++) for (let x = left; x < edge; x++) {
          const px = x + .5 - x0, py = y + .5 - y0
          const wb = (px * dy2 - py * dx2) / area
          const wc = (py * dx1 - px * dy1) / area
          const wa = 1 - wb - wc
          if (Math.min(wa, wb, wc) < -1e-6 || !dissolve(x, y, headAlpha)) continue
          const z = projected[a + 2]! * wa + projected[b + 2]! * wb + projected[c + 2]! * wc
          const pixel = y * W + x
          if (z <= depth[pixel]!) continue
          depth[pixel] = z

          const nx = projected[a + 3]! * wa + projected[b + 3]! * wb + projected[c + 3]! * wc
          const ny = projected[a + 4]! * wa + projected[b + 4]! * wb + projected[c + 4]! * wc
          const nz = projected[a + 5]! * wa + projected[b + 5]! * wb + projected[c + 5]! * wc
          const length = Math.sqrt(nx * nx + ny * ny + nz * nz)
          normal[0] = nx / length; normal[1] = ny / length; normal[2] = nz / length
          tones[pixel] = tone(normal, smooth(.72, 1, normal[1]) * .25 * tailAlpha, shape.mean > 40, false)

          if (!showFace) {
            face[pixel] = null
            continue
          }
          const faceSide = mesh[a + 6]! * wa + mesh[b + 6]! * wb + mesh[c + 6]! * wc
          if (faceSide <= 0) {
            face[pixel] = null
            continue
          }
          const u = mesh[a]! * wa + mesh[b]! * wb + mesh[c]! * wc
          const v = mesh[a + 1]! * wa + mesh[b + 1]! * wb + mesh[c + 1]! * wc
          const tx = Math.floor(ax + (M.a * u + M.c * v) / unit)
          const ty = Math.floor(ay + (M.b * u + M.d * v) / unit)
          face[pixel] = tx >= 0 && tx < W && ty >= 0 && ty < front.h ? front.cells[ty * W + tx]! : null
        }
      }
    }

    // The comma uses the same origin and depth as the head, including its pivot.
    for (const ball of balls) {
      const x = ball.x - shape.cx, y = ball.y - shape.cy, z = ball.z
      ball.x = x * right[0] + y * down[0] + z * f[0]
      ball.y = x * right[1] + y * down[1] + z * f[1]
      ball.z = x * right[2] + y * down[2] + z * f[2]
    }
    if (tailAlpha > .02 && balls.length > 0) this.drawTail(frame, W, H, ax, ay)

    cleanup(tones, W, H, 2, ay + 2)
    rimBand(tones, W, H)
    const art = new Art(W, H)
    for (let i = 0; i < tones.length; i++) {
      if (tones[i]! >= 0) art.cells[i] = face[i] ?? toneColor(skin, tones[i]!)
    }
    if (outline) addOutline(art, tones, W, H, skin.ramp, 1, dark && skin === SKINS.ink ? 1 : 0)
    return art
  }

  private drawTail(frame: Frame, W: number, H: number, ax: number, ay: number) {
    const { deform: M, inverse: inv, balls, unit, tailAlpha, headAlpha } = frame
    const { row, hit, normal, depth, tones, face } = this
    const rx = Math.hypot(M.a, M.c), ry = Math.hypot(M.b, M.d)
    const bounds = balls.map(b => {
      const x = ax + (M.a * b.x + M.c * b.y) / unit
      const y = ay + (M.b * b.x + M.d * b.y) / unit
      return { x, y, rx: rx * b.r / unit, ry: ry * b.r / unit }
    })
    const top = Math.max(0, Math.floor(Math.min(...bounds.map(b => b.y - b.ry))))
    const bottom = Math.min(H, Math.ceil(Math.max(...bounds.map(b => b.y + b.ry))))
    for (let y = top; y < bottom; y++) {
      row.length = 0
      let left = W, right = 0
      for (let i = 0; i < bounds.length; i++) {
        const b = bounds[i]!
        if (Math.abs(y + .5 - b.y) > b.ry) continue
        row.push(balls[i]!)
        left = Math.min(left, b.x - b.rx)
        right = Math.max(right, b.x + b.rx)
      }
      const dy = (y + .5 - ay) * unit
      const end = Math.min(W, Math.ceil(right))
      for (let x = Math.max(0, Math.floor(left)); x < end; x++) {
        const dx = (x + .5 - ax) * unit
        const px = inv.a * dx + inv.c * dy, py = inv.b * dx + inv.d * dy
        const pixel = y * W + x
        if (!dissolve(x, y, tailAlpha) || !tubeAt(row, px, py, this.hits, this.depths, hit) || hit.z <= depth[pixel]!) continue
        const [nx, ny, nz] = hit.n
        const nX = inv.a * nx + inv.b * ny
        const nY = inv.c * nx + inv.d * ny
        const nZ = inv.z * nz
        const norm = Math.sqrt(nX * nX + nY * nY + nZ * nZ)
        normal[0] = nX / norm; normal[1] = nY / norm; normal[2] = nZ / norm
        const distance = Math.hypot(px, py, hit.z) || 1
        const facing = -(normal[0] * px + normal[1] * py + normal[2] * hit.z) / distance
        const ao = headAlpha * Math.max(0, Math.min(1, facing * 1.15 + .15)) * Math.min(1, (112 / distance) ** 2)
        depth[pixel] = hit.z
        tones[pixel] = tone(normal, ao, hit.s < .45, false)
        face[pixel] = null
      }
    }
  }
}

