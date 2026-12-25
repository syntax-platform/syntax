import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  getCategoriesVersion,
  hashCategoryKey,
  resolveCategory,
  subscribeCategories,
  type PlanetColorRoles,
} from '../ui/planet'
import { buildPlanetPalette, type PlanetShadePalette } from '../ui/planet/palette'
import { drawPlanetToCanvas } from '../ui/planet/renderPlanet'
import {
  prefersReducedMotion,
  subscribePlanetClock,
  subscribeReducedMotion,
} from '../ui/planet/scheduler'
import { useInView } from '../ui/useInView'
import type { CourseCoverHue } from '../library/libraryModel'
import {
  CAMERA_DISTANCE,
  projectRingPoint,
  ringBasis,
  type RingBasis,
  RING_PERIODS_SEC,
  RING_RATIO,
  sceneReach,
  TAU,
} from './orbitGeometry'
import {
  depthHaze,
  hazeArt,
  orbitPlanetGrid,
  planetLight,
  renderOrbitPlanet,
  TEX_W,
} from './orbitPlanetArt'

export interface StudiedCategoryPlanet {
  /** Canonical normalized category id (e.g. 'math', 'computing'). */
  categoryId: string
  /** Display name (e.g. 'Math', 'Computing'). */
  name: string
  /** Total lessons finished in this category. */
  lessons: number
}

interface PlacedPlanet extends StudiedCategoryPlanet {
  ringIndex: 0 | 1 | 2
  angleRad: number
  size: number
  isLargest: boolean
  /** Wears a tilted ring: the largest planet and any close to its size. */
  ringed: boolean
  staggerIndex: number
  colors: PlanetColorRoles
  hue: CourseCoverHue
  initials: string
  seed: number
  /** Where its surface starts turned (0..1) and how fast it turns (radians a second). */
  spinShift: number
  spinRate: number
}

/**
 * Starting angles (degrees) chosen so planets spread around both front (0..180)
 * and back (-180..0) halves of the 3D tilted ellipses, with inner planets crossing
 * behind and in front of the avatar.
 */
const RING_SLOTS_DEG: readonly (readonly number[])[] = [
  [-16, 152, -138],
  [28, -162, -62],
  [124, -34, 58],
]

/**
 * Planet diameter range in px (phone, desk). The owner, 2026-12-09: "the
 * largest size differences between them; larger ones are more interesting".
 * The largest planet is several times the smallest, and sizes follow
 * profilePlanetSize (steeper than the square root the Library uses).
 */
export const PLANET_PX = {
  phone: { min: 14, max: 40 },
  desk: { min: 15, max: 60 },
} as const

/** Planets at least this share of the largest one also wear a ring. */
export const PLANET_RING_SHARE = 0.7

/**
 * Diameter for a planet with `lessons` when the most studied category has
 * `maxLessons`. The share is raised to the power 1.6, so a category with half
 * the lessons is about a third of the way up the range: big differences in
 * study read as big differences in size.
 */
export function profilePlanetSize(lessons: number, maxLessons: number, minPx: number, maxPx: number): number {
  if (!Number.isFinite(lessons) || !Number.isFinite(maxLessons) || lessons <= 0 || maxLessons <= 0) {
    return minPx
  }
  const share = Math.min(1, lessons / maxLessons)
  return Math.round(minPx + (maxPx - minPx) * Math.pow(share, 1.6))
}

function placePlanets(
  categories: readonly StudiedCategoryPlanet[],
  isPhone: boolean,
): PlacedPlanet[] {
  if (categories.length === 0) return []
  const sorted = [...categories].sort((a, b) => b.lessons - a.lessons || a.name.localeCompare(b.name))
  const maxLessons = sorted[0]!.lessons
  const { min: minPx, max: maxPx } = isPhone ? PLANET_PX.phone : PLANET_PX.desk

  return sorted.map((cat, idx) => {
    const ringIndex = (idx % 3) as 0 | 1 | 2
    const slotIndex = Math.floor(idx / 3)
    const slots = RING_SLOTS_DEG[ringIndex]!
    const ringCount = Math.ceil((sorted.length - ringIndex) / 3)
    const angleDeg =
      sorted.length <= 9
        ? slots[slotIndex]!
        : (slotIndex / Math.max(1, ringCount)) * 360 + ringIndex * 38
    const size = profilePlanetSize(cat.lessons, maxLessons, minPx, maxPx)
    const resolved = resolveCategory(cat.categoryId)
    const seed = hashCategoryKey(resolved.id)
    return {
      ...cat,
      name: resolved.name || cat.name,
      colors: resolved.colors,
      hue: resolved.hue,
      initials: resolved.initials,
      seed,
      spinShift: (seed % 360) / 360,
      // Larger planets turn a little slower, like real ones look to.
      spinRate: 0.95 - 0.35 * ((size - minPx) / Math.max(1, maxPx - minPx)),
      ringIndex,
      angleRad: (angleDeg * Math.PI) / 180,
      size,
      isLargest: idx === 0 && sorted.length > 1,
      ringed: sorted.length > 1 && (idx === 0 || size >= minPx + (maxPx - minPx) * PLANET_RING_SHARE),
      staggerIndex: idx,
    }
  })
}

function parseCssRgba(raw: string, fallback: [number, number, number, number]): [number, number, number, number] {
  const s = raw.trim()
  const rgbaMatch = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i)
  if (rgbaMatch) {
    return [
      Number(rgbaMatch[1]),
      Number(rgbaMatch[2]),
      Number(rgbaMatch[3]),
      rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1,
    ]
  }
  const hexMatch = s.match(/^#([0-9a-f]{6})$/i)
  if (hexMatch) {
    const h = hexMatch[1]!
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      1,
    ]
  }
  return fallback
}

interface RingInk {
  rgb: [number, number, number]
  bg: [number, number, number]
  dark: boolean
}

function cssColor(host: Element | null, name: string, fallback: [number, number, number, number]): [number, number, number, number] {
  if (typeof window === 'undefined') return fallback
  const raw =
    (host ? window.getComputedStyle(host).getPropertyValue(name) : '') ||
    window.getComputedStyle(document.documentElement).getPropertyValue(name)
  return parseCssRgba(raw, fallback)
}

function resolveRingColor(host: Element | null): RingInk {
  const dark =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark'
  const line = cssColor(host, '--sx-tab-line', dark ? [255, 255, 255, 0.12] : [0, 0, 0, 0.1])
  const bg = cssColor(host, '--sx-bg', dark ? [17, 18, 21, 1] : [255, 255, 255, 1])
  return {
    rgb: [line[0], line[1], line[2]],
    bg: [bg[0], bg[1], bg[2]],
    dark,
  }
}

/**
 * Ring alpha at the far side and the near side of the scene. Line weight and
 * alpha both follow depth, so the near half of a ring reads thick and strong
 * and the far half thin and faint (owner, 2026-12-09: "the ring line should
 * show depth better"), while two points at the same depth always get the
 * same weight.
 */
export const RING_ALPHA = {
  light: { far: 0.07, near: 0.48 },
  dark: { far: 0.09, near: 0.56 },
} as const

/** Brush radius in art pixels at the far side and the near side (1 to about 2.6 art pixels wide). */
export const RING_BRUSH = { far: 0.45, near: 1.3 } as const

/** Small gaps in each ring, so its spin shows even where no planet rides it. */
export const RING_GAPS = 3
/** Half a gap's length, art pixels along the ring. */
const GAP_HALF_ART = 2.2

/** Alpha steps: the line stays pixel art (a few flat levels), not a smooth gradient. */
const ALPHA_STEP = 1 / 20

interface RingBuffer {
  image: ImageData
  pixels: Uint32Array
}

const ringBuffers = new WeakMap<HTMLCanvasElement, RingBuffer>()

/**
 * The words of an ImageData, even when the browser hands the pixels back as a
 * view into a larger block. `new Uint32Array(data.buffer)` throws then, which
 * is what resizing the window did to the rings.
 */
export function imagePixels(data: Uint8ClampedArray): Uint32Array {
  return new Uint32Array(data.buffer, data.byteOffset, data.length >>> 2)
}

/** A cleared pixel buffer for the canvas, reused across frames. */
function ringBuffer(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number): RingBuffer {
  if (w < 1 || h < 1) {
    w = 1
    h = 1
  }
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  let buf = ringBuffers.get(canvas)
  if (!buf || buf.image.width !== w || buf.image.height !== h) {
    const image = ctx.createImageData(w, h)
    buf = { image, pixels: imagePixels(image.data) }
    ringBuffers.set(canvas, buf)
  } else {
    buf.pixels.fill(0)
  }
  return buf
}

/** Packs straight-alpha RGBA into one little-endian ImageData word. */
function packRgba(r: number, g: number, b: number, a: number): number {
  return ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0
}

/** Per-cell scratch for one frame, reused while the grid size holds. */
export interface RingCells {
  /** Grid width in cells (the grid is `size` wide and `height` tall). */
  size: number
  height: number
  /** Strongest alpha any sample gave this cell (0 = empty). */
  alpha: Float32Array
  /** 1 when that sample was in front of the avatar plane. */
  front: Uint8Array
  /** Depth (toward the viewer, art pixels) of the nearest sample in the cell. */
  z: Float32Array
  /** Ring index of the strongest sample. */
  ring: Uint8Array
  touched: Int32Array
  count: number
}

let ringCells: RingCells | null = null

export function createRingCells(size: number, height = size): RingCells {
  const n = size * height
  return {
    size,
    height,
    alpha: new Float32Array(n),
    front: new Uint8Array(n),
    z: new Float32Array(n),
    ring: new Uint8Array(n),
    touched: new Int32Array(n),
    count: 0,
  }
}

function cellsFor(w: number, h: number): RingCells {
  if (!ringCells || ringCells.size !== w || ringCells.height !== h) ringCells = createRingCells(w, h)
  return ringCells
}

/** A planet as the ring raster sees it: a sphere that hides ring cells behind it. */
export interface RingOccluder {
  /** Centre in grid cells. */
  gx: number
  gy: number
  /** Drawn sphere radius in grid cells. */
  gr: number
  /** Depth of the sphere's centre, art pixels toward the viewer. */
  z: number
  /** Grid cells per art pixel of depth at the planet (its perspective scale). */
  scale: number
}

const circles = new Map<number, Float64Array>()

/** Cosine and sine of `steps` even turns round a circle, in pairs. The rings ask for the same few every frame. */
function circle(steps: number): Float64Array {
  let table = circles.get(steps)
  if (!table) {
    table = new Float64Array(steps * 2)
    for (let i = 0; i < steps; i += 1) {
      table[i * 2] = Math.cos((i / steps) * TAU)
      table[i * 2 + 1] = Math.sin((i / steps) * TAU)
    }
    if (circles.size > 12) circles.clear()
    circles.set(steps, table)
  }
  return table
}

/**
 * Rasterises the three rings into one cell grid, then the caller splits it
 * into the back canvas (behind the avatar) and the front canvas. Each ring is
 * one continuous line through a perspective camera: every sample stamps a
 * small round brush whose radius and alpha follow the sample's depth, and a
 * cell keeps only the strongest stamp, so overlapping samples (and rings
 * crossing) never stack into darker blotches. Small gaps ride each ring at
 * its spin (`spins`), and a planet nearer than the ring hides the ring behind
 * it (`occluders`). Exported for tests.
 */
export function rasterRings(
  cells: RingCells,
  gridSize: number,
  outerArt: number,
  bases: readonly { u: readonly number[]; v: readonly number[] }[],
  alphaFar: number,
  alphaNear: number,
  spins: readonly [number, number, number] | null = null,
  occluders: readonly RingOccluder[] = [],
  gridHeight: number = gridSize,
  centerRow: number = gridHeight / 2,
  brushScale = 1,
): void {
  const { alpha, front, touched, z: cellZ, ring: cellRing } = cells
  for (let i = 0; i < cells.count; i += 1) {
    const k = touched[i]!
    alpha[k] = 0
    front[k] = 0
    cellZ[k] = 0
    cellRing[k] = 0
  }
  cells.count = 0
  const cx = gridSize / 2
  const cy = centerRow
  const cam = CAMERA_DISTANCE * outerArt

  for (let ringIdx = 0; ringIdx < 3; ringIdx += 1) {
    const r = outerArt * RING_RATIO[ringIdx]!
    const basis = bases[ringIdx]!
    const ux = basis.u[0]!, uy = basis.u[1]!, uz = basis.u[2]!
    const vx = basis.v[0]!, vy = basis.v[1]!, vz = basis.v[2]!
    const spin = spins ? spins[ringIdx]! : null
    // About three samples per art pixel of the (perspective-enlarged) path.
    const steps = Math.max(120, Math.ceil(r * TAU * 1.2 * 3))
    const turn = circle(steps)
    for (let i = 0; i < steps; i += 1) {
      const ct = turn[i * 2]!
      const st = turn[i * 2 + 1]!
      const z = r * (ct * uz + st * vz)
      const s = cam / (cam - z)
      const px = cx + r * (ct * ux + st * vx) * s
      const py = cy + r * (ct * uy + st * vy) * s
      const depth = Math.max(0, Math.min(1, (z / outerArt + 1) / 2))
      if (spin !== null) {
        // How far round from the nearest gap: the gaps stand evenly, so whole gaps drop out.
        const gaps = (i / steps - spin / TAU) * RING_GAPS
        const off = (Math.abs(gaps - Math.round(gaps)) * TAU) / RING_GAPS
        if (off * r * s < GAP_HALF_ART) continue
      }
      const a = Math.round((alphaFar + (alphaNear - alphaFar) * depth) / ALPHA_STEP) * ALPHA_STEP
      const brush = (RING_BRUSH.far + (RING_BRUSH.near - RING_BRUSH.far) * depth) * brushScale
      const isFront = z >= 0 ? 1 : 0
      const b2 = brush * brush
      const x0 = Math.floor(px - brush)
      const x1 = Math.floor(px + brush)
      const y0 = Math.floor(py - brush)
      const y1 = Math.floor(py + brush)
      const nx = Math.floor(px)
      const ny = Math.floor(py)
      for (let y = y0; y <= y1; y += 1) {
        if (y < 0 || y >= gridHeight) continue
        const dy = y + 0.5 - py
        for (let x = x0; x <= x1; x += 1) {
          if (x < 0 || x >= gridSize) continue
          const dx = x + 0.5 - px
          // The cell under the sample is always on, so the thinnest line never breaks.
          if (dx * dx + dy * dy > b2 && !(x === nx && y === ny)) continue
          const k = y * gridSize + x
          const prev = alpha[k]!
          if (prev === 0) {
            touched[cells.count++] = k
            cellZ[k] = z
            cellRing[k] = ringIdx
          } else if (z > cellZ[k]!) {
            cellZ[k] = z
          }
          if (a > prev) {
            alpha[k] = a
            cellRing[k] = ringIdx
          }
          // In front wins where a near and a far stretch share a cell.
          if (isFront) front[k] = 1
        }
      }
    }
  }

  // A planet nearer than the ring hides the ring where it covers it.
  if (occluders.length === 0) return
  for (let i = 0; i < cells.count; i += 1) {
    const k = touched[i]!
    const x = k % gridSize
    const y = (k - x) / gridSize
    for (let j = 0; j < occluders.length; j += 1) {
      const o = occluders[j]!
      const dx = x + 0.5 - o.gx
      const dy = y + 0.5 - o.gy
      const d2 = dx * dx + dy * dy
      if (d2 >= o.gr * o.gr) continue
      const surface = o.z + Math.sqrt(o.gr * o.gr - d2) / o.scale
      if (surface > cellZ[k]!) {
        alpha[k] = 0
        break
      }
    }
  }
}

/** Spare room above and below the rings' resting reach on their canvas, as the hero was tuned with. */
const TURN_ROOM = 1.5

/** CSS px per ring art pixel. */
export const RING_ART_PX = 2

/**
 * Draws the back and front halves of the three rings onto two small canvases
 * scaled by whole art pixels.
 */
function drawPixelRings(
  backCanvas: HTMLCanvasElement | null,
  frontCanvas: HTMLCanvasElement | null,
  grid: { w: number; h: number; cy: number },
  ringsSize: number,
  bases: readonly RingBasis[],
  ink: RingInk,
  spins: readonly [number, number, number],
  occluders: readonly RingOccluder[],
  grey: boolean,
  phone = false,
): void {
  if (!backCanvas || !frontCanvas) return
  const backCtx = backCanvas.getContext('2d')
  const frontCtx = frontCanvas.getContext('2d')
  if (!backCtx || !frontCtx) return
  const back = ringBuffer(backCanvas, backCtx, grid.w, grid.h)
  const front = ringBuffer(frontCanvas, frontCtx, grid.w, grid.h)
  const alphaRange = ink.dark ? RING_ALPHA.dark : RING_ALPHA.light
  const cells = cellsFor(grid.w, grid.h)
  rasterRings(
    cells,
    grid.w,
    ringsSize / 2 / RING_ART_PX,
    bases,
    alphaRange.far * (grey ? 0.75 : 1) * (phone ? 2.2 : 1),
    alphaRange.near * (grey ? 0.75 : 1),
    spins,
    occluders,
    grid.h,
    grid.cy,
    phone ? 1.45 : 1,
  )
  const [r, g, b] = ink.rgb
  for (let i = 0; i < cells.count; i += 1) {
    const k = cells.touched[i]!
    const a = cells.alpha[k]!
    if (a <= 0) continue
    const color = packRgba(r, g, b, Math.min(1, a))
    if (cells.front[k]) front.pixels[k] = color
    else back.pixels[k] = color
  }
  backCtx.putImageData(back.image, 0, 0)
  frontCtx.putImageData(front.image, 0, 0)
}

/**
 * The rings' canvas in art pixels: the furthest the rings reach, plus room
 * for the thick near line. `cy` is the orbit centre's row (the near side
 * reaches lower than the far side rises).
 */
function ringGrid(ringsSize: number) {
  const reach = sceneReach(ringsSize / 2, 0)
  const w = Math.ceil((reach.ringX * 2 * 1.06 + 16) / RING_ART_PX / 2) * 2
  // Room to turn: a little more than the rings need at rest.
  const roomUp = reach.ringUp * TURN_ROOM
  const roomDown = reach.ringDown * TURN_ROOM
  const up = Math.ceil((roomUp + 8) / RING_ART_PX)
  const down = Math.ceil((roomDown + 8) / RING_ART_PX)
  return { w, h: up + down, cy: up, roomUp, roomDown }
}

export interface ProfileOrbitStageProps {
  /** Outer ring diameter in px. */
  ringsSize: number
  /** Stage box (rings plus planets riding them), from orbitLayout. */
  stageW: number
  stageH: number
  /** Distance from the stage's top to the orbit centre. */
  centerY: number
  avatarSize: number
  avatar: ReactNode
  categories: readonly StudiedCategoryPlanet[]
  isPhone: boolean
  highlightedCategoryIds: ReadonlySet<string> | null
  pinnedCategoryId: string | null
  activeTooltipCategoryId: string | null
  paused: boolean
  /** A planet is highlighted: the orbit eases down to a slow drift, never stops. */
  slowed?: boolean
  /** Planets in grey, not pressable (signed out: nothing studied yet). The rings still spin. */
  grey?: boolean
  onPlanetHover: (categoryId: string | null) => void
  onPlanetFocus: (categoryId: string | null) => void
  onPlanetToggle: (categoryId: string) => void
}

/** Orbit speed while a planet is highlighted (owner, 2026-12-08: slow down, do not stop). */
export const ORBIT_SLOW_SPEED = 0.25
const ORBIT_EASE_SEC = 0.35

/**
 * A highlighted planet passing behind Sema shows through it: Sema turns see-through in a soft circle
 * just where the planet is, so the planet reads as pulled forward (owner, 2026-12-13). How see-through,
 * how soft the edge is (px), and how quickly it eases in and out.
 */
const SEE_THROUGH = 0.8
const SEE_THROUGH_EDGE_PX = 7
const SEE_THROUGH_EASE_SEC = 0.12

/** Planet press areas (px). On a phone the area is larger than the planet, so a thumb can land it. */
export const PLANET_HIT = { desk: 64, phone: 112, pad: 36 } as const

/** Redraws a second for the streaks on a planet's own ring. */
const RING_STREAK_FPS = 20

/** Base angular speed of each ring's planets (radians a second). */
const BASE_OMEGA = RING_PERIODS_SEC.map(p => TAU / p) as [number, number, number]

/** Even whole number of px at least `n`. */
function evenCeil(n: number): number {
  return Math.ceil(n / 2) * 2
}

/**
 * 3D pixel-art orbit stage. Back planets, back rings, the avatar, front
 * planets and front rings are stacked by depth, and the planets on each side
 * are re-sorted by depth every frame, so a nearer planet always covers a
 * farther one, and a ring passes in front of a planet only where it is
 * nearer. Runs from the shared planet clock and stops when off screen.
 */
export function ProfileOrbitStage({
  ringsSize,
  stageW,
  stageH,
  centerY,
  avatarSize,
  avatar,
  categories,
  isPhone,
  highlightedCategoryIds,
  pinnedCategoryId,
  activeTooltipCategoryId,
  paused,
  slowed = false,
  grey = false,
  onPlanetHover,
  onPlanetFocus,
  onPlanetToggle,
}: ProfileOrbitStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const anchorRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const canvasRefs = useRef<Map<string, HTMLCanvasElement>>(new Map())
  const paintKeys = useRef<Map<string, string>>(new Map())
  /** Each planet's colours, read from the page's styles once for each theme. */
  const palettes = useRef<Map<string, PlanetShadePalette>>(new Map())
  const avatarSlotRef = useRef<HTMLDivElement | null>(null)
  const avatarSizeRef = useRef(avatarSize)
  avatarSizeRef.current = avatarSize
  /** How far Sema's see-through circles have eased in (0 to 1), when, and for which planets. */
  const seeThroughRef = useRef<{ s: number; at: number; ids: ReadonlySet<string> }>({ s: 0, at: 0, ids: new Set() })
  const orbitElapsedRef = useRef<number>(0)
  const spinsRef = useRef<[number, number, number]>([0, 0, 0])
  const lastPointerTypeRef = useRef<string | null>(null)
  const highlightedRef = useRef<ReadonlySet<string> | null>(highlightedCategoryIds)
  highlightedRef.current = highlightedCategoryIds
  const slowedRef = useRef(slowed)
  slowedRef.current = slowed
  const orbitSpeedRef = useRef(slowed ? ORBIT_SLOW_SPEED : 1)
  const frameRef = useRef<() => void>(() => {})
  /** What the picture on the canvases was drawn from. */
  const drawnFrom = useRef<{ look: readonly unknown[]; highlighted: ReadonlySet<string> | null } | null>(null)

  // Scrolled out of sight, the orbit stops (DECISIONS N41): it is drawn again the moment it returns.
  const onScreen = useInView(stageRef)
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [themeRev, setThemeRev] = useState(0)

  const categoriesVersion = useSyncExternalStore(subscribeCategories, getCategoriesVersion, getCategoriesVersion)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const placed = useMemo(() => placePlanets(categories, isPhone), [categories, isPhone, categoriesVersion])

  useEffect(() => subscribeReducedMotion(setReducedMotion), [])

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => setThemeRev(v => v + 1))
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  const grid = useMemo(() => ringGrid(ringsSize), [ringsSize])
  const hitMin = isPhone ? PLANET_HIT.phone : PLANET_HIT.desk

  /** Where a ring point lands, in stage px from the centre, and its 3D position. */
  const pointOn = (bases: readonly RingBasis[], ring: 0 | 1 | 2, theta: number) => {
    const radius = (ringsSize * RING_RATIO[ring]!) / 2
    const basis = bases[ring]!
    const pt = projectRingPoint(basis, radius, theta, ringsSize / 2)
    const ct = Math.cos(theta)
    const st = Math.sin(theta)
    const pos: [number, number, number] = [
      radius * (ct * basis.u[0] + st * basis.v[0]),
      radius * (ct * basis.u[1] + st * basis.v[1]),
      radius * (ct * basis.u[2] + st * basis.v[2]),
    ]
    return { pt, pos }
  }

  /** Every ring as it stands now. */
  const basesNow = () => {
    const basis = (ring: 0 | 1 | 2) => ringBasis(ring, orbitElapsedRef.current)
    return [basis(0), basis(1), basis(2)] as const
  }

  /** Draws one frame: planets placed, lit, hazed and sorted; rings with beads and occlusion. */
  const renderFrame = (ink: RingInk) => {
    const bases = basesNow()
    const activeSet = highlightedRef.current
    const spins = spinsRef.current
    const occluders: RingOccluder[] = []
    const order: { id: string; z: number; highlighted: boolean; behind: boolean }[] = []
    const see = seeThroughRef.current
    const now = performance.now()
    const seeTarget = activeSet && activeSet.size > 0 ? 1 : 0
    if (activeSet && activeSet.size > 0) see.ids = activeSet
    const seeEase = 1 - Math.exp(-Math.min(0.1, (now - see.at) / 1000) / SEE_THROUGH_EASE_SEC)
    see.at = now
    see.s = reducedMotion || paused ? seeTarget : see.s + (seeTarget - see.s) * seeEase
    if (Math.abs(see.s - seeTarget) < 0.03) see.s = seeTarget
    const holes: string[] = []
    const slotPx = avatarSizeRef.current
    const gridCx = grid.w / 2
    const gridCy = grid.cy
    for (let i = 0; i < placed.length; i += 1) {
      const planet = placed[i]!
      const theta = planet.angleRad + spins[planet.ringIndex]!
      const { pt, pos } = pointOn(bases, planet.ringIndex, theta)
      const isHighlighted = activeSet?.has(planet.categoryId) ?? false
      const artPx = planet.size <= 28 ? 1 : 2
      const drawn = planet.size * pt.depthScale * (isHighlighted ? 1.14 : 1)
      const sphereGrid = Math.max(6, evenCeil(drawn / artPx - 1))
      const art = orbitPlanetGrid(sphereGrid, planet.ringed)
      const cssW = art.w * artPx
      const cssH = art.h * artPx
      const hit = evenCeil(Math.max(hitMin, sphereGrid * artPx + PLANET_HIT.pad))
      const boxW = Math.max(hit, cssW)
      const boxH = Math.max(hit, cssH)
      const x = Math.round(pt.x)
      const y = Math.round(pt.y)

      const anchor = anchorRefs.current.get(planet.categoryId)
      if (anchor) {
        anchor.style.transform = `translate3d(${x - boxW / 2}px, ${y - boxH / 2}px, 0)`
        anchor.style.width = `${boxW}px`
        anchor.style.height = `${boxH}px`
        const depth = pt.behind ? 'back' : 'front'
        if (anchor.dataset.depth !== depth) anchor.dataset.depth = depth
      }

      const canvas = canvasRefs.current.get(planet.categoryId)
      if (canvas) {
        const light = planetLight(pos)
        const spin = planet.spinShift + (orbitElapsedRef.current * planet.spinRate) / TAU
        const spinQ = Math.floor(spin * TEX_W)
        const haze = isHighlighted ? 0 : ink.dark
            ? Math.min(0.6, depthHaze(pt.depth, 0.34) + (grey ? 0.12 : 0))
            : Math.min(0.85, depthHaze(pt.depth) + (grey ? 0.18 : 0))
        const ringQ = planet.ringed ? Math.floor(orbitElapsedRef.current * RING_STREAK_FPS) : 0
        const lq = `${Math.round(light[0] * 24)},${Math.round(light[1] * 24)},${Math.round(light[2] * 24)}`
        const key = `${sphereGrid}|${spinQ}|${lq}|${haze}|${ringQ}|${isHighlighted ? 1 : 0}|${ink.dark ? 1 : 0}|${ink.bg.join(',')}`
        if (paintKeys.current.get(planet.categoryId) !== key) {
          paintKeys.current.set(planet.categoryId, key)
          const paletteKey = `${planet.categoryId}|${isHighlighted}`
          let palette = palettes.current.get(paletteKey)
          if (!palette) {
            palette = buildPlanetPalette(planet.colors, planet.hue, ink.dark, isHighlighted, stageRef.current)
            palettes.current.set(paletteKey, palette)
          }
          const drawnArt = renderOrbitPlanet({
            grid: sphereGrid,
            ring: planet.ringed,
            palette,
            seed: planet.seed,
            spin: spinQ / TEX_W,
            light,
            ringPhaseSec: ringQ / RING_STREAK_FPS,
            initials: isHighlighted ? planet.initials : '',
            ambient: ink.dark,
          })
          hazeArt(drawnArt, ink.bg, haze, grey ? 1 : 0)
          drawPlanetToCanvas(canvas, drawnArt)
          canvas.style.width = `${cssW}px`
          canvas.style.height = `${cssH}px`
        }
      }

      occluders.push({
        gx: gridCx + pt.x / RING_ART_PX,
        gy: gridCy + pt.y / RING_ART_PX,
        gr: (sphereGrid * artPx) / 2 / RING_ART_PX,
        // Always in front of the orbit lines: a line across a planet reads as a scratch.
        z: pos[2] / RING_ART_PX + ringsSize,
        scale: pt.depthScale,
      })
      order.push({ id: planet.categoryId, z: pos[2], highlighted: isHighlighted, behind: pt.behind })

      // Behind Sema and highlighted: a soft see-through circle in Sema where the planet is. The mask
      // is three times Sema's box, so a stretched Sema is never cut off at its own edge.
      const r = (sphereGrid * artPx) / 2 + 4
      if (see.s > 0 && pt.behind && see.ids.has(planet.categoryId) && Math.hypot(x, y) < slotPx / 2 + r) {
        const alpha = (1 - SEE_THROUGH * see.s).toFixed(3)
        const at = `${x + slotPx * 1.5}px ${y + slotPx * 1.5}px`
        holes.push(`radial-gradient(circle ${r}px at ${at}, rgb(0 0 0 / ${alpha}) ${Math.max(0, r - SEE_THROUGH_EDGE_PX)}px, #000 ${r}px)`)
      }
    }

    const slot = avatarSlotRef.current
    const mask = holes.join(', ')
    if (slot && (slot.dataset.seeThrough ?? '') !== mask) {
      slot.dataset.seeThrough = mask
      slot.style.maskImage = mask
      slot.style.setProperty('-webkit-mask-image', mask)
    }

    // Depth order, every frame: back planets under the back rings and the
    // avatar, front planets over the avatar and under the front rings, each
    // side sorted far to near. A highlighted planet in front comes to the top; one behind stays
    // behind Sema, over every other back planet, and Sema shows it through.
    order.sort((a, b) => a.z - b.z)
    let backRank = 0
    let frontRank = 0
    for (const item of order) {
      const anchor = anchorRefs.current.get(item.id)
      if (!anchor) continue
      const z = item.highlighted ? (item.behind ? '39' : '90') : item.behind ? String(10 + backRank++) : String(50 + frontRank++)
      if (anchor.style.zIndex !== z) anchor.style.zIndex = z
    }

    drawPixelRings(
      backCanvasRef.current,
      frontCanvasRef.current,
      grid,
      ringsSize,
      bases,
      ink,
        spins,
      occluders,
      grey,
      isPhone,
    )
  }

  useEffect(() => {
    let ink: RingInk | null = null
    paintKeys.current.clear()
    palettes.current.clear()
    const theme = document.documentElement.dataset.theme
    const look = [ringsSize, placed, reducedMotion, grid, grey, hitMin, isPhone, theme]
    const draw = () => {
      renderFrame((ink ??= resolveRingColor(stageRef.current)))
      drawnFrom.current = { look, highlighted: highlightedRef.current }
    }
    frameRef.current = draw
    // Coming back to Profile, the picture is still there: the clock goes on with it once the page has stopped moving.
    if (!look.every((part, i) => part === drawnFrom.current?.look[i])) draw()

    if (paused || !onScreen) return

    return subscribePlanetClock((_phaseSec, dtSec) => {
      // Ease toward the slow drift (or back to full speed) so a highlight
      // never jerks the planets to a halt. Reduced motion: the planets hold still.
      const target = reducedMotion ? 0 : slowedRef.current ? ORBIT_SLOW_SPEED : 1
      const ease = 1 - Math.exp(-dtSec / ORBIT_EASE_SEC)
      orbitSpeedRef.current += (target - orbitSpeedRef.current) * ease
      const speed = orbitSpeedRef.current
      orbitElapsedRef.current += dtSec * speed
      for (const ring of [0, 1, 2] as const) {
        spinsRef.current[ring] += dtSec * BASE_OMEGA[ring] * speed
      }
      draw()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ringsSize, placed, paused, reducedMotion, onScreen, themeRev, grid, grey, hitMin, isPhone])

  // Keep highlights drawn even while paused.
  useEffect(() => {
    if (drawnFrom.current?.highlighted !== highlightedCategoryIds) frameRef.current()
  }, [highlightedCategoryIds])

  return (
    <div
      ref={stageRef}
      className="sx-orbit-stage"
      data-testid="profile-orbit-stage"
      data-paused={paused ? 'true' : undefined}
      data-slowed={slowed ? 'true' : undefined}
      style={{ width: stageW, height: stageH, '--orbit-cy': `${centerY}px` } as CSSProperties}
    >
      <div
        className="sx-orbit-rings-layer"
        aria-hidden="true"
        data-testid="profile-orbit-rings"
        data-paused={paused ? 'true' : undefined}
      >
        <canvas
          ref={backCanvasRef}
          className="sx-orbit-rings-canvas is-back"
          style={{ width: grid.w * RING_ART_PX, height: grid.h * RING_ART_PX, marginTop: -grid.cy * RING_ART_PX }}
        />
        <canvas
          ref={frontCanvasRef}
          className="sx-orbit-rings-canvas is-front"
          style={{ width: grid.w * RING_ART_PX, height: grid.h * RING_ART_PX, marginTop: -grid.cy * RING_ART_PX }}
        />
      </div>

      <div ref={avatarSlotRef} className="sx-profile-avatar-slot" style={{ width: avatarSize, height: avatarSize }}>
        {avatar}
      </div>

      {placed.length > 0 && (
        <div
          className="sx-orbit-planets-layer"
          data-testid="profile-orbit"
          data-paused={paused ? 'true' : undefined}
        >
          {placed.map(planet => {
            const isHighlighted = highlightedCategoryIds?.has(planet.categoryId) ?? false
            const showTooltip = !grey && activeTooltipCategoryId === planet.categoryId
            const lessonWord = planet.lessons === 1 ? 'lesson' : 'lessons'
            const tooltipText = `${planet.name}: ${planet.lessons} ${lessonWord}`
            const canvas = (
              <span
                className="sx-orbit-planet-art"
                data-planet-id={planet.categoryId}
                data-planet-hue={planet.hue}
                data-planet-size={planet.size}
              >
                <canvas
                  ref={node => {
                    if (node) canvasRefs.current.set(planet.categoryId, node)
                    else canvasRefs.current.delete(planet.categoryId)
                  }}
                  className="sx-orbit-planet-canvas"
                  role="img"
                  aria-label={`${planet.name}, ${planet.lessons} ${lessonWord}`}
                />
              </span>
            )
            return (
              <div
                key={planet.categoryId}
                ref={node => {
                  if (node) anchorRefs.current.set(planet.categoryId, node)
                  else anchorRefs.current.delete(planet.categoryId)
                }}
                className="sx-orbit-planet-anchor"
                style={{ '--planet-stagger': planet.staggerIndex } as CSSProperties}
              >
                {grey ? (
                  <span className="sx-orbit-planet-btn is-still" aria-hidden="true">
                    {canvas}
                  </span>
                ) : (
                  <button
                    type="button"
                    className={`sx-orbit-planet-btn${isHighlighted ? ' is-highlighted' : ''}`}
                    aria-label={tooltipText}
                    aria-pressed={pinnedCategoryId === planet.categoryId}
                    data-testid={`profile-planet-${planet.categoryId}`}
                    data-category-id={planet.categoryId}
                    data-lessons={planet.lessons}
                    data-highlighted={isHighlighted ? 'true' : 'false'}
                    onPointerEnter={event => {
                      if (event.pointerType === 'mouse') onPlanetHover(planet.categoryId)
                    }}
                    onPointerLeave={event => {
                      if (event.pointerType === 'mouse') onPlanetHover(null)
                    }}
                    onPointerDown={event => {
                      lastPointerTypeRef.current = event.pointerType
                    }}
                    onFocus={() => {
                      // A press focuses the button too; only keyboard focus
                      // shows the highlight. Mouse hover and a touch tap's
                      // pin already show it, and a second tap must clear it.
                      if (lastPointerTypeRef.current) return
                      onPlanetFocus(planet.categoryId)
                    }}
                    onBlur={() => onPlanetFocus(null)}
                    onClick={() => {
                      lastPointerTypeRef.current = null
                      onPlanetToggle(planet.categoryId)
                    }}
                  >
                    {canvas}
                    {showTooltip && (
                      <span
                        className="sx-orbit-planet-tooltip"
                        role="tooltip"
                        data-testid={`profile-planet-tooltip-${planet.categoryId}`}
                      >
                        {tooltipText}
                      </span>
                    )}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

    </div>
  )
}

/** Bytes this site keeps in localStorage, counted as UTF-16 (two bytes a character). */
export function measureLocalStorageBytes(): number | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    let chars = 0
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key === null) continue
      chars += key.length + (window.localStorage.getItem(key)?.length ?? 0)
    }
    return chars * 2
  } catch {
    return null
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
