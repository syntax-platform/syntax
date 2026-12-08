import { useMemo, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import {
  getCategoriesVersion,
  Planet,
  planetSizeFor,
  resolveCategory,
  subscribeCategories,
} from '../ui/planet'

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
  angleDeg: number
  size: number
  isLargest: boolean
  staggerIndex: number
}

/**
 * The original placements leave space above the identity and below the top bar.
 */
const RING_SLOTS: readonly (readonly number[])[] = [
  [-136, -48, 164],
  [-24, -158, 20],
  [-176, -2, 158],
]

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
    const slots = RING_SLOTS[ringIndex]!
    const ringCount = Math.ceil((sorted.length - ringIndex) / 3)
    // A larger ring population gets an even spread along its two side arcs.
    const side = slotIndex % 2
    const sideCount = Math.ceil((ringCount - side) / 2)
    const sideIndex = Math.floor(slotIndex / 2)
    const sideStep = 72 / sideCount
    const sideAngle = (sideIndex - (sideCount - 1) / 2) * sideStep
    const stagger = (ringIndex - 1) * Math.min(12, sideStep / 2)
    const angleDeg = sorted.length <= 9 ? slots[slotIndex]! : side * 180 + sideAngle + stagger
    const size = planetSizeFor(cat.lessons, maxLessons, minPx, maxPx)
    return {
      ...cat,
      ringIndex,
      angleDeg,
      size,
      isLargest: idx === 0 && sorted.length > 1,
      staggerIndex: idx,
    }
  })
}

export interface ProfileOrbitRingsProps {
  paused: boolean
}

/**
 * Three concentric 1px dashed/solid rings centered on the avatar notch center,
 * rendered behind NotchedIsland (z-index: 0) with a radial alpha mask that
 * fades smoothly past the tab edge.
 */
export function ProfileOrbitRings({ paused }: ProfileOrbitRingsProps) {
  return (
    <div
      className="sx-orbit-rings-layer"
      aria-hidden="true"
      data-testid="profile-orbit-rings"
      data-paused={paused ? 'true' : undefined}
    >
      <div className="sx-orbit-ring sx-orbit-ring-1" />
      <div className="sx-orbit-ring sx-orbit-ring-2" />
      <div className="sx-orbit-ring sx-orbit-ring-3" />
    </div>
  )
}

export interface ProfileOrbitPlanetsProps {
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
 * Interactive 3D pixel Planets riding on the three concentric orbit tracks.
 * Each planet counter-rotates at the exact speed of its ring so its 2-letter
 * initials remain upright, and supports bidirectional highlight with the Hero
 * progress donut.
 */
export function ProfileOrbitPlanets({
  categories,
  isPhone,
  highlightedCategoryIds,
  pinnedCategoryId,
  activeTooltipCategoryId,
  paused,
  onPlanetHover,
  onPlanetFocus,
  onPlanetToggle,
}: ProfileOrbitPlanetsProps) {
  const placed = useMemo(() => placePlanets(categories, isPhone), [categories, isPhone])
  const lastPointerTypeRef = useRef<string | null>(null)
  useSyncExternalStore(subscribeCategories, getCategoriesVersion, getCategoriesVersion)

  if (placed.length === 0) return null

  const byRing: [PlacedPlanet[], PlacedPlanet[], PlacedPlanet[]] = [[], [], []]
  for (const p of placed) {
    byRing[p.ringIndex].push(p)
  }

  return (
    <div
      className="sx-orbit-planets-layer"
      data-testid="profile-orbit"
      data-paused={paused ? 'true' : undefined}
      data-dimming={highlightedCategoryIds ? 'true' : undefined}
    >
      {byRing.map((ringPlanets, ringIdx) => (
        <div
          key={ringIdx}
          className={`sx-orbit-track sx-orbit-track-${ringIdx + 1}`}
        >
          {ringPlanets.map(planet => {
            const resolved = resolveCategory(planet.categoryId)
            const isHighlighted = highlightedCategoryIds?.has(planet.categoryId) ?? false
            const isDimmed = highlightedCategoryIds !== null && !isHighlighted
            const showTooltip = activeTooltipCategoryId === planet.categoryId
            const lessonWord = planet.lessons === 1 ? 'lesson' : 'lessons'
            const tooltipText = `${resolved.name}: ${planet.lessons} ${lessonWord}`

            return (
              <div
                key={planet.categoryId}
                className="sx-orbit-planet-anchor"
                style={
                  {
                    '--angle': `${planet.angleDeg}deg`,
                    '--planet-stagger': planet.staggerIndex,
                  } as CSSProperties
                }
              >
                <div className={`sx-orbit-planet-upright sx-orbit-upright-${ringIdx + 1}`}>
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
                      // Only keyboard focus highlights. A mouse press also
                      // focuses the button, and that focus used to keep the
                      // highlight after the pointer had left.
                      if (lastPointerTypeRef.current === 'mouse') return
                      onPlanetFocus(planet.categoryId)
                    }}
                    onBlur={() => onPlanetFocus(null)}
                    onClick={event => {
                      const pointerType = lastPointerTypeRef.current
                      lastPointerTypeRef.current = null
                      // A mouse already highlights on hover, and leaving must
                      // clear it, so a mouse click does not pin. Touch, pen and
                      // keyboard (Enter or Space) pin, since they have no hover.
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
                      paused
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
              </div>
            )
          })}
        </div>
      ))}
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
