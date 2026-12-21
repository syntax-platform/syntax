import { describe, expect, it } from 'vitest'
import {
  BotEngine,
  DEMI_VIEWBOX,
  RAYON_BOULE,
  SEMA_SHAPES,
  resolveExpression,
  resolveShapeRadii,
  resolveTailProfile,
  type SemaExpressionName,
  type SemaShapeName,
} from '../sema/bloub'
import { chooseArtPixelSize, type PixelSemaVariant } from '../sema/pixel/PixelSema'
import { LitRenderer, type Extras, type RigFrame, type View } from '../sema/pixel/renderer'
import { SKINS } from '../sema/pixel/shade'
import { clamp } from '../sema/pixel/math'
import { makeSemaCanvasSink } from './sema-renderer-frames'

const ALL_HEAD_SHAPES: readonly SemaShapeName[] = [
  ...SEMA_SHAPES.map(s => s.id),
  'circle',
]

const STRETCH_VECTORS = [
  { name: 'right-max', dx: 50, dy: 0, expr: 'angry' as SemaExpressionName },
  { name: 'left-max', dx: -50, dy: 0, expr: 'angry' as SemaExpressionName },
  { name: 'up-max', dx: 0, dy: -50, expr: 'angry' as SemaExpressionName },
  { name: 'down-max', dx: 0, dy: 50, expr: 'angry' as SemaExpressionName },
  { name: 'up-right', dx: 36, dy: -36, expr: 'scared' as SemaExpressionName },
  { name: 'down-left', dx: -36, dy: 36, expr: 'sad' as SemaExpressionName },
  { name: 'down-right', dx: 36, dy: 36, expr: 'scared' as SemaExpressionName },
  { name: 'up-left', dx: -36, dy: -36, expr: 'surprised' as SemaExpressionName },
] as const

const TEST_SIZES = [24, 32, 48, 64, 96, 128, 168] as const
const TEST_VARIANTS: readonly PixelSemaVariant[] = ['full', 'face']

function toHex(r: number, g: number, b: number): string {
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

interface ArtGrid {
  w: number
  h: number
  cells: (string | null)[]
}

function renderStretchedArt(
  shape: SemaShapeName,
  size: number,
  variant: PixelSemaVariant,
  dx: number,
  dy: number,
  expr: SemaExpressionName,
  skinName: 'ink' | 'blueberry' = 'ink',
): ArtGrid {
  const isFace = variant === 'face'
  const stageHeight = isFace ? size : Math.round(size * 1.28)
  const scale = isFace ? (Math.max(16, size - 4) * 0.43) / RAYON_BOULE : stageHeight / 456
  const px = chooseArtPixelSize(2 * RAYON_BOULE * scale)
  const dpr = 2
  const view: View = {
    ox: isFace ? size / 2 : DEMI_VIEWBOX * scale,
    oy: isFace ? size / 2 : 130 * scale,
    scale,
    px,
    dpr,
    left: 0,
    top: 0,
  }

  const sinks = [makeSemaCanvasSink(false), makeSemaCanvasSink(false), makeSemaCanvasSink(true)] as const
  const renderer = new LitRenderer(sinks[0].canvas, sinks[1].canvas, sinks[2].canvas)
  const engine = new BotEngine(RAYON_BOULE)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression(expr), 0)
  engine.setShape(resolveShapeRadii(shape), 0)
  engine.setTail(resolveTailProfile('original'), 0)

  const pullDx = isFace ? dx * 0.28 : dx
  const pullDy = isFace ? dy * 0.28 : dy
  const pullMag = Math.hypot(pullDx, pullDy)
  const angle = Math.atan2(pullDy, pullDx)
  const stretchAmt = isFace ? Math.min(0.12, pullMag * 0.01) : Math.min(0.24, pullMag * 0.0044)
  const stretch = 1 + stretchAmt

  const lookYaw = clamp((pullDx / 44) * 14, -15, 15)
  const lookPitch = clamp((-pullDy / 44) * 11, -12, 12)
  engine.setLook({ yaw: lookYaw, pitch: lookPitch, mix: 0.95, spin: 0, wander: 0, levelRoll: isFace ? 1 : 0 }, 0)

  const extras: Extras = {
    skin: skinName,
    face: null,
    lid: 0,
    flick: 0,
    grab: { x: 0, y: 0 },
    dark: false,
    faceOnly: isFace,
  }

  // Step through enough frames so FaceRig springs settle into the stretched expression.
  for (let step = 0; step < 18; step++) {
    const clock = 0.5 + step / 30
    const f = engine.sample(clock)
    const rig: RigFrame = {
      f,
      clock,
      dt: 1 / 30,
      headX: pullDx,
      headY: pullDy,
      angle,
      stretch,
      pokeX: 1,
      pokeY: 1,
      expr,
      dragging: true,
      reacting: false,
      speak: 0,
      tail: { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: isFace ? 0 : 1 },
    }
    renderer.draw(rig, extras, view)
  }

  const headCanvas = sinks[2].canvas
  const pixels = sinks[2].pixels!
  const cellDevicePx = Math.max(1, Math.round(px * dpr))
  const w = headCanvas.width / cellDevicePx
  const h = headCanvas.height / cellDevicePx
  const cells: (string | null)[] = new Array(w * h).fill(null)

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * cellDevicePx * headCanvas.width + x * cellDevicePx) * 4
      if (pixels[o + 3]! > 0) {
        cells[y * w + x] = toHex(pixels[o]!, pixels[o + 1]!, pixels[o + 2]!)
      }
    }
  }
  return { w, h, cells }
}

interface Component {
  cells: [number, number][]
  minX: number
  maxX: number
  minY: number
  maxY: number
  w: number
  h: number
  signature: string
}

function analyzeFace(grid: ArtGrid, skinName: 'ink' | 'blueberry' = 'ink') {
  const skin = SKINS[skinName]!
  const { w, h, cells } = grid
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? cells[y * w + x]! : null)
  const isOpaque = (x: number, y: number) => at(x, y) !== null
  const isOutline = (x: number, y: number) =>
    isOpaque(x, y) && (!isOpaque(x - 1, y) || !isOpaque(x + 1, y) || !isOpaque(x, y - 1) || !isOpaque(x, y + 1))

  // On the ink skin, every face color (including glint '#ffffff') is disjoint from body/spec ('#e9f2ff') and outline colors.
  const faceColors = new Set([skin.eye, skin.iris, skin.glint, skin.mouth, skin.inside, skin.tongue])
  const isFaceCell = (x: number, y: number) => {
    const c = at(x, y)
    return c !== null && faceColors.has(c)
  }

  let hasWhiteMouthTeeth = false
  let minBodyMargin = Infinity
  const faceMask = new Uint8Array(w * h)
  let faceSumX = 0
  let faceSumY = 0
  let faceCount = 0

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = at(x, y)
      if (c === '#fffaf0') hasWhiteMouthTeeth = true
      if (!isFaceCell(x, y)) continue
      faceMask[y * w + x] = 1
      faceSumX += x
      faceSumY += y
      faceCount++

      // Check Chebyshev distance to nearest outline or transparent pixel.
      let margin = 0
      for (let r = 1; r <= 4; r++) {
        let allInteriorBody = true
        for (let dy = -r; dy <= r && allInteriorBody; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (!isOpaque(x + dx, y + dy) || isOutline(x + dx, y + dy)) {
              allInteriorBody = false
              break
            }
          }
        }
        if (allInteriorBody) margin = r
        else break
      }
      if (margin < minBodyMargin) minBodyMargin = margin
    }
  }

  // Extract 4-connected components of face cells.
  const visited = new Uint8Array(w * h)
  const components: Component[] = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x
      if (!faceMask[idx] || visited[idx]) continue
      const queue: [number, number][] = [[x, y]]
      visited[idx] = 1
      const pts: [number, number][] = []
      while (queue.length > 0) {
        const [cx, cy] = queue.pop()!
        pts.push([cx, cy])
        for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]] as const) {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          const nIdx = ny * w + nx
          if (faceMask[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1
            queue.push([nx, ny])
          }
        }
      }
      const xs = pts.map(p => p[0])
      const ys = pts.map(p => p[1])
      const minX = Math.min(...xs)
      const maxX = Math.max(...xs)
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)
      const sig = pts
        .map(([px, py]) => `${px - minX},${py - minY}:${at(px, py)}`)
        .sort()
        .join('|')
      components.push({
        cells: pts,
        minX,
        maxX,
        minY,
        maxY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        signature: sig,
      })
    }
  }

  components.sort((a, b) => a.minY - b.minY || a.minX - b.minX)
  return {
    hasWhiteMouthTeeth,
    minBodyMargin,
    faceCount,
    faceCx: faceCount > 0 ? faceSumX / faceCount : 0,
    faceCy: faceCount > 0 ? faceSumY / faceCount : 0,
    components,
  }
}

describe('Sema stretched face invariants', () => {
  it('keeps at least 2 art pixels of body color to the outline, matching eyes, and no white mouth line across every head shape, direction, and size from 24px up', () => {
    for (const shape of ALL_HEAD_SHAPES) {
      for (const variant of TEST_VARIANTS) {
        for (const size of TEST_SIZES) {
          for (const vec of STRETCH_VECTORS) {
            const grid = renderStretchedArt(shape, size, variant, vec.dx, vec.dy, vec.expr)
            const info = analyzeFace(grid)
            const label = `${shape} ${size}px ${variant} ${vec.name}`

            expect(info.faceCount, `${label}: face should be drawn`).toBeGreaterThan(0)
            expect(info.hasWhiteMouthTeeth, `${label}: no white mouth line`).toBe(false)
            expect(info.minBodyMargin, `${label}: at least 2 body art pixels between face and outline`).toBeGreaterThanOrEqual(2)

            // Top two components are the two eyes; they must match in shape, size, and shading.
            expect(info.components.length, `${label}: both eyes must be distinct components`).toBeGreaterThanOrEqual(2)
            const [leftEye, rightEye] = [info.components[0]!, info.components[1]!]
            expect(leftEye.minY, `${label}: eyes share top row`).toBe(rightEye.minY)
            expect(leftEye.w, `${label}: eyes match width`).toBe(rightEye.w)
            expect(leftEye.h, `${label}: eyes match height`).toBe(rightEye.h)
            expect(leftEye.cells.length, `${label}: eyes match pixel count`).toBe(rightEye.cells.length)
            expect(leftEye.signature, `${label}: eyes match pixel mask and shading`).toBe(rightEye.signature)
          }
        }
      }
    }
  })

  it('still leans the face gently toward the stretch direction', () => {
    for (const shape of ['classic', 'jenson'] as const) {
      const right = analyzeFace(renderStretchedArt(shape, 168, 'full', 50, 0, 'angry'))
      const left = analyzeFace(renderStretchedArt(shape, 168, 'full', -50, 0, 'angry'))
      const down = analyzeFace(renderStretchedArt(shape, 168, 'full', 0, 50, 'angry'))
      const up = analyzeFace(renderStretchedArt(shape, 168, 'full', 0, -50, 'angry'))

      expect(right.faceCx, `${shape}: right stretch leans right of left stretch`).toBeGreaterThan(left.faceCx)
      expect(down.faceCy, `${shape}: down stretch leans below up stretch`).toBeGreaterThan(up.faceCy)
    }
  })
})
