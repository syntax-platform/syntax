import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { usePageVisible } from '../../frame/pageVisibility'
import { Part } from '../../slots/Part'
import {
  getCategoriesVersion,
  hashCategoryKey,
  resolveCategory,
  subscribeCategories,
  type PlanetCategory,
} from './categories'
import { buildPlanetPalette } from './palette'
import { drawPlanetToCanvas, renderPlanetArt, resolvePlanetMetrics } from './renderPlanet'
import {
  prefersReducedMotion,
  subscribePlanetClock,
  subscribeReducedMotion,
} from './scheduler'
import { clampPlanetSize } from './sizing'
import './planet.css'

export interface PlanetProps {
  /** Category id or subject name (resolved via the category registry). */
  category: string
  /** Diameter in CSS pixels (clamped to 16..72, default 36). */
  size?: number
  /** Optional lesson count used in the accessible label (e.g. "Math, 26 lessons"). */
  lessons?: number
  /** Optional explicit accessible label override. */
  ariaLabel?: string
  /** Highlight state (brighter rim, gentle 1.08 scale, soft glow). */
  highlighted?: boolean
  /** Draw a tilted planetary ring (intended for the largest category planet). */
  ring?: boolean
  /** Pause slow self-rotation (e.g. for still comparison views). */
  paused?: boolean
  /**
   * When to stamp the two-letter initials on the sphere: always (default),
   * only while highlighted (hover, focus, pin, or a paired donut slice), or never.
   */
  initials?: 'always' | 'highlight' | 'none'
  /** Extra CSS class name on the outer wrapper. */
  className?: string
  /** Optional hover/focus handlers for interactive orbit or donut pairing. */
  onMouseEnter?: () => void
  onMouseLeave?: () => void
  onFocus?: () => void
  onBlur?: () => void
}

function isDarkThemeActive(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.getAttribute('data-theme') === 'dark'
}

export function formatPlanetLabel(
  category: PlanetCategory,
  lessons?: number,
  explicitLabel?: string,
): string {
  if (explicitLabel && explicitLabel.trim()) return explicitLabel.trim()
  if (typeof lessons === 'number' && Number.isFinite(lessons)) {
    const count = Math.max(0, Math.round(lessons))
    return `${category.name}, ${count} ${count === 1 ? 'lesson' : 'lessons'}`
  }
  return category.name
}

interface PlanetCanvasProps {
  resolved: PlanetCategory
  clampedSize: number
  label: string
  highlighted: boolean
  ring: boolean
  paused: boolean
  initialsMode: 'always' | 'highlight' | 'none'
  className?: string
  onMouseEnter?: () => void
  onMouseLeave?: () => void
  onFocus?: () => void
  onBlur?: () => void
}

function PlanetCanvas({
  resolved,
  clampedSize,
  label,
  highlighted,
  ring,
  paused,
  initialsMode,
  className,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
}: PlanetCanvasProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const pageVisible = usePageVisible()
  const [dark, setDark] = useState<boolean>(isDarkThemeActive)
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [visible, setVisible] = useState<boolean>(true)
  const phaseRef = useRef<number>(0)

  const metrics = useMemo(
    () => resolvePlanetMetrics(clampedSize, ring),
    [clampedSize, ring],
  )
  const seed = useMemo(() => hashCategoryKey(resolved.id), [resolved.id])

  // Watch document data-theme changes so planets repaint immediately on theme toggle.
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => {
      setDark(isDarkThemeActive())
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  // Watch prefers-reduced-motion.
  useEffect(() => subscribeReducedMotion(setReducedMotion), [])

  // Pause drawing and rAF ticks whenever the planet scrolls off screen.
  useEffect(() => {
    const el = hostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) {
          setVisible(entry.isIntersecting)
        }
      },
      { rootMargin: '48px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Compute palette and paint once on prop/theme/visibility change, then tick via shared clock.
  const glowColor = useMemo(() => {
    const palette = buildPlanetPalette(
      resolved.colors,
      resolved.hue,
      dark,
      highlighted,
      hostRef.current,
    )
    return palette.glow
  }, [resolved.colors, resolved.hue, dark, highlighted])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !visible) return

    const palette = buildPlanetPalette(
      resolved.colors,
      resolved.hue,
      dark,
      highlighted,
      hostRef.current,
    )

    const paint = (phaseSec: number) => {
      const art = renderPlanetArt({
        initials:
          initialsMode === 'always' || (initialsMode === 'highlight' && highlighted)
            ? resolved.initials
            : '',
        palette,
        metrics,
        phaseSec,
        seed,
        highlighted,
        ring,
        dark,
      })
      drawPlanetToCanvas(canvas, art)
    }

    const shouldAnimate = !paused && !reducedMotion && pageVisible
    paint(phaseRef.current)

    if (!shouldAnimate) return

    // Stagger planet canvas repaints (~16 fps per planet) so only a couple of
    // planets rasterize on any given 60 fps frame, keeping 4x CPU silky smooth.
    const PLANET_STEP_SEC = 1 / 16
    let lastPaintSec = phaseRef.current - ((Math.abs(seed) % 4) * PLANET_STEP_SEC) / 4

    return subscribePlanetClock(phaseSec => {
      if (phaseSec - lastPaintSec < PLANET_STEP_SEC) return
      lastPaintSec = phaseSec
      phaseRef.current = phaseSec
      paint(phaseSec)
    })
  }, [
    visible,
    pageVisible,
    resolved.colors,
    resolved.hue,
    resolved.initials,
    initialsMode,
    metrics,
    seed,
    highlighted,
    ring,
    dark,
    paused,
    reducedMotion,
  ])

  const hostClasses = [
    'sx-planet',
    highlighted ? 'is-highlighted' : '',
    ring ? 'has-ring' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span
      ref={hostRef}
      className={hostClasses}
      data-planet-id={resolved.id}
      data-planet-hue={resolved.hue}
      data-planet-size={clampedSize}
      data-planet-highlighted={highlighted ? 'true' : 'false'}
      style={{
        width: `${clampedSize}px`,
        height: `${clampedSize}px`,
        ['--sx-planet-glow' as string]: glowColor,
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <canvas
        ref={canvasRef}
        className="sx-planet-canvas"
        role="img"
        aria-label={label}
        width={metrics.gridW}
        height={metrics.gridH}
        style={{
          width: `${metrics.cssW}px`,
          height: `${metrics.cssH}px`,
        }}
      />
    </span>
  )
}

/**
 * Pixel-art 3D-shaded category planet in Sema's visual language.
 * Registered as the `ui.planet@1` part target so mods can replace or restyle it.
 */
export function Planet({
  category,
  size = 36,
  lessons,
  ariaLabel,
  highlighted = false,
  ring = false,
  paused = false,
  initials = 'always',
  className,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
}: PlanetProps) {
  // Re-resolve whenever a mod registers or removes a category.
  const version = useSyncExternalStore(
    subscribeCategories,
    getCategoriesVersion,
    getCategoriesVersion,
  )
  const resolved = useMemo(
    () => resolveCategory(category),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [category, version],
  )
  const clampedSize = clampPlanetSize(size)
  const label = formatPlanetLabel(resolved, lessons, ariaLabel)

  const model = useMemo(
    () => ({
      category: resolved,
      size: clampedSize,
      lessons,
      highlighted,
      ring,
      paused,
    }),
    [resolved, clampedSize, lessons, highlighted, ring, paused],
  )

  return (
    <Part id="ui.planet@1" model={model} asSpan={true}>
      <PlanetCanvas
        resolved={resolved}
        clampedSize={clampedSize}
        label={label}
        highlighted={highlighted}
        ring={ring}
        paused={paused}
        initialsMode={initials}
        className={className}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onFocus={onFocus}
        onBlur={onBlur}
      />
    </Part>
  )
}
