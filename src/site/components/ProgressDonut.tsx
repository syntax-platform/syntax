import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import type { DonutSliceData, LearningDonutData, SubjectProgress } from '../courses/stats'
import {
  DONUT_CENTER,
  DONUT_INNER_RADIUS,
  DONUT_OUTER_RADIUS,
  DONUT_VIEWBOX_SIZE,
  buildDonutSegments,
} from './donutGeometry'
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
  /**
   * Every subject with its lessons in all. When given, pressing the middle of the ring shows every
   * lesson: each subject's finished part, then the part still to do, pale.
   */
  everything?: readonly SubjectProgress[]
  /**
   * Every lesson in the courses this person added. When given, the middle of the ring at rest shows
   * the share of them finished. The percent lives in the middle and the lessons in the list.
   */
  lessonsInAll?: number
}

/** The share of every lesson that is finished, in whole percent, never 0 once one is finished. */
function finishedShare(done: number, all: number): number {
  const share = Math.floor((done / all) * 100)
  return done > 0 ? Math.max(1, share) : 0
}

/** The part of a subject still to do, when the ring shows every lesson. */
const LEFT = ':left'
const sliceOf = (segmentId: string) => (segmentId.endsWith(LEFT) ? segmentId.slice(0, -LEFT.length) : segmentId)

type Row = DonutSliceData & { total?: number }

/** The share of the ring's width the words in its middle may use: the hole, less a little room. */
const WORDS_SHARE = 0.5
/** The ring grows to fit its longest name, up to this much larger than the page asks for. */
const MOST_GROWTH = 1.3

/** How wide a name is at its widest line, set on at most two lines broken between words. */
function widestLine(label: string, measure: (text: string) => number): number {
  const words = label.split(' ')
  let best = measure(label)
  for (let i = 1; i < words.length; i++) {
    best = Math.min(best, Math.max(measure(words.slice(0, i).join(' ')), measure(words.slice(i).join(' '))))
  }
  return best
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
  everything,
  lessonsInAll = 0,
}: ProgressDonutProps) {
  const maskId = useId().replace(/:/g, '')
  const wrapRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const allLessons = everything?.reduce((sum, s) => sum + s.total, 0) ?? 0
  const all = showAll && allLessons > 0

  const resolvedState: ProgressStatsState = all
    ? 'ready'
    : (state ?? (donut.total <= 0 || donut.slices.length === 0 ? 'empty' : 'ready'))

  const rows = useMemo<readonly Row[]>(
    () =>
      all && everything
        ? everything.map(s => ({ id: s.id, label: s.label, count: s.done, total: s.total, percentage: 0, color: s.color }))
        : donut.slices,
    [all, everything, donut.slices],
  )

  const segments = useMemo(
    () =>
      resolvedState !== 'ready'
        ? []
        : buildDonutSegments(
            all
              ? rows.flatMap(r => [{ id: r.id, count: r.count }, { id: r.id + LEFT, count: (r.total ?? 0) - r.count }])
              : rows.map(r => ({ id: r.id, count: r.count })),
          ),
    [rows, all, resolvedState],
  )

  const sliceById = useMemo(() => new Map(rows.map(row => [row.id, row])), [rows])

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

  // A pointer or the keyboard resting on a slice only hints at it. Pressing it selects it: then the
  // middle names it and the others step back a little (owner, 2026-12-13). A selection holds
  // wherever the pointer goes, until it is pressed again, a press lands elsewhere, or Escape: while
  // one is selected nothing else hints, and the page is told only about the selection.
  const externalHintId =
    highlightedSliceId && sliceById.has(highlightedSliceId) ? highlightedSliceId : null
  const activeId = pinnedId
  const activeSlice = activeId ? (sliceById.get(activeId) ?? null) : null
  const hintId = activeId ? null : (hoveredId ?? focusedId ?? externalHintId)
  const reportedId = pinnedId ?? hoveredId ?? focusedId

  useEffect(() => {
    onActiveSliceChange?.(reportedId)
  }, [reportedId, onActiveSliceChange])

  // The ring is as large as its longest name needs, between the size the page gives it and a set
  // limit. A name too long even then is shortened with an ellipsis on purpose, and said so.
  const longest = useMemo(
    () => rows.reduce((a, r) => (r.label.length > a.length ? r.label : a), ''),
    [rows],
  )
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof document === 'undefined') return
    const fit = () => {
      stage.style.removeProperty('width')
      stage.style.removeProperty('height')
      stage.style.removeProperty('flex-basis')
      const base = stage.getBoundingClientRect().width
      const label = stage.querySelector<HTMLElement>('.sx-donut-center-label')
      const context = document.createElement('canvas').getContext('2d')
      if (!base || !label || !context || !longest) return
      context.font = getComputedStyle(label).font
      const needed = Math.ceil(widestLine(longest, text => context.measureText(text).width) / WORDS_SHARE)
      if (needed <= base) return
      const size = Math.min(needed, Math.floor(base * MOST_GROWTH))
      if (needed > size && import.meta.env.DEV) {
        console.warn(`[ProgressDonut] "${longest}" needs a ${needed}px ring; the limit here is ${size}px, so it is shortened.`)
      }
      stage.style.width = `${size}px`
      stage.style.height = `${size}px`
      stage.style.flexBasis = `${size}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [longest, resolvedState])

  const togglePin = useCallback((id: string) => {
    setPinnedId(prev => (prev === id ? null : id))
  }, [])

  // The middle of the ring: press it to show every lesson, and again for those finished.
  const allButton = everything && allLessons > 0 ? (
    <button
      type="button"
      className="sx-donut-hole sx-pressable"
      aria-pressed={all}
      aria-label={all ? 'Show lessons finished only' : 'Show every lesson, finished and not'}
      data-testid="donut-show-all"
      onClick={() => {
        setShowAll(on => !on)
        setPinnedId(null)
      }}
    />
  ) : null

  if (resolvedState === 'loading') {
    return (
      <div className="sx-donut-wrap" data-testid="donut-loading" data-donut-state="loading">
        <span className="sx-sr-only" role="status" aria-live="polite">
          Loading your progress
        </span>
        <div ref={stageRef} className="sx-donut-stage sx-donut-skeleton-ring" aria-hidden="true" />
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
          {allButton}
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
      <div ref={stageRef} className="sx-donut-stage">
        <svg
          className="sx-donut-svg"
          viewBox={`0 0 ${DONUT_VIEWBOX_SIZE} ${DONUT_VIEWBOX_SIZE}`}
          role="img"
          aria-label={chartAriaLabel}
          data-testid="donut-svg"
          onPointerMove={event => {
            if (event.pointerType !== 'mouse') return
            const hit = sliceAtPoint(event.currentTarget, event.clientX, event.clientY, segments)
            if (hit === undefined) return
            const next = hit === null ? null : sliceOf(hit)
            setHoveredId(prev => (prev === next ? prev : next))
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
              const id = sliceOf(seg.id)
              const slice = sliceById.get(id)
              if (!slice) return null
              const isActive = activeId === id
              const isDimmed = activeId !== null && !isActive
              const isHint = hintId === id && !isActive
              return (
                <path
                  key={seg.id}
                  d={seg.pathD}
                  fillRule="evenodd"
                  className={`sx-donut-segment${id !== seg.id ? ' is-left' : ''}${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}${isHint ? ' is-hint' : ''}`}
                  style={sliceColorVars(slice.color)}
                  data-testid={`donut-segment-${seg.id}`}
                  data-slice-id={id}
                  data-slice-count={slice.count}
                  data-slice-percentage={slice.percentage}
                  onClick={() => togglePin(id)}
                />
              )
            })}
          </g>
        </svg>

        <div className="sx-donut-center" aria-live="polite" data-testid="donut-center">
          {activeSlice ? (
            <>
              <span className="sx-donut-center-count" data-testid="donut-center-count">
                {all ? activeSlice.count : `${activeSlice.percentage}%`}
              </span>
              <span
                className="sx-donut-center-label"
                title={activeSlice.label}
                data-testid="donut-center-label"
              >
                {activeSlice.label}
              </span>
              {all && (
                <span className="sx-donut-center-sub" data-testid="donut-center-sub">
                  of {activeSlice.total}
                </span>
              )}
            </>
          ) : lessonsInAll > 0 && !all ? (
            <>
              <span className="sx-donut-center-count" data-testid="donut-center-count">
                {finishedShare(donut.total, lessonsInAll)}%
              </span>
              <span className="sx-donut-center-label" data-testid="donut-center-label">
                Finished
              </span>
            </>
          ) : (
            <>
              <span className="sx-donut-center-count" data-testid="donut-center-count">
                {donut.total}
              </span>
              <span className="sx-donut-center-label" data-testid="donut-center-label">
                {all ? `of ${allLessons}` : donut.total === 1 ? 'lesson' : 'lessons'}
              </span>
            </>
          )}
        </div>
        {allButton}
      </div>

      <ul className="sx-donut-legend" role="list" data-testid="donut-legend">
        {rows.map(slice => {
          const isActive = activeId === slice.id
          const isDimmed = activeId !== null && !isActive
          const isPinned = pinnedId === slice.id
          const isHint = hintId === slice.id && !isActive
          return (
            <li key={slice.id} className="sx-donut-legend-item">
              <button
                type="button"
                className={`sx-donut-legend-row${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}${isHint ? ' is-hint' : ''}`}
                style={sliceColorVars(slice.color)}
                aria-pressed={isPinned}
                aria-label={`${slice.label}: ${slice.count} ${slice.count === 1 ? 'lesson' : 'lessons'} finished${
                  all ? ` of ${slice.total}` : `, ${slice.percentage}% of all you finished`
                }`}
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
                onFocus={event => {
                  // Only the keyboard's focus hints. A press focuses the row too, and must not
                  // keep its subject lit after a second press has cleared it.
                  if (event.currentTarget.matches(':focus-visible')) setFocusedId(slice.id)
                }}
                onBlur={() => setFocusedId(prev => (prev === slice.id ? null : prev))}
                onClick={() => togglePin(slice.id)}
              >
                <span className="sx-donut-dot" aria-hidden="true" />
                <span className="sx-donut-label" title={slice.label}>
                  {slice.label}
                </span>
                <span className="sx-donut-lessons" data-testid={`donut-legend-lessons-${slice.id}`}>
                  {slice.count}
                  {all ? (
                    <small>/{slice.total}</small>
                  ) : (
                    <small className="sx-donut-unit">{slice.count === 1 ? ' lesson' : ' lessons'}</small>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
