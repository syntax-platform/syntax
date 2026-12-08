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
  planetSizeFor,
  resolveCategory,
  subscribeCategories,
} from '../ui/planet'
import {
  prefersReducedMotion,
  subscribePlanetClock,
  subscribeReducedMotion,
} from '../ui/planet/scheduler'
import { projectRingPoint, ringBasis, RING_PERIODS_SEC, RING_RATIO, TAU } from './orbitGeometry'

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

/** Planet diameter range in px (phone, desk). The notch leaves room for the largest. */
export const PLANET_PX = {
  phone: { min: 20, max: 30 },
  desk: { min: 24, max: 40 },
} as const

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
    const size = planetSizeFor(cat.lessons, maxLessons, minPx, maxPx)
    return {
      ...cat,
      ringIndex,
      angleRad: (angleDeg * Math.PI) / 180,
      size,
      isLargest: idx === 0 && sorted.length > 1,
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
 * Ring alphas, independent of the faint tab line alpha so the rings read as
 * lines, not hairlines: the front half is clearly visible, the back half dim.
 */
const RING_ALPHA = {
  light: { back: 0.13, front: 0.3, outerFront: 0.36 },
  dark: { back: 0.15, front: 0.34, outerFront: 0.42 },
} as const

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

/**
 * Draw the back (z < 0) and front (z >= 0) halves of the three 3D tilted
 * pixel-art orbit rings onto two small canvases scaled by whole art pixels.
 */
function drawPixelRings(
  backCanvas: HTMLCanvasElement | null,
  frontCanvas: HTMLCanvasElement | null,
  ringsSize: number,
  phaseSec: number,
  ink: RingInk,
): void {
  if (!backCanvas || !frontCanvas) return
  const backCtx = backCanvas.getContext('2d')
  const frontCtx = frontCanvas.getContext('2d')
  if (!backCtx || !frontCtx) return

  const artPx = 2
  const pad = 16
  const gridSize = Math.ceil((ringsSize + pad * 2) / artPx)
  // Pixels are written straight into reused buffers and put once per canvas:
  // the rings repaint every frame while their planes turn, and per-pixel
  // fillStyle changes were too slow on a throttled phone.
  const back = ringBuffer(backCanvas, backCtx, gridSize)
  const front = ringBuffer(frontCanvas, frontCtx, gridSize)

  const [r, g, b] = ink.rgb
  const alpha = ink.dark ? RING_ALPHA.dark : RING_ALPHA.light
  const backColor = packRgba(r, g, b, alpha.back)
  const frontColor = packRgba(r, g, b, alpha.front)
  const outerFrontColor = packRgba(r, g, b, alpha.outerFront)

  const cx = gridSize / 2
  const cy = gridSize / 2

  for (let ringIdx = 0; ringIdx < 3; ringIdx += 1) {
    const radiusArt = ((ringsSize * RING_RATIO[ringIdx]!) / 2) / artPx
    const { u, v } = ringBasis(ringIdx as 0 | 1 | 2, phaseSec)
    const ux = u[0], uy = u[1], uz = u[2]
    const vx = v[0], vy = v[1], vz = v[2]
    const period = RING_PERIODS_SEC[ringIdx]!
    const spin = (phaseSec / period) * TAU
    const steps = Math.max(96, Math.round(radiusArt * TAU * 1.6))

    for (let i = 0; i < steps; i += 1) {
      const th = (i / steps) * TAU
      // The middle ring is dashed and its dashes travel with its planets.
      if (ringIdx === 1) {
        const dashPhase = (((th - spin) / TAU) * 28) % 1
        const normDash = dashPhase < 0 ? dashPhase + 1 : dashPhase
        if (normDash > 0.54) continue
      } else if (ringIdx === 0) {
        // Small gaps on the inner ring so its travel reads too.
        const tickPhase = (((th - spin) / TAU) * 16) % 1
        const normTick = tickPhase < 0 ? tickPhase + 1 : tickPhase
        if (normTick > 0.86) continue
      }

      // Inlined projection (same maths as projectRingPoint) so a frame
      // allocates nothing: thousands of points a frame otherwise feed the
      // garbage collector, which showed up as long tasks.
      const ct = Math.cos(th)
      const st = Math.sin(th)
      const ptx = radiusArt * (ct * ux + st * vx)
      const pty = radiusArt * (ct * uy + st * vy)
      const behind = ct * uz + st * vz < 0
      const px = Math.round(cx + ptx)
      const py = Math.round(cy + pty)
      if (px < 0 || py < 0 || px >= gridSize || py >= gridSize) continue

      const target = behind ? back.pixels : front.pixels
      const isOuterFront = !behind && ringIdx === 2
      const color = behind ? backColor : isOuterFront ? outerFrontColor : frontColor
      target[py * gridSize + px] = color
      if (isOuterFront) {
        // The outer ring is two art pixels thick at the front: a second pixel
        // one art pixel inward along the projected normal (the tangent is
        // the derivative of the projection).
        const tx = radiusArt * (-st * ux + ct * vx)
        const ty = radiusArt * (-st * uy + ct * vy)
        const len = Math.hypot(tx, ty) || 1
        let nx = -ty / len
        let ny = tx / len
        if (nx * ptx + ny * pty > 0) {
          nx = -nx
          ny = -ny
        }
        const ix = Math.round(cx + ptx + nx)
        const iy = Math.round(cy + pty + ny)
        if ((ix !== px || iy !== py) && ix >= 0 && iy >= 0 && ix < gridSize && iy < gridSize) {
          target[iy * gridSize + ix] = color
        }
      }
    }
  }

  backCtx.putImageData(back.image, 0, 0)
  frontCtx.putImageData(front.image, 0, 0)
}

export interface ProfileOrbitStageProps {
  /** Outer ring diameter in px. */
  ringsSize: number
  /** Square stage box (rings plus planets riding them), from orbitLayout. */
  stageSize: number
  avatarSize: number
  avatar: ReactNode
  categories: readonly StudiedCategoryPlanet[]
  isPhone: boolean
  highlightedCategoryIds: ReadonlySet<string> | null
  pinnedCategoryId: string | null
  activeTooltipCategoryId: string | null
  paused: boolean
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
export function ProfileOrbitStage({
  ringsSize,
  stageSize,
  avatarSize,
  avatar,
  categories,
  isPhone,
  highlightedCategoryIds,
  pinnedCategoryId,
  activeTooltipCategoryId,
  paused,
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
      const radius = (ringsSize * RING_RATIO[planet.ringIndex]!) / 2
      const period = RING_PERIODS_SEC[planet.ringIndex]!
      const theta = planet.angleRad + (elapsedSec / period) * TAU
      const pt = projectRingPoint(bases[planet.ringIndex], radius, theta)
      const isHighlighted = activeSet?.has(planet.categoryId) ?? false

      el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pt.depthScale.toFixed(3)})`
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
    drawPixelRings(backCanvasRef.current, frontCanvasRef.current, ringsSize, orbitElapsedRef.current, ringInk)
    updatePlanetTransforms(orbitElapsedRef.current)

    const shouldAnimate = !paused && !reducedMotion && pageVisible
    if (!shouldAnimate) return

    // The ring planes turn, so the rings repaint on the same frame as the
    // planets (a few thousand art pixels, well under a millisecond); a
    // slower ring clock would let planets drift off their rings.
    return subscribePlanetClock((_phaseSec, dtSec) => {
      orbitElapsedRef.current += dtSec
      updatePlanetTransforms(orbitElapsedRef.current)
      drawPixelRings(backCanvasRef.current, frontCanvasRef.current, ringsSize, orbitElapsedRef.current, ringInk)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ringsSize, placed, paused, reducedMotion, pageVisible, themeRev])

  // Keep highlighted planet on top even while paused.
  useEffect(() => {
    updatePlanetTransforms(orbitElapsedRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightedCategoryIds])

  const canvasCssSize = ringsSize + 32

  return (
    <div
      ref={stageRef}
      className="sx-orbit-stage"
      data-testid="profile-orbit-stage"
      data-paused={paused ? 'true' : undefined}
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

            const radius = (ringsSize * RING_RATIO[planet.ringIndex]!) / 2
            const initialPt = projectRingPoint(
              ringBasis(planet.ringIndex, orbitElapsedRef.current),
              radius,
              planet.angleRad + (orbitElapsedRef.current / RING_PERIODS_SEC[planet.ringIndex]!) * TAU,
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
                    transform: `translate3d(${initialPt.x.toFixed(1)}px, ${initialPt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${initialPt.depthScale.toFixed(3)})`,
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
                    ring={planet.isLargest}
                    paused={paused}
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
