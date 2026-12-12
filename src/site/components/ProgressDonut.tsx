import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import type { LearningDonutData, LearningStatsSummary } from '../courses/stats'
import {
  DONUT_CENTER,
  DONUT_INNER_RADIUS,
  DONUT_OUTER_RADIUS,
  DONUT_VIEWBOX_SIZE,
  buildDonutSegments,
} from './donutGeometry'
import { Island, IslandHeader } from '../ui/island'
import { Popup } from '../ui/popup'
import './progressDonut.css'

export type ProgressStatsState = 'ready' | 'empty' | 'loading' | 'error'

export interface ProgressDonutProps {
  donut: LearningDonutData
  state?: ProgressStatsState
  onRetry?: () => void
  /** Optional externally highlighted slice id (e.g. from a hovered Profile Planet). */
  highlightedSliceId?: string | null
  /** Optional callback whenever the donut's active slice changes via hover, focus, or pin. */
  onActiveSliceChange?: (sliceId: string | null) => void
}

const MASK_RADIUS = (DONUT_OUTER_RADIUS + DONUT_INNER_RADIUS) / 2
const MASK_STROKE_WIDTH = DONUT_OUTER_RADIUS - DONUT_INNER_RADIUS + 8
const MASK_CIRCUMFERENCE = Math.ceil(2 * Math.PI * MASK_RADIUS)

function sliceColorVars(color: { light: string; dark: string }): CSSProperties {
  return {
    '--slice-light': color.light,
    '--slice-dark': color.dark,
  } as CSSProperties
}

/**
 * Which slice the pointer is over, found by angle rather than by the slice's
 * own shape, so the highlight holds across the gaps between slices and a
 * little past the ring's edges. Returns undefined inside the hole (keep the
 * current slice) and null well outside the ring (clear it).
 */
function sliceAtPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
  segments: ReadonlyArray<{ id: string; startAngle: number; endAngle: number }>,
): string | null | undefined {
  const rect = svg.getBoundingClientRect()
  if (rect.width === 0 || segments.length === 0) return null
  const scale = DONUT_VIEWBOX_SIZE / rect.width
  const dx = (clientX - rect.left) * scale - DONUT_CENTER
  const dy = (clientY - rect.top) * scale - DONUT_CENTER
  const r = Math.hypot(dx, dy)
  if (r < DONUT_INNER_RADIUS - 6) return undefined
  if (r > DONUT_OUTER_RADIUS + 16) return null
  const start = segments[0].startAngle
  const turn = Math.PI * 2
  const angle = start + ((((Math.atan2(dy, dx) - start) % turn) + turn) % turn)
  for (const seg of segments) {
    if (angle >= seg.startAngle && angle < seg.endAngle) return seg.id
  }
  return segments[segments.length - 1].id
}

export function ProgressDonut({
  donut,
  state,
  onRetry,
  highlightedSliceId = null,
  onActiveSliceChange,
}: ProgressDonutProps) {
  const maskId = useId().replace(/:/g, '')
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [pinnedId, setPinnedId] = useState<string | null>(null)

  const resolvedState: ProgressStatsState =
    state ?? (donut.total <= 0 || donut.slices.length === 0 ? 'empty' : 'ready')

  const segments = useMemo(
    () =>
      resolvedState === 'ready'
        ? buildDonutSegments(donut.slices.map(s => ({ id: s.id, count: s.count })))
        : [],
    [donut.slices, resolvedState],
  )

  const sliceById = useMemo(
    () => new Map(donut.slices.map(slice => [slice.id, slice])),
    [donut.slices],
  )

  // Clear stale selection if the dataset changes
  useEffect(() => {
    if (pinnedId && !sliceById.has(pinnedId)) setPinnedId(null)
    if (hoveredId && !sliceById.has(hoveredId)) setHoveredId(null)
    if (focusedId && !sliceById.has(focusedId)) setFocusedId(null)
  }, [sliceById, pinnedId, hoveredId, focusedId])

  // Clear pinned selection on Escape or click outside
  useEffect(() => {
    if (!pinnedId) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPinnedId(null)
        setHoveredId(null)
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Node ? event.target : null
      if (wrapRef.current && target && !wrapRef.current.contains(target)) {
        setPinnedId(null)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [pinnedId])

  const internalActiveId = hoveredId ?? focusedId ?? pinnedId
  const externalActiveId =
    highlightedSliceId && sliceById.has(highlightedSliceId) ? highlightedSliceId : null
  const activeId = internalActiveId ?? externalActiveId
  const activeSlice = activeId ? (sliceById.get(activeId) ?? null) : null

  useEffect(() => {
    onActiveSliceChange?.(internalActiveId)
  }, [internalActiveId, onActiveSliceChange])

  const togglePin = useCallback((id: string) => {
    setPinnedId(prev => (prev === id ? null : id))
  }, [])

  if (resolvedState === 'loading') {
    return (
      <div className="sx-donut-wrap" data-testid="donut-loading" data-donut-state="loading">
        <span className="sx-sr-only" role="status" aria-live="polite">
          Loading your progress
        </span>
        <div className="sx-donut-stage sx-donut-skeleton-ring" aria-hidden="true" />
        <div className="sx-donut-legend" aria-hidden="true">
          {[0, 1, 2, 3].map(idx => (
            <div key={idx} className="sx-donut-skeleton-row">
              <span className="sx-donut-skeleton-dot" />
              <span className="sx-donut-skeleton-label" />
              <span className="sx-donut-skeleton-pct" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (resolvedState === 'error') {
    return (
      <div
        className="sx-donut-wrap sx-donut-wrap-state"
        role="alert"
        data-testid="donut-error"
        data-donut-state="error"
      >
        <div className="sx-donut-stage" aria-hidden="true">
          <svg
            className="sx-donut-svg"
            viewBox={`0 0 ${DONUT_VIEWBOX_SIZE} ${DONUT_VIEWBOX_SIZE}`}
          >
            <circle
              className="sx-donut-empty-ring"
              cx={DONUT_CENTER}
              cy={DONUT_CENTER}
              r={MASK_RADIUS}
              fill="none"
              strokeWidth={DONUT_OUTER_RADIUS - DONUT_INNER_RADIUS}
            />
          </svg>
        </div>
        <div className="sx-donut-state-copy">
          <p className="sx-donut-state-line">Progress couldn&apos;t be loaded.</p>
          {onRetry && (
            <button
              type="button"
              className="sx-btn-outline sx-pressable sx-donut-retry-btn"
              data-testid="donut-retry-button"
              onClick={onRetry}
            >
              Try Again
            </button>
          )}
        </div>
      </div>
    )
  }

  if (resolvedState === 'empty') {
    return (
      <div
        className="sx-donut-wrap sx-donut-wrap-state"
        data-testid="donut-empty"
        data-donut-state="empty"
      >
        <div className="sx-donut-stage">
          <svg
            className="sx-donut-svg"
            viewBox={`0 0 ${DONUT_VIEWBOX_SIZE} ${DONUT_VIEWBOX_SIZE}`}
            role="img"
            aria-label="0 lessons finished"
          >
            <circle
              className="sx-donut-empty-ring"
              cx={DONUT_CENTER}
              cy={DONUT_CENTER}
              r={MASK_RADIUS}
              fill="none"
              strokeWidth={DONUT_OUTER_RADIUS - DONUT_INNER_RADIUS}
            />
          </svg>
          <div className="sx-donut-center" aria-hidden="true">
            <span className="sx-donut-center-count" data-testid="donut-center-count">
              0
            </span>
            <span className="sx-donut-center-label">lessons</span>
          </div>
        </div>
        <div className="sx-donut-state-copy">
          <p className="sx-donut-state-line" data-testid="donut-empty-message">
            Finish a lesson to see your progress here.
          </p>
        </div>
      </div>
    )
  }

  const groupWord = donut.mode === 'subject' ? 'subject' : 'course'
  const chartAriaLabel = `Lesson finishes by ${groupWord}: ${donut.total} ${
    donut.total === 1 ? 'lesson' : 'lessons'
  } finished. ${donut.slices
    .map(s => `${s.label} ${s.count}`)
    .join(', ')}.`

  return (
    <div
      ref={wrapRef}
      className="sx-donut-wrap"
      data-testid="progress-donut"
      data-donut-state="ready"
      data-donut-mode={donut.mode}
      data-active-slice={activeSlice?.id ?? ''}
    >
      <div className="sx-donut-stage">
        <svg
          className="sx-donut-svg"
          viewBox={`0 0 ${DONUT_VIEWBOX_SIZE} ${DONUT_VIEWBOX_SIZE}`}
          role="img"
          aria-label={chartAriaLabel}
          data-testid="donut-svg"
          onPointerMove={event => {
            if (event.pointerType !== 'mouse') return
            const next = sliceAtPoint(event.currentTarget, event.clientX, event.clientY, segments)
            if (next !== undefined) setHoveredId(prev => (prev === next ? prev : next))
          }}
          onPointerLeave={event => {
            if (event.pointerType === 'mouse') setHoveredId(null)
          }}
        >
          <defs>
            <mask id={`sx-donut-mask-${maskId}`}>
              <circle
                className="sx-donut-reveal-stroke"
                cx={DONUT_CENTER}
                cy={DONUT_CENTER}
                r={MASK_RADIUS}
                fill="none"
                stroke="#ffffff"
                strokeWidth={MASK_STROKE_WIDTH}
                strokeDasharray={MASK_CIRCUMFERENCE}
                transform={`rotate(-90 ${DONUT_CENTER} ${DONUT_CENTER})`}
                style={
                  {
                    '--donut-circumference': MASK_CIRCUMFERENCE,
                  } as CSSProperties
                }
              />
            </mask>
          </defs>

          <g mask={`url(#sx-donut-mask-${maskId})`}>
            {segments.map(seg => {
              const slice = sliceById.get(seg.id)
              if (!slice) return null
              const isActive = activeId === seg.id
              const isDimmed = activeId !== null && !isActive
              return (
                <path
                  key={seg.id}
                  d={seg.pathD}
                  fillRule="evenodd"
                  className={`sx-donut-segment${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}`}
                  style={sliceColorVars(slice.color)}
                  data-testid={`donut-segment-${seg.id}`}
                  data-slice-id={seg.id}
                  data-slice-count={slice.count}
                  data-slice-percentage={slice.percentage}
                  onClick={() => togglePin(seg.id)}
                />
              )
            })}
          </g>
        </svg>

        <div className="sx-donut-center" aria-live="polite" data-testid="donut-center">
          {activeSlice ? (
            <>
              <span className="sx-donut-center-count" data-testid="donut-center-count">
                {activeSlice.count}
              </span>
              <span
                className="sx-donut-center-label"
                title={activeSlice.label}
                data-testid="donut-center-label"
              >
                {activeSlice.label}
              </span>
              <span className="sx-donut-center-sub" data-testid="donut-center-sub">
                {activeSlice.count === 1 ? 'lesson' : 'lessons'}
              </span>
            </>
          ) : (
            <>
              <span className="sx-donut-center-count" data-testid="donut-center-count">
                {donut.total}
              </span>
              <span className="sx-donut-center-label" data-testid="donut-center-label">
                {donut.total === 1 ? 'lesson' : 'lessons'}
              </span>
            </>
          )}
        </div>
      </div>

      <ul className="sx-donut-legend" role="list" data-testid="donut-legend">
        {donut.slices.map(slice => {
          const isActive = activeId === slice.id
          const isDimmed = activeId !== null && !isActive
          const isPinned = pinnedId === slice.id
          return (
            <li key={slice.id} className="sx-donut-legend-item">
              <button
                type="button"
                className={`sx-donut-legend-row${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}`}
                style={sliceColorVars(slice.color)}
                aria-pressed={isPinned}
                aria-label={`${slice.label}: ${slice.count} ${
                  slice.count === 1 ? 'lesson' : 'lessons'
                } finished`}
                data-testid={`donut-legend-row-${slice.id}`}
                data-slice-id={slice.id}
                onPointerEnter={event => {
                  if (event.pointerType === 'mouse') setHoveredId(slice.id)
                }}
                onPointerLeave={event => {
                  if (event.pointerType === 'mouse') {
                    setHoveredId(prev => (prev === slice.id ? null : prev))
                  }
                }}
                onFocus={() => setFocusedId(slice.id)}
                onBlur={() => setFocusedId(prev => (prev === slice.id ? null : prev))}
                onClick={() => togglePin(slice.id)}
              >
                <span className="sx-donut-dot" aria-hidden="true" />
                <span className="sx-donut-label" title={slice.label}>
                  {slice.label}
                </span>
                <span className="sx-donut-pct" data-testid={`donut-legend-pct-${slice.id}`}>
                  {slice.count}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <Popup
        open={internalActiveId !== null}
        anchor={
          internalActiveId
            ? (wrapRef.current?.querySelector<HTMLElement>(`[data-slice-id="${internalActiveId}"]`) ?? null)
            : null
        }
        body={
          activeSlice && internalActiveId
            ? { kind: 'slice', name: activeSlice.label, total: activeSlice.count }
            : null
        }
        input={hoveredId ? 'mouse' : focusedId ? 'keyboard' : 'touch'}
        testId="donut-popup"
        onClose={() => {
          setHoveredId(null)
          setFocusedId(null)
          setPinnedId(null)
        }}
      />
    </div>
  )
}

export interface LearningStatsIslandProps {
  stats: LearningStatsSummary
  state?: ProgressStatsState
  onRetry?: () => void
  onOpenProfile?: () => void
  /** The six counts beside the ring. Home leaves them to Profile. */
  numbers?: boolean
  heading?: string
  testId?: string
  className?: string
  style?: CSSProperties
}

export function LearningStatsIsland({
  stats,
  state,
  onRetry,
  onOpenProfile,
  numbers = true,
  heading = 'Your Progress',
  testId = 'home-stats-island',
  className,
  style,
}: LearningStatsIslandProps) {
  const headingId = useId()
  const resolvedState: ProgressStatsState =
    state ?? (stats.donut.total <= 0 ? 'empty' : 'ready')

  const subtitle =
    resolvedState === 'ready'
      ? stats.donut.mode === 'subject'
        ? 'Lessons finished by subject'
        : 'Lessons finished by course'
      : 'Lessons Finished'

  const metrics = [
    { key: 'lessonsFinished', value: stats.lessonsFinished, label: 'Lessons Finished' },
    { key: 'totalLessons', value: stats.totalLessons, label: 'Total Lessons' },
    { key: 'coursesInLibrary', value: stats.coursesInLibrary, label: 'Courses' },
    { key: 'coursesInProgress', value: stats.coursesInProgress, label: 'In Progress' },
    { key: 'coursesNotStarted', value: stats.coursesNotStarted, label: 'Not Started' },
    { key: 'coursesFinished', value: stats.coursesFinished, label: 'Courses Finished' },
  ] as const

  return (
    <Island
      className={className ? `sx-stats-island ${className}` : 'sx-stats-island'}
      style={style}
      aria-labelledby={headingId}
      data-testid={testId}
      data-stats-state={resolvedState}
    >
      <IslandHeader
        title={heading}
        titleId={headingId}
        subtitle={subtitle}
        subtitleTestId={`${testId}-subtitle`}
        action={
          onOpenProfile ? (
            <a
              href="#/profile"
              className="sx-home-see-all sx-pressable"
              aria-label="Open Profile"
              data-testid={`${testId}-profile-link`}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onOpenProfile()
              }}
            >
              Profile
            </a>
          ) : undefined
        }
      />

      <div className="sx-stats-grid" data-testid={`${testId}-grid`}>
        <div className="sx-stats-donut-col">
          <ProgressDonut donut={stats.donut} state={resolvedState} onRetry={onRetry} />
        </div>

        {numbers && (
          <div className="sx-stats-metrics-col" data-testid={`${testId}-metrics`}>
            {resolvedState === 'loading' ? (
              <div className="sx-stats-metrics-grid" aria-hidden="true">
                {metrics.map(item => (
                  <div key={item.key} className="sx-stats-metric-cell">
                    <span className="sx-stats-skeleton-num" />
                    <span className="sx-stats-skeleton-lbl" />
                  </div>
                ))}
              </div>
            ) : (
              <dl className="sx-stats-metrics-grid">
                {metrics.map(item => (
                  <div
                    key={item.key}
                    className="sx-stats-metric-cell"
                    data-testid={`stat-cell-${item.key}`}
                  >
                    <dd className="sx-stats-metric-value" data-testid={`stat-value-${item.key}`}>
                      {item.value}
                    </dd>
                    <dt className="sx-stats-metric-label">{item.label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
      </div>
    </Island>
  )
}
