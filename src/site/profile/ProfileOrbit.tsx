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
import {
  getCategoriesVersion,
  Planet,
  resolveCategory,
  subscribeCategories,
} from '../ui/planet'
import {
  prefersReducedMotion,
  subscribePlanetClock,
  subscribeReducedMotion,
} from '../ui/planet/scheduler'
import {
  CAMERA_DISTANCE,
  type OrbitPoint,
  projectRingPoint,
  ringBasis,
  ringScreenReach,
  RING_PERIODS_SEC,
  RING_RATIO,
  TAU,
} from './orbitGeometry'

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
    return {
      ...cat,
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
  dark: boolean
}

function resolveRingColor(host: Element | null): RingInk {
  const dark =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark'
  const fallback: [number, number, number, number] = dark ? [255, 255, 255, 0.12] : [0, 0, 0, 0.1]
  if (typeof window === 'undefined') return { rgb: [fallback[0], fallback[1], fallback[2]], dark }
  const raw =
    (host ? window.getComputedStyle(host).getPropertyValue('--sx-tab-line') : '') ||
    window.getComputedStyle(document.documentElement).getPropertyValue('--sx-tab-line')
  const parsed = parseCssRgba(raw, fallback)
  return { rgb: [parsed[0], parsed[1], parsed[2]], dark }
}

/**
 * Ring alpha at the far side and the near side of the scene. Line weight and
 * alpha both follow depth, so the near half of a ring reads thick and bright
 * and the far half thin and dim, while two points at the same depth always
 * get the same weight.
 */
export const RING_ALPHA = {
  light: { far: 0.1, near: 0.5 },
  dark: { far: 0.12, near: 0.56 },
} as const

/** Brush radius in art pixels at the far side and the near side (1 to about 2.4 art pixels wide). */
export const RING_BRUSH = { far: 0.5, near: 1.2 } as const

/** Alpha steps: the line stays pixel art (a few flat levels), not a smooth gradient. */
const ALPHA_STEP = 1 / 20

interface RingBuffer {
  image: ImageData
  pixels: Uint32Array
}

const ringBuffers = new WeakMap<HTMLCanvasElement, RingBuffer>()

/** A cleared pixel buffer for the canvas, reused across frames. */
function ringBuffer(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, size: number): RingBuffer {
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size
    canvas.height = size
  }
  let buf = ringBuffers.get(canvas)
  if (!buf || buf.image.width !== size || buf.image.height !== size) {
    const image = ctx.createImageData(size, size)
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
  size: number
  /** Strongest alpha any sample gave this cell (0 = empty). */
  alpha: Float32Array
  /** 1 when that sample was in front of the avatar plane. */
  front: Uint8Array
  touched: Int32Array
  count: number
}

let ringCells: RingCells | null = null

export function createRingCells(size: number): RingCells {
  return {
    size,
    alpha: new Float32Array(size * size),
    front: new Uint8Array(size * size),
    touched: new Int32Array(size * size),
    count: 0,
  }
}

function cellsFor(size: number): RingCells {
  if (!ringCells || ringCells.size !== size) ringCells = createRingCells(size)
  return ringCells
}

/**
 * Rasterises the three rings into one cell grid, then splits it into the
 * back canvas (behind the avatar) and the front canvas. Each ring is one
 * continuous line through a perspective camera: every sample stamps a small
 * round brush whose radius and alpha follow the sample's depth, and a cell
 * keeps only the strongest stamp, so overlapping samples (and rings crossing)
 * never stack into darker blotches. Exported for tests.
 */
export function rasterRings(
  cells: RingCells,
  gridSize: number,
  outerArt: number,
  bases: readonly { u: readonly number[]; v: readonly number[] }[],
  alphaFar: number,
  alphaNear: number,
  ringRatio: readonly [number, number, number] = RING_RATIO,
): void {
  const { alpha, front, touched } = cells
  for (let i = 0; i < cells.count; i += 1) {
    const k = touched[i]!
    alpha[k] = 0
    front[k] = 0
  }
  cells.count = 0
  const cx = gridSize / 2
  const cy = gridSize / 2
  const cam = CAMERA_DISTANCE * outerArt

  for (let ringIdx = 0; ringIdx < 3; ringIdx += 1) {
    const r = outerArt * ringRatio[ringIdx]!
    const basis = bases[ringIdx]!
    const ux = basis.u[0]!, uy = basis.u[1]!, uz = basis.u[2]!
    const vx = basis.v[0]!, vy = basis.v[1]!, vz = basis.v[2]!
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
        if (y < 0 || y >= gridSize) continue
        const dy = y + 0.5 - py
        for (let x = x0; x <= x1; x += 1) {
          if (x < 0 || x >= gridSize) continue
          const dx = x + 0.5 - px
          // The cell under the sample is always on, so the thinnest line never breaks.
          if (dx * dx + dy * dy > b2 && !(x === nx && y === ny)) continue
          const k = y * gridSize + x
          const prev = alpha[k]!
          if (prev === 0) touched[cells.count++] = k
          if (a > prev) alpha[k] = a
          // In front wins where a near and a far stretch share a cell.
          if (isFront) front[k] = 1
        }
      }
    }
  }
}

/**
 * Draw the back and front halves of the three rings onto two small canvases
 * scaled by whole art pixels.
 */
function drawPixelRings(
  backCanvas: HTMLCanvasElement | null,
  frontCanvas: HTMLCanvasElement | null,
  ringsSize: number,
  phaseSec: number,
  ink: RingInk,
  ringRatio: readonly [number, number, number],
): void {
  if (!backCanvas || !frontCanvas) return
  const backCtx = backCanvas.getContext('2d')
  const frontCtx = frontCanvas.getContext('2d')
  if (!backCtx || !frontCtx) return

  const gridSize = ringGridSize(ringsSize)
  const back = ringBuffer(backCanvas, backCtx, gridSize)
  const front = ringBuffer(frontCanvas, frontCtx, gridSize)
  const alphaRange = ink.dark ? RING_ALPHA.dark : RING_ALPHA.light
  const cells = cellsFor(gridSize)
  rasterRings(
    cells,
    gridSize,
    ringsSize / 2 / RING_ART_PX,
    [ringBasis(0, phaseSec), ringBasis(1, phaseSec), ringBasis(2, phaseSec)],
    alphaRange.far,
    alphaRange.near,
    ringRatio,
  )
  const [r, g, b] = ink.rgb
  for (let i = 0; i < cells.count; i += 1) {
    const k = cells.touched[i]!
    const color = packRgba(r, g, b, Math.min(1, cells.alpha[k]!))
    if (cells.front[k]) front.pixels[k] = color
    else back.pixels[k] = color
  }
  backCtx.putImageData(back.image, 0, 0)
  frontCtx.putImageData(front.image, 0, 0)
}

/** CSS px per ring art pixel. */
const RING_ART_PX = 2

/** The rings' canvas reaches past the outer ring for perspective and the thick near line. */
function ringGridSize(ringsSize: number): number {
  return Math.ceil((ringScreenReach(ringsSize / 2, ringsSize / 2).reach * 2 + 16) / RING_ART_PX)
}

/** A planet sits on its ring point, scaled by the same perspective as the ring. */
function planetTransform(pt: OrbitPoint): string {
  return `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pt.depthScale.toFixed(3)})`
}

/** Planets fade toward the far side: 0.5 at the very back, 1 at the front. */
function planetOpacity(depth: number): string {
  return (0.5 + 0.5 * depth).toFixed(2)
}

export interface ProfileOrbitStageProps {
  /** Outer ring diameter in px. */
  ringsSize: number
  /** Square stage box (rings plus planets riding them), from orbitLayout. */
  stageSize: number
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
  onPlanetHover: (categoryId: string | null) => void
  onPlanetFocus: (categoryId: string | null) => void
  onPlanetToggle: (categoryId: string) => void
}

/**
 * 3D pixel-art orbit stage: tilted ellipses split into back (behind avatar)
 * and front (in front of avatar) passes, with spinning 3D pixel Planets that
 * travel along their rings, shrink/dim behind the avatar, and cross in front.
 * Runs from the single shared planet clock and pauses when hidden or paused.
 */
/** Orbit speed while a planet is highlighted (owner, 2026-12-08: slow down, do not stop). */
export const ORBIT_SLOW_SPEED = 0.25
const ORBIT_EASE_SEC = 0.35

export function ProfileOrbitStage({
  ringsSize,
  stageSize,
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
  onPlanetHover,
  onPlanetFocus,
  onPlanetToggle,
}: ProfileOrbitStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const planetNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map())
  const lastPointerTypeRef = useRef<string | null>(null)
  const orbitElapsedRef = useRef<number>(0)
  const highlightedRef = useRef<ReadonlySet<string> | null>(highlightedCategoryIds)
  highlightedRef.current = highlightedCategoryIds
  const slowedRef = useRef(slowed)
  slowedRef.current = slowed
  const orbitSpeedRef = useRef(slowed ? ORBIT_SLOW_SPEED : 1)

  const pageVisible = usePageVisible()
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [themeRev, setThemeRev] = useState(0)

  const placed = useMemo(() => placePlanets(categories, isPhone), [categories, isPhone])
  useSyncExternalStore(subscribeCategories, getCategoriesVersion, getCategoriesVersion)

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

  const updatePlanetTransforms = (elapsedSec: number) => {
    const nodes = planetNodeMapRef.current
    const activeSet = highlightedRef.current
    const bases = [ringBasis(0, elapsedSec), ringBasis(1, elapsedSec), ringBasis(2, elapsedSec)] as const
    for (let i = 0; i < placed.length; i += 1) {
      const planet = placed[i]!
      const el = nodes.get(planet.categoryId)
      if (!el) continue
      const radius = (ringsSize * ringRatio[planet.ringIndex]!) / 2
      const period = RING_PERIODS_SEC[planet.ringIndex]!
      const theta = planet.angleRad + (elapsedSec / period) * TAU
      const pt = projectRingPoint(bases[planet.ringIndex], radius, theta, ringsSize / 2)
      const isHighlighted = activeSet?.has(planet.categoryId) ?? false

      el.style.transform = planetTransform(pt)
      el.style.opacity = isHighlighted ? '1' : planetOpacity(pt.depth)
      // Only touch z-index and the depth attribute when they change: writing
      // them every frame forces a style recalc of the whole orbit.
      const z = isHighlighted ? '6' : pt.behind ? '2' : '5'
      if (el.style.zIndex !== z) el.style.zIndex = z
      const depth = pt.behind ? 'back' : 'front'
      if (el.dataset.depth !== depth) el.dataset.depth = depth
    }
  }

  useEffect(() => {
    const ringInk = resolveRingColor(stageRef.current)
    drawPixelRings(backCanvasRef.current, frontCanvasRef.current, ringsSize, orbitElapsedRef.current, ringInk, ringRatio)
    updatePlanetTransforms(orbitElapsedRef.current)

    const shouldAnimate = !paused && !reducedMotion && pageVisible
    if (!shouldAnimate) return

    // The ring planes turn, so the rings repaint on the same frame as the
    // planets (a few thousand art pixels, well under a millisecond); a
    // slower ring clock would let planets drift off their rings.
    return subscribePlanetClock((_phaseSec, dtSec) => {
      // Ease toward the slow drift (or back to full speed) so a highlight
      // never jerks the planets to a halt.
      const target = slowedRef.current ? ORBIT_SLOW_SPEED : 1
      const ease = 1 - Math.exp(-dtSec / ORBIT_EASE_SEC)
      orbitSpeedRef.current += (target - orbitSpeedRef.current) * ease
      orbitElapsedRef.current += dtSec * orbitSpeedRef.current
      updatePlanetTransforms(orbitElapsedRef.current)
      drawPixelRings(backCanvasRef.current, frontCanvasRef.current, ringsSize, orbitElapsedRef.current, ringInk, ringRatio)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ringsSize, ringRatio, placed, paused, reducedMotion, pageVisible, themeRev])

  // Keep highlighted planet on top even while paused.
  useEffect(() => {
    updatePlanetTransforms(orbitElapsedRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightedCategoryIds])

  const canvasCssSize = ringGridSize(ringsSize) * RING_ART_PX

  return (
    <div
      ref={stageRef}
      className="sx-orbit-stage"
      data-testid="profile-orbit-stage"
      data-paused={paused ? 'true' : undefined}
      data-slowed={slowed ? 'true' : undefined}
      style={{ width: stageSize, height: stageSize }}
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
          style={{ width: canvasCssSize, height: canvasCssSize }}
        />
        <canvas
          ref={frontCanvasRef}
          className="sx-orbit-rings-canvas is-front"
          style={{ width: canvasCssSize, height: canvasCssSize }}
        />
      </div>

      <div
        className="sx-profile-avatar-slot"
        style={{ width: avatarSize, height: avatarSize }}
      >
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
            const resolved = resolveCategory(planet.categoryId)
            const isHighlighted = highlightedCategoryIds?.has(planet.categoryId) ?? false
            const isDimmed = highlightedCategoryIds !== null && !isHighlighted
            const showTooltip = activeTooltipCategoryId === planet.categoryId
            const lessonWord = planet.lessons === 1 ? 'lesson' : 'lessons'
            const tooltipText = `${resolved.name}: ${planet.lessons} ${lessonWord}`

            const radius = (ringsSize * ringRatio[planet.ringIndex]!) / 2
            const initialPt = projectRingPoint(
              ringBasis(planet.ringIndex, orbitElapsedRef.current),
              radius,
              planet.angleRad + (orbitElapsedRef.current / RING_PERIODS_SEC[planet.ringIndex]!) * TAU,
              ringsSize / 2,
            )

            return (
              <div
                key={planet.categoryId}
                ref={node => {
                  if (node) planetNodeMapRef.current.set(planet.categoryId, node)
                  else planetNodeMapRef.current.delete(planet.categoryId)
                }}
                className="sx-orbit-planet-anchor"
                data-depth={initialPt.behind ? 'back' : 'front'}
                style={
                  {
                    transform: planetTransform(initialPt),
                    opacity: isHighlighted ? 1 : planetOpacity(initialPt.depth),
                    zIndex: isHighlighted ? 6 : initialPt.behind ? 2 : 5,
                    '--planet-stagger': planet.staggerIndex,
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  className={`sx-orbit-planet-btn${isHighlighted ? ' is-highlighted' : ''}${isDimmed ? ' is-dimmed' : ''}`}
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
                    if (lastPointerTypeRef.current === 'mouse') return
                    onPlanetFocus(planet.categoryId)
                  }}
                  onBlur={() => onPlanetFocus(null)}
                  onClick={event => {
                    const pointerType = lastPointerTypeRef.current
                    lastPointerTypeRef.current = null
                    if (pointerType === 'mouse' && event.detail > 0) return
                    onPlanetToggle(planet.categoryId)
                  }}
                >
                  <Planet
                    category={planet.categoryId}
                    size={planet.size}
                    lessons={planet.lessons}
                    highlighted={isHighlighted}
                    ring={planet.ringed}
                    paused={paused}
                    initials="highlight"
                  />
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
