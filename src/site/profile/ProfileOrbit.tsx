import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import { logInfo } from '../log'
import {
  getCategoriesVersion,
  hashCategoryKey,
  resolveCategory,
  subscribeCategories,
  type PlanetColorRoles,
} from '../ui/planet'
import { buildPlanetPalette } from '../ui/planet/palette'
import { drawPlanetToCanvas } from '../ui/planet/renderPlanet'
import {
  prefersReducedMotion,
  subscribePlanetClock,
  subscribeReducedMotion,
} from '../ui/planet/scheduler'
import type { CourseCoverHue } from '../library/libraryModel'
import { ProfilePlanetCard, type PlanetCardData } from './ProfilePlanetCard'
import {
  CAMERA_DISTANCE,
  projectRingPoint,
  ringBasis,
  type RingBasis,
  RING_PERIODS_SEC,
  RING_RATIO,
  ringScreenReach,
  TAU,
} from './orbitGeometry'
import {
  clampOmega,
  createTrackball,
  dragRotation,
  FREE_SPIN_KEY_IMPULSE,
  INTRO_START,
  introFrame,
  introPlanet,
  introTotalMs,
  orientBasis,
  quatExp,
  quatMul,
  quatNormalize,
  releaseOmega,
  stepTrackball,
  trackballAtRest,
  type TrackballState,
} from './orbitTrackball'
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
  phone: { min: 16, max: 52 },
  desk: { min: 16, max: 72 },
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
  accent: [number, number, number]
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
  const accent = cssColor(host, '--sx-accent', dark ? [92, 139, 255, 1] : [29, 85, 238, 1])
  const bg = cssColor(host, '--sx-bg', dark ? [17, 18, 21, 1] : [255, 255, 255, 1])
  return {
    rgb: [line[0], line[1], line[2]],
    accent: [accent[0], accent[1], accent[2]],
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

/** A cleared pixel buffer for the canvas, reused across frames. */
function ringBuffer(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number): RingBuffer {
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  let buf = ringBuffers.get(canvas)
  if (!buf || buf.image.width !== w || buf.image.height !== h) {
    const image = ctx.createImageData(w, h)
    buf = { image, pixels: new Uint32Array(image.data.buffer) }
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

function wrapAngle(a: number): number {
  let x = a % TAU
  if (x > Math.PI) x -= TAU
  if (x < -Math.PI) x += TAU
  return x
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
  ringRatio: readonly [number, number, number] = RING_RATIO,
  spins: readonly [number, number, number] | null = null,
  occluders: readonly RingOccluder[] = [],
  gridHeight: number = gridSize,
  centerRow: number = gridHeight / 2,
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
    const r = outerArt * ringRatio[ringIdx]!
    const basis = bases[ringIdx]!
    const ux = basis.u[0]!, uy = basis.u[1]!, uz = basis.u[2]!
    const vx = basis.v[0]!, vy = basis.v[1]!, vz = basis.v[2]!
    const spin = spins ? spins[ringIdx]! : null
    // About three samples per art pixel of the (perspective-enlarged) path.
    const steps = Math.max(120, Math.ceil(r * TAU * 1.2 * 3))
    for (let i = 0; i < steps; i += 1) {
      const th = (i / steps) * TAU
      const ct = Math.cos(th)
      const st = Math.sin(th)
      const z = r * (ct * uz + st * vz)
      const s = cam / (cam - z)
      const px = cx + r * (ct * ux + st * vx) * s
      const py = cy + r * (ct * uy + st * vy) * s
      const depth = Math.max(0, Math.min(1, (z / outerArt + 1) / 2))
      if (spin !== null) {
        const local = wrapAngle(th - spin)
        const step = TAU / RING_GAPS
        const off = Math.abs(wrapAngle(local - Math.round(local / step) * step))
        if (off * r * s < GAP_HALF_ART) continue
      }
      const a = Math.round((alphaFar + (alphaNear - alphaFar) * depth) / ALPHA_STEP) * ALPHA_STEP
      const brush = RING_BRUSH.far + (RING_BRUSH.near - RING_BRUSH.far) * depth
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

/** CSS px per ring art pixel. */
export const RING_ART_PX = 2

/**
 * Draws the back and front halves of the three rings onto two small canvases
 * scaled by whole art pixels. The ring being spun (or focused) is drawn in
 * the accent colour (3: every ring, while the whole system is turned or
 * keyboard-focused). `fade` scales the lines (the first look fades them in).
 */
function drawPixelRings(
  backCanvas: HTMLCanvasElement | null,
  frontCanvas: HTMLCanvasElement | null,
  grid: { w: number; h: number; cy: number },
  ringsSize: number,
  bases: readonly RingBasis[],
  ink: RingInk,
  ringRatio: readonly [number, number, number],
  spins: readonly [number, number, number],
  occluders: readonly RingOccluder[],
  activeRing: number,
  grey: boolean,
  fade = 1,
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
    alphaRange.far * (grey ? 0.75 : 1) * fade,
    alphaRange.near * (grey ? 0.75 : 1) * fade,
    ringRatio,
    spins,
    occluders,
    grid.h,
    grid.cy,
  )
  const [r, g, b] = ink.rgb
  const [ar, ag, ab] = ink.accent
  for (let i = 0; i < cells.count; i += 1) {
    const k = cells.touched[i]!
    const a = cells.alpha[k]!
    if (a <= 0) continue
    const active = activeRing === 3 || cells.ring[k] === activeRing
    const color = active
      ? packRgba(ar, ag, ab, Math.min(1, a * 1.2 + 0.08))
      : packRgba(r, g, b, Math.min(1, a))
    if (cells.front[k]) front.pixels[k] = color
    else back.pixels[k] = color
  }
  backCtx.putImageData(back.image, 0, 0)
  frontCtx.putImageData(front.image, 0, 0)
}

/**
 * The rings' canvas in art pixels. The system turns freely, so any ring may
 * face the viewer or stand on edge: the canvas is a square that holds the
 * outer ring at any orientation (perspective included), plus room for the
 * thick near line, centred on the orbit's centre. It may reach past the
 * stage; it is drawn over the space around it and never takes presses.
 */
function ringGrid(ringsSize: number, _ringRatio: readonly [number, number, number]): { w: number; h: number; cy: number } {
  const outer = ringsSize / 2
  const reach = ringScreenReach(outer, outer).reach
  const side = Math.ceil((reach * 2 + 16) / RING_ART_PX / 2) * 2
  return { w: side, h: side, cy: side / 2 }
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
  /** Ring radii as fractions of the outer ring (ringRatioForAvatar). */
  ringRatio?: readonly [number, number, number]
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
  /** What each planet's card shows; without it a planet opens no card. */
  planetCards?: ReadonlyMap<string, PlanetCardData>
  /** The card's action was pressed. */
  onPlanetOpen?: (data: PlanetCardData) => void
  /** Width the card may use, centred on the stage (the hero's width; default the stage's). */
  viewW?: number
}

/** How long a card stays after the pointer leaves its planet, so the pointer can reach it (ms). */
const CARD_GRACE_MS = 260
/** Space between a planet's edge and its card's caret, px. */
const CARD_GAP_PX = 14
/** The card keeps this far from the hero's sides, px. */
const CARD_EDGE_PX = 8

/** Orbit speed while a planet is highlighted (owner, 2026-12-08: slow down, do not stop). */
export const ORBIT_SLOW_SPEED = 0.25
const ORBIT_EASE_SEC = 0.35

/** A press that moves less than this (px) is a tap, not a turn. */
const DRAG_SLOP_PX = 5
/** Planet press areas (px): much larger than the drawn planet, so planets are easy to catch. */
export const PLANET_HIT = { desk: 64, phone: 72, pad: 28 } as const

/** Base angular speed of each ring's planets (radians a second). */
const BASE_OMEGA = RING_PERIODS_SEC.map(p => TAU / p) as [number, number, number]

/** The pull of `activeRing` that lights every ring (a turn or keyboard focus). */
const ALL_RINGS = 3

/**
 * The first look plays once per visit: the module stays loaded across tab
 * switches, so coming back to Profile does not replay it; a reload does.
 */
let introPlayed = false
export function resetOrbitIntroForTest(played = false): void {
  introPlayed = played
}

interface DragState {
  pointerId: number
  /** The planet the press started on (its tap is skipped once it turns). */
  planetId: string | null
  /** Still deciding between a tap and a turn. */
  pending: boolean
  startX: number
  startY: number
  lastX: number
  lastY: number
  samples: { t: number; x: number; y: number }[]
}

interface IntroState {
  /** Milliseconds of the intro shown so far (it advances only while the orbit runs). */
  elapsed: number
  /** Every part has landed. */
  done: boolean
  /** A hand took the rings mid-intro: the planets still land, the rings are the hand's. */
  ringsTaken: boolean
}

/** Even whole number of px at least `n`. */
function evenCeil(n: number): number {
  return Math.ceil(n / 2) * 2
}

/**
 * 3D pixel-art orbit stage. Back planets, back rings, the avatar, front
 * planets and front rings are stacked by depth, and the planets on each side
 * are re-sorted by depth every frame, so a nearer planet always covers a
 * farther one, and a ring passes in front of a planet only where it is
 * nearer. The whole system is a free trackball (orbitTrackball.ts): a drag
 * anywhere on it, a planet included, turns it about the axis at right angles
 * to the drag. Runs from the shared planet clock and stops when off screen.
 */
export function ProfileOrbitStage({
  ringsSize,
  stageW,
  stageH,
  centerY,
  avatarSize,
  ringRatio = RING_RATIO,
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
  planetCards,
  onPlanetOpen,
  viewW,
}: ProfileOrbitStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const anchorRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const canvasRefs = useRef<Map<string, HTMLCanvasElement>>(new Map())
  const paintKeys = useRef<Map<string, string>>(new Map())
  const orbitElapsedRef = useRef<number>(0)
  const spinsRef = useRef<[number, number, number]>([0, 0, 0])
  const ballRef = useRef<TrackballState>(createTrackball())
  const introRef = useRef<IntroState | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const skipClickRef = useRef<string | null>(null)
  const lastPointerTypeRef = useRef<string | null>(null)
  const highlightedRef = useRef<ReadonlySet<string> | null>(highlightedCategoryIds)
  highlightedRef.current = highlightedCategoryIds
  const slowedRef = useRef(slowed)
  slowedRef.current = slowed
  const orbitSpeedRef = useRef(slowed ? ORBIT_SLOW_SPEED : 1)
  const [turning, setTurning] = useState(false)
  const [keyFocus, setKeyFocus] = useState(false)
  const activeRingRef = useRef(-1)
  activeRingRef.current = turning || keyFocus ? ALL_RINGS : -1
  const frameRef = useRef<() => void>(() => {})

  // The planet card: shown for the hovered, focused or pinned planet, and
  // for a moment after the pointer leaves it (so the pointer can reach it).
  const cardRef = useRef<HTMLDivElement | null>(null)
  const focusCardIdRef = useRef<string | null>(null)
  const cardSizeRef = useRef<{ w: number; h: number }>({ w: 264, h: 168 })
  const [heldCardId, setHeldCardId] = useState<string | null>(null)
  const cardTimerRef = useRef<number | null>(null)
  const cardHoverRef = useRef(false)
  const shownCardId = grey ? null : (activeTooltipCategoryId ?? heldCardId)
  const cardOpen = shownCardId !== null && (planetCards?.has(shownCardId) ?? false)
  const lastCardIdRef = useRef<string | null>(null)
  if (cardOpen) lastCardIdRef.current = shownCardId
  const cardData = lastCardIdRef.current ? (planetCards?.get(lastCardIdRef.current) ?? null) : null
  const viewWRef = useRef(viewW ?? stageW)
  viewWRef.current = viewW && viewW > 0 ? viewW : stageW

  const pageVisible = usePageVisible()
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [themeRev, setThemeRev] = useState(0)

  // The first look, once per visit; reduced motion shows the final state at once.
  // The flag is set once the first look has been seen (or a hand took the
  // rings), not on mount: a remount before it ran (StrictMode, the hero's
  // first measure) must not use it up.
  if (introRef.current === null) {
    const play = !introPlayed && !prefersReducedMotion()
    introRef.current = { elapsed: 0, done: !play, ringsTaken: false }
    if (play) ballRef.current = { ...ballRef.current, q: INTRO_START }
  }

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

  const grid = useMemo(() => ringGrid(ringsSize, ringRatio), [ringsSize, ringRatio])
  const hitMin = isPhone ? PLANET_HIT.phone : PLANET_HIT.desk
  /** Trackball radius in stage px: the outer ring, so its near side follows the pointer. */
  const ballRadius = Math.max(60, ringsSize / 2)

  /** Where a ring point lands, in stage px from the centre, and its 3D position. */
  const pointOn = (bases: readonly RingBasis[], ring: 0 | 1 | 2, theta: number) => {
    const radius = (ringsSize * ringRatio[ring]!) / 2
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

  /** Each ring's resting tilt and slow rocking, turned by the trackball. */
  const basesNow = (): readonly RingBasis[] => {
    const q = ballRef.current.q
    const t = orbitElapsedRef.current
    return [orientBasis(q, ringBasis(0, t)), orientBasis(q, ringBasis(1, t)), orientBasis(q, ringBasis(2, t))]
  }

  /**
   * Places the card beside its planet, in stage px: above it, or below when
   * above would rise past the top of the stage; kept inside the hero's width,
   * with its caret under the planet. Transform only; the card's size comes
   * from a ResizeObserver, never a read per frame.
   */
  const placeCard = (p: { x: number; y: number; r: number }) => {
    const el = cardRef.current
    if (!el) return
    const { w, h } = cardSizeRef.current
    const half = viewWRef.current / 2
    const left = Math.max(-half + CARD_EDGE_PX, Math.min(half - CARD_EDGE_PX - w, p.x - w / 2))
    const aboveTop = p.y - p.r - CARD_GAP_PX - h
    const side = aboveTop >= -centerY - 24 ? 'above' : 'below'
    const top = side === 'above' ? aboveTop : p.y + p.r + CARD_GAP_PX
    const caret = Math.max(18, Math.min(w - 18, p.x - left))
    el.style.transform = `translate3d(${Math.round(left + stageW / 2)}px, ${Math.round(top + centerY)}px, 0)`
    el.style.setProperty('--sx-orbit-caret', `${Math.round(caret)}px`)
    if (el.dataset.side !== side) el.dataset.side = side
  }

  /** Draws one frame: planets placed, lit, hazed and sorted; rings with gaps and occlusion. */
  const renderFrame = (ink: RingInk) => {
    const bases = basesNow()
    const activeSet = highlightedRef.current
    const spins = spinsRef.current
    const intro = introRef.current
    const introMs = intro && !intro.done ? intro.elapsed : null
    const ringFade = introMs === null ? 1 : introFrame(introMs).ringFade
    const occluders: RingOccluder[] = []
    const order: { id: string; z: number; highlighted: boolean; behind: boolean }[] = []
    const gridCx = grid.w / 2
    const gridCy = grid.cy
    const cardFor = lastCardIdRef.current
    let cardPlanet: { x: number; y: number; r: number } | null = null
    for (let i = 0; i < placed.length; i += 1) {
      const planet = placed[i]!
      const landing = introMs === null ? null : introPlanet(introMs, i, placed.length)
      const theta = planet.angleRad + spins[planet.ringIndex]! + (landing ? landing.lead : 0)
      const { pt, pos } = pointOn(bases, planet.ringIndex, theta)
      const isHighlighted = activeSet?.has(planet.categoryId) ?? false
      const isDimmed = activeSet !== null && !isHighlighted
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
        const land = landing && landing.scale !== 1 ? ` scale(${landing.scale.toFixed(3)})` : ''
        anchor.style.transform = `translate3d(${x - boxW / 2}px, ${y - boxH / 2}px, 0)${land}`
        const opacity = landing && landing.opacity < 1 ? landing.opacity.toFixed(3) : ''
        if (anchor.style.opacity !== opacity) anchor.style.opacity = opacity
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
            ? Math.min(0.6, depthHaze(pt.depth, 0.34) + (isDimmed ? 0.34 : 0) + (grey ? 0.12 : 0))
            : Math.min(0.85, depthHaze(pt.depth) + (isDimmed ? 0.42 : 0) + (grey ? 0.18 : 0))
        const ringQ = planet.ringed ? Math.floor(orbitElapsedRef.current * 8) : 0
        const lq = `${Math.round(light[0] * 24)},${Math.round(light[1] * 24)},${Math.round(light[2] * 24)}`
        const key = `${sphereGrid}|${spinQ}|${lq}|${haze}|${ringQ}|${isHighlighted ? 1 : 0}|${ink.dark ? 1 : 0}|${ink.bg.join(',')}`
        if (paintKeys.current.get(planet.categoryId) !== key) {
          paintKeys.current.set(planet.categoryId, key)
          const palette = buildPlanetPalette(planet.colors, planet.hue, ink.dark, isHighlighted, stageRef.current)
          const drawnArt = renderOrbitPlanet({
            grid: sphereGrid,
            ring: planet.ringed,
            palette,
            seed: planet.seed,
            spin: spinQ / TEX_W,
            light,
            ringPhaseSec: ringQ / 8,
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
        z: pos[2] / RING_ART_PX,
        scale: pt.depthScale,
      })
      order.push({ id: planet.categoryId, z: pos[2], highlighted: isHighlighted, behind: pt.behind })
      if (planet.categoryId === cardFor) cardPlanet = { x: pt.x, y: pt.y, r: (sphereGrid * artPx) / 2 }
    }
    if (cardPlanet) placeCard(cardPlanet)

    // Depth order, every frame: back planets under the back rings and the
    // avatar, front planets over the avatar and under the front rings, each
    // side sorted far to near. A highlighted planet comes to the top.
    order.sort((a, b) => a.z - b.z)
    let backRank = 0
    let frontRank = 0
    for (const item of order) {
      const anchor = anchorRefs.current.get(item.id)
      if (!anchor) continue
      const z = item.highlighted ? '90' : item.behind ? String(10 + backRank++) : String(50 + frontRank++)
      if (anchor.style.zIndex !== z) anchor.style.zIndex = z
    }

    drawPixelRings(
      backCanvasRef.current,
      frontCanvasRef.current,
      grid,
      ringsSize,
      bases,
      ink,
      ringRatio,
      spins,
      occluders,
      activeRingRef.current,
      grey,
      ringFade,
    )
  }

  useEffect(() => {
    const ink = resolveRingColor(stageRef.current)
    paintKeys.current.clear()
    const draw = () => renderFrame(ink)
    frameRef.current = draw
    draw()

    if (paused || !pageVisible) return

    return subscribePlanetClock((_phaseSec, dtSec) => {
      // Ease toward the slow drift (or back to full speed) so a highlight
      // never jerks the planets to a halt. Reduced motion: no drift of its
      // own, but a turn or a flick still moves the rings.
      const target = reducedMotion ? 0 : slowedRef.current ? ORBIT_SLOW_SPEED : 1
      const ease = 1 - Math.exp(-dtSec / ORBIT_EASE_SEC)
      orbitSpeedRef.current += (target - orbitSpeedRef.current) * ease
      const speed = orbitSpeedRef.current
      orbitElapsedRef.current += dtSec * speed
      for (const ring of [0, 1, 2] as const) spinsRef.current[ring] += dtSec * BASE_OMEGA[ring] * speed

      const intro = introRef.current
      const held = dragRef.current !== null && !dragRef.current.pending
      if (intro && !intro.done) {
        intro.elapsed += dtSec * 1000
        if (!intro.ringsTaken) {
          const frame = introFrame(intro.elapsed)
          ballRef.current = frame.done ? createTrackball() : { ...ballRef.current, q: frame.q }
        }
        if (intro.elapsed >= introTotalMs(placed.length)) {
          intro.done = true
          introPlayed = true
          logInfo('profile', 'profile.orbit_intro_done', 'The Profile orbit finished its first look.', {
            planets: placed.length,
            taken: intro.ringsTaken,
          })
        }
      }
      if (!held && (!intro || intro.done || intro.ringsTaken) && !trackballAtRest(ballRef.current)) {
        ballRef.current = stepTrackball(ballRef.current, dtSec)
      }
      draw()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ringsSize, ringRatio, placed, paused, reducedMotion, pageVisible, themeRev, grid, grey, hitMin])

  // Keep highlights, the lit rings and the card drawn even while paused.
  useEffect(() => {
    frameRef.current()
  }, [highlightedCategoryIds, turning, keyFocus, shownCardId])

  useEffect(() => {
    if (!cardOpen || focusCardIdRef.current !== shownCardId) return
    focusCardIdRef.current = null
    cardRef.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [cardOpen, pinnedCategoryId, shownCardId])

  // The card's size, for placing it (measured when it changes, not per frame).
  useEffect(() => {
    const el = cardRef.current?.firstElementChild as HTMLElement | null | undefined
    if (!el) return
    const measure = () => {
      cardSizeRef.current = { w: el.offsetWidth || 264, h: el.offsetHeight || 168 }
      frameRef.current()
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(
    () => () => {
      if (cardTimerRef.current !== null) window.clearTimeout(cardTimerRef.current)
    },
    [],
  )

  const holdCard = (id: string) => {
    if (cardTimerRef.current !== null) window.clearTimeout(cardTimerRef.current)
    setHeldCardId(id)
    cardTimerRef.current = window.setTimeout(() => {
      cardTimerRef.current = null
      if (!cardHoverRef.current) setHeldCardId(null)
    }, CARD_GRACE_MS)
  }

  /** A pointer event's position in stage px from the centre (the hero may be scaled by the scroll shrink). */
  const stagePoint = (event: { clientX: number; clientY: number }) => {
    const el = stageRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const scale = rect.width / stageW
    return {
      x: (event.clientX - rect.left) / scale - stageW / 2,
      y: (event.clientY - rect.top) / scale - centerY,
    }
  }

  /** A hand takes the rings: the intro's sweep (if still running) hands them over where they are. */
  const takeRings = () => {
    const intro = introRef.current
    if (intro && !intro.done) intro.ringsTaken = true
    introPlayed = true
    ballRef.current = { q: ballRef.current.q, omega: [0, 0, 0], idle: 0 }
  }

  const beginPress = (pointerId: number, planetId: string | null, x: number, y: number) => {
    dragRef.current = {
      pointerId,
      planetId,
      pending: true,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      samples: [],
    }
  }

  const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return false
    const p = stagePoint(event)
    if (!p) return false
    if (drag.pending) {
      if (Math.hypot(p.x - drag.startX, p.y - drag.startY) < DRAG_SLOP_PX) return true
      drag.pending = false
      takeRings()
      if (drag.planetId) {
        skipClickRef.current = drag.planetId
        // A planet being turned is not being hovered: no highlight, no slow drift.
        onPlanetHover(null)
      }
      setTurning(true)
      logInfo('profile', 'profile.orbit_turned', 'The Profile orbit was turned by hand.', {
        pointerType: event.pointerType,
        fromPlanet: drag.planetId !== null,
      })
    }
    const dx = p.x - drag.lastX
    const dy = p.y - drag.lastY
    drag.lastX = p.x
    drag.lastY = p.y
    if (dx !== 0 || dy !== 0) {
      const ball = ballRef.current
      ballRef.current = { q: quatNormalize(quatMul(dragRotation(dx, dy, ballRadius), ball.q)), omega: [0, 0, 0], idle: 0 }
    }
    drag.samples.push({ t: performance.now(), x: p.x, y: p.y })
    if (drag.samples.length > 12) drag.samples.shift()
    if (paused || !pageVisible) frameRef.current()
    return true
  }

  const endDrag = (event: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    if (drag.pending) return
    const omega = cancelled ? ([0, 0, 0] as const) : releaseOmega(drag.samples, performance.now(), ballRadius)
    ballRef.current = { q: ballRef.current.q, omega, idle: 0 }
    setTurning(false)
  }

  /** Arrow keys turn the system as a drag that way would (Right: the near side goes right). */
  const onHandleKey = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const k = FREE_SPIN_KEY_IMPULSE
    const kick: readonly [number, number, number] | null =
      event.key === 'ArrowRight'
        ? [0, k, 0]
        : event.key === 'ArrowLeft'
          ? [0, -k, 0]
          : event.key === 'ArrowUp'
            ? [k, 0, 0]
            : event.key === 'ArrowDown'
              ? [-k, 0, 0]
              : null
    if (!kick) return
    event.preventDefault()
    takeRings()
    const ball = ballRef.current
    if (paused || !pageVisible) {
      // No clock while off screen: turn a step at once.
      ballRef.current = { ...ball, q: quatNormalize(quatMul(quatExp([kick[0] * 0.2, kick[1] * 0.2, 0]), ball.q)) }
      frameRef.current()
      return
    }
    ballRef.current = {
      q: ball.q,
      omega: clampOmega([ball.omega[0] + kick[0], ball.omega[1] + kick[1], ball.omega[2] + kick[2]]),
      idle: 0,
    }
  }

  return (
    <div
      ref={stageRef}
      className="sx-orbit-stage"
      data-testid="profile-orbit-stage"
      data-paused={paused ? 'true' : undefined}
      data-slowed={slowed ? 'true' : undefined}
      data-ring-drag={turning ? 'true' : undefined}
      style={{ width: stageW, height: stageH, '--orbit-cy': `${centerY}px` } as CSSProperties}
      onPointerDown={event => {
        if (event.button !== 0 && event.pointerType === 'mouse') return
        const target = event.target as Element | null
        if (target?.closest('.sx-profile-avatar-slot, .sx-orbit-planet-btn, .sx-orbit-card-pos')) return
        const p = stagePoint(event)
        if (!p) return
        beginPress(event.pointerId, null, p.x, p.y)
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          // A synthetic pointer cannot be captured; the turn still works while the pointer stays on the stage.
        }
      }}
      onPointerMove={event => {
        moveDrag(event)
      }}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !pinnedCategoryId || !cardRef.current?.contains(event.target as Node)) return
        event.stopPropagation()
        setHeldCardId(null)
        onPlanetHover(null)
        onPlanetToggle(pinnedCategoryId)
        anchorRefs.current.get(pinnedCategoryId)?.querySelector('button')?.focus({ preventScroll: true })
      }}
      onPointerUp={event => endDrag(event, false)}
      onPointerCancel={event => endDrag(event, true)}
      onLostPointerCapture={event => {
        if (dragRef.current?.pointerId === event.pointerId && !dragRef.current.planetId) endDrag(event, false)
      }}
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

      <div className="sx-profile-avatar-slot" style={{ width: avatarSize, height: avatarSize }}>
        {avatar}
      </div>

      {placed.length > 0 && (
        <div
          className="sx-orbit-planets-layer"
          data-testid="profile-orbit"
          data-paused={paused ? 'true' : undefined}
          data-dimming={highlightedCategoryIds ? 'true' : undefined}
        >
          {placed.map(planet => {
            const isHighlighted = highlightedCategoryIds?.has(planet.categoryId) ?? false
            const isDimmed = highlightedCategoryIds !== null && !isHighlighted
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
                    className={`sx-orbit-planet-btn${isHighlighted ? ' is-highlighted' : ''}${isDimmed ? ' is-dimmed' : ''}`}
                    aria-label={tooltipText}
                    aria-pressed={pinnedCategoryId === planet.categoryId}
                    aria-haspopup={planetCards?.has(planet.categoryId) ? 'dialog' : undefined}
                    aria-expanded={planetCards?.has(planet.categoryId) ? shownCardId === planet.categoryId : undefined}
                    data-testid={`profile-planet-${planet.categoryId}`}
                    data-category-id={planet.categoryId}
                    data-lessons={planet.lessons}
                    data-highlighted={isHighlighted ? 'true' : 'false'}
                    onPointerEnter={event => {
                      if (event.pointerType === 'mouse' && !dragRef.current) onPlanetHover(planet.categoryId)
                    }}
                    onPointerLeave={event => {
                      if (event.pointerType !== 'mouse' || dragRef.current) return
                      onPlanetHover(null)
                      // The card lingers a moment, so the pointer can move onto it.
                      if (planetCards?.has(planet.categoryId)) holdCard(planet.categoryId)
                    }}
                    onPointerDown={event => {
                      lastPointerTypeRef.current = event.pointerType
                      if (event.button !== 0 && event.pointerType === 'mouse') return
                      // A touch drag may end without a click. A new press starts fresh.
                      skipClickRef.current = null
                      const p = stagePoint(event)
                      if (!p) return
                      // A press on a planet may become a turn of the whole system.
                      beginPress(event.pointerId, planet.categoryId, p.x, p.y)
                      try {
                        event.currentTarget.setPointerCapture(event.pointerId)
                      } catch {
                        // See the stage's note on synthetic pointers.
                      }
                    }}
                    onPointerMove={event => {
                      if (moveDrag(event)) event.stopPropagation()
                    }}
                    onPointerUp={event => {
                      endDrag(event, false)
                      event.stopPropagation()
                    }}
                    onPointerCancel={event => {
                      endDrag(event, true)
                      event.stopPropagation()
                    }}
                    onFocus={() => {
                      // A press focuses the button too; only keyboard focus
                      // shows the highlight. Mouse hover and a touch tap's
                      // pin already show it, and a second tap must clear it.
                      if (lastPointerTypeRef.current) return
                      onPlanetFocus(planet.categoryId)
                    }}
                    onBlur={() => onPlanetFocus(null)}
                    onClick={event => {
                      const pointerType = lastPointerTypeRef.current
                      lastPointerTypeRef.current = null
                      // A turn that started on the planet is not a tap.
                      if (skipClickRef.current === planet.categoryId) {
                        skipClickRef.current = null
                        if (event.detail > 0) return
                      }
                      // With a mouse, hovering already highlights; a click
                      // keeps that (today's behaviour). Touch and keyboard pin.
                      if (pointerType === 'mouse' && event.detail > 0) return
                      if (event.detail === 0 && pinnedCategoryId !== planet.categoryId && planetCards?.has(planet.categoryId)) {
                        focusCardIdRef.current = planet.categoryId
                      }
                      onPlanetToggle(planet.categoryId)
                    }}
                  >
                    {canvas}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {planetCards && !grey && (
        <ProfilePlanetCard
          ref={cardRef}
          data={cardData}
          open={cardOpen}
          color={(() => {
            // The subject's strong line colour, light and dark aware (as the course art uses it).
            const hue = placed.find(p => p.categoryId === cardData?.categoryId)?.hue
            return hue ? `var(--sx-cov-${hue}-ln)` : 'var(--sx-accent)'
          })()}
          onOpen={data => {
            logInfo('profile', 'profile.planet_card_opened', 'A course was opened from a Profile planet card.', {
              categoryId: data.categoryId,
              courseId: data.lead?.id ?? null,
            })
            setHeldCardId(null)
            onPlanetOpen?.(data)
          }}
          onPointerEnter={() => {
            if (cardTimerRef.current !== null) window.clearTimeout(cardTimerRef.current)
            cardTimerRef.current = null
            cardHoverRef.current = true
            const id = lastCardIdRef.current
            if (id) {
              setHeldCardId(id)
              onPlanetHover(id)
            }
          }}
          onPointerLeave={() => {
            cardHoverRef.current = false
            onPlanetHover(null)
            const id = lastCardIdRef.current
            if (id) holdCard(id)
          }}
        />
      )}

      <div className="sx-orbit-ring-handles">
        <button
          type="button"
          className="sx-orbit-ring-handle"
          data-testid="profile-orbit-handle"
          aria-label="Turn the rings: arrow keys"
          onFocus={() => setKeyFocus(true)}
          onBlur={() => setKeyFocus(false)}
          onKeyDown={onHandleKey}
        >
          Turn the rings
        </button>
      </div>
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
