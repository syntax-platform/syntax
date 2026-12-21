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

const TAU = Math.PI * 2

/** Ring diameters as fractions of outer ringsSize (224 / 292 / 360). */
const RING_RATIO: readonly [number, number, number] = [224 / 360, 292 / 360, 1]
/** Ring revolution periods in seconds (36s, 54s reverse, 80s). */
const RING_PERIODS_SEC: readonly [number, number, number] = [36, -54, 80]

/**
 * Full 3-axis orientation and precession speeds (rad and rad/s) for each ring,
 * so the three rings criss-cross and tumble smoothly around X, Y, and Z axes
 * in 3D space while staying strictly inside the outer circular cutout.
 */
const RING_AXES: readonly {
  rx0: number
  ry0: number
  rz0: number
  wx: number
  wy: number
  wz: number
}[] = [
  { rx0: 1.05, ry0: 0.28, rz0: -0.35, wx: 0.16, wy: 0.24, wz: 0.12 },
  { rx0: -1.08, ry0: -0.34, rz0: 0.58, wx: -0.13, wy: -0.2, wz: 0.14 },
  { rx0: 0.86, ry0: 0.44, rz0: -0.18, wx: 0.1, wy: 0.16, wz: -0.09 },
]

interface RingBasis {
  ux: number
  uy: number
  uz: number
  vx: number
  vy: number
  vz: number
}

function ringBasisAt(ringIdx: number, elapsedSec: number): RingBasis {
  const cfg = RING_AXES[ringIdx]!
  const rx = cfg.rx0 + elapsedSec * cfg.wx
  const ry = cfg.ry0 + elapsedSec * cfg.wy
  const rz = cfg.rz0 + elapsedSec * cfg.wz

  const cx = Math.cos(rx)
  const sx = Math.sin(rx)
  const cy = Math.cos(ry)
  const sy = Math.sin(ry)
  const cz = Math.cos(rz)
  const sz = Math.sin(rz)

  return {
    ux: cz * cy,
    uy: sz * cy,
    uz: -sy,
    vx: cz * sy * sx - sz * cx,
    vy: sz * sy * sx + cz * cx,
    vz: cy * sx,
  }
}

const RING_SLOTS_DEG: readonly (readonly number[])[] = [
  [-16, 152, -138],
  [28, -162, -62],
  [124, -34, 58],
]

function projectOrbitPoint(
  basis: RingBasis,
  radius: number,
  theta: number,
): {
  x: number
  y: number
  zNorm: number
  behind: boolean
  depthScale: number
} {
  const ct = Math.cos(theta)
  const st = Math.sin(theta)
  const x = radius * (ct * basis.ux + st * basis.vx)
  const y = radius * (ct * basis.uy + st * basis.vy)
  const zNorm = ct * basis.uz + st * basis.vz
  const behind = zNorm < 0
  const depthScale = 0.82 + 0.24 * ((zNorm + 1) / 2)
  return { x, y, zNorm, behind, depthScale }
}

function placePlanets(
  categories: readonly StudiedCategoryPlanet[],
  isPhone: boolean,
): PlacedPlanet[] {
  if (categories.length === 0) return []
  const sorted = [...categories].sort((a, b) => b.lessons - a.lessons || a.name.localeCompare(b.name))
  const maxLessons = sorted[0]!.lessons
  const minPx = isPhone ? 20 : 24
  const maxPx = isPhone ? 30 : 40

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

function resolveRingColor(host: Element | null): [number, number, number, number] {
  const isDark =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark'
  const fallback: [number, number, number, number] = isDark ? [255, 255, 255, 0.22] : [0, 0, 0, 0.16]
  if (typeof window === 'undefined') return fallback
  const raw =
    (host ? window.getComputedStyle(host).getPropertyValue('--sx-tab-line') : '') ||
    window.getComputedStyle(document.documentElement).getPropertyValue('--sx-tab-line')
  const parsed = parseCssRgba(raw, fallback)
  // Boost subtle alpha slightly so 1-art-px tilted pixel ellipses stay crisp.
  return [parsed[0], parsed[1], parsed[2], Math.min(0.45, Math.max(parsed[3], isDark ? 0.22 : 0.16))]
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
  rgba: [number, number, number, number],
): void {
  if (!backCanvas || !frontCanvas) return
  const backCtx = backCanvas.getContext('2d')
  const frontCtx = frontCanvas.getContext('2d')
  if (!backCtx || !frontCtx) return

  const artPx = 2
  const pad = 16
  const cssSize = ringsSize + pad * 2
  const gridSize = Math.ceil(cssSize / artPx)

  if (backCanvas.width !== gridSize || backCanvas.height !== gridSize) {
    backCanvas.width = gridSize
    backCanvas.height = gridSize
  }
  if (frontCanvas.width !== gridSize || frontCanvas.height !== gridSize) {
    frontCanvas.width = gridSize
    frontCanvas.height = gridSize
  }

  backCtx.clearRect(0, 0, gridSize, gridSize)
  frontCtx.clearRect(0, 0, gridSize, gridSize)

  const [r, g, b, baseAlpha] = rgba
  const backStyle = `rgba(${r}, ${g}, ${b}, ${(baseAlpha * 0.52).toFixed(3)})`
  const frontStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.65, baseAlpha * 1.18).toFixed(3)})`
  const outerFrontStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.75, baseAlpha * 1.35).toFixed(3)})`

  const cx = gridSize / 2
  const cy = gridSize / 2

  for (let ringIdx = 0; ringIdx < 3; ringIdx += 1) {
    const basis = ringBasisAt(ringIdx, phaseSec)
    const radiusArt = ((ringsSize * RING_RATIO[ringIdx]!) / 2) / artPx
    const period = RING_PERIODS_SEC[ringIdx]!
    const spin = (phaseSec / period) * TAU
    const steps = Math.max(96, Math.round(radiusArt * TAU * 1.6))

    for (let i = 0; i < steps; i += 1) {
      const th = (i / steps) * TAU
      // Ring 2 is dashed and rotates its dash pattern with its planets.
      if (ringIdx === 1) {
        const dashPhase = (((th - spin) / TAU) * 28) % 1
        const normDash = dashPhase < 0 ? dashPhase + 1 : dashPhase
        if (normDash > 0.54) continue
      } else if (ringIdx === 0) {
        // Subtle pixel ticks on inner ring so its rotation is legible.
        const tickPhase = (((th - spin) / TAU) * 16) % 1
        const normTick = tickPhase < 0 ? tickPhase + 1 : tickPhase
        if (normTick > 0.86) continue
      }

      const pt = projectOrbitPoint(basis, radiusArt, th)
      const px = Math.round(cx + pt.x)
      const py = Math.round(cy + pt.y)
      if (px < 0 || py < 0 || px >= gridSize || py >= gridSize) continue

      const ctx = pt.behind ? backCtx : frontCtx
      ctx.fillStyle = pt.behind
        ? backStyle
        : ringIdx === 2
          ? outerFrontStyle
          : frontStyle
      ctx.fillRect(px, py, 1, 1)
    }
  }
}

export interface ProfileOrbitStageProps {
  ringsSize: number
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
    const bases = [
      ringBasisAt(0, elapsedSec),
      ringBasisAt(1, elapsedSec),
      ringBasisAt(2, elapsedSec),
    ]
    for (let i = 0; i < placed.length; i += 1) {
      const planet = placed[i]!
      const el = nodes.get(planet.categoryId)
      if (!el) continue
      const radius = (ringsSize * RING_RATIO[planet.ringIndex]!) / 2
      const period = RING_PERIODS_SEC[planet.ringIndex]!
      const theta = planet.angleRad + (elapsedSec / period) * TAU
      const pt = projectOrbitPoint(bases[planet.ringIndex]!, radius, theta)
      const isHighlighted = activeSet?.has(planet.categoryId) ?? false

      el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pt.depthScale.toFixed(3)})`
      el.style.zIndex = isHighlighted ? '6' : pt.behind ? '2' : '5'
      el.dataset.depth = pt.behind ? 'back' : 'front'
    }
  }

  useEffect(() => {
    const ringRgba = resolveRingColor(stageRef.current)
    drawPixelRings(backCanvasRef.current, frontCanvasRef.current, ringsSize, orbitElapsedRef.current, ringRgba)
    updatePlanetTransforms(orbitElapsedRef.current)

    const shouldAnimate = !paused && !reducedMotion && pageVisible
    if (!shouldAnimate) return

    // Update planet transforms every rAF frame (60 fps compositor) and repaint
    // the pixel-art ring dashes at ~16 fps so 4x CPU stays near 60 fps with zero long tasks.
    const RING_STEP_SEC = 1 / 16
    let lastRingSec = orbitElapsedRef.current

    return subscribePlanetClock((_phaseSec, dtSec) => {
      orbitElapsedRef.current += dtSec
      updatePlanetTransforms(orbitElapsedRef.current)
      if (orbitElapsedRef.current - lastRingSec >= RING_STEP_SEC) {
        lastRingSec = orbitElapsedRef.current
        drawPixelRings(backCanvasRef.current, frontCanvasRef.current, ringsSize, orbitElapsedRef.current, ringRgba)
      }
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
      style={{ width: ringsSize, height: ringsSize }}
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
            const initialBasis = ringBasisAt(planet.ringIndex, orbitElapsedRef.current)
            const initialPt = projectOrbitPoint(
              initialBasis,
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
