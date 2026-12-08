import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Flame } from 'lucide-react'
import type { CourseCoverHue } from '../library/libraryModel'
import { Island } from '../ui/island'

/*
 * Home tile details: the lessons of the lead course as a row of steps,
 * and the days in a row tile with a 7-day breakdown and count roll. The tile
 * keeps to the neutral look (rule 1): no colour, the accent only for focus.
 */

const STEP_LIMIT = 14

/**
 * The lessons of a course as a row of steps: finished steps filled in the
 * course color, the next one half filled. Long courses draw one continuous
 * bar instead, so the steps never shrink to slivers.
 */
export function LessonSteps({
  total,
  done,
  hue,
  animate = false,
}: {
  total: number
  done: number
  hue: CourseCoverHue
  animate?: boolean
}) {
  if (total <= 0) return null
  const finished = Math.max(0, Math.min(done, total))
  const style = { ['--step-ink' as string]: `var(--sx-cov-${hue}-ln)` }

  if (total > STEP_LIMIT) {
    return (
      <span
        className="sx-lesson-steps is-bar"
        style={style}
        aria-hidden="true"
        data-testid="home-lesson-steps"
      >
        <span
          className="sx-lesson-step-fill"
          style={{ transform: `scaleX(${finished / total})` }}
        />
      </span>
    )
  }

  return (
    <span
      className="sx-lesson-steps"
      style={style}
      aria-hidden="true"
      data-testid="home-lesson-steps"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={
            i < finished
              ? `sx-lesson-step is-done${animate ? ' is-animating' : ''}`
              : i === finished
                ? 'sx-lesson-step is-next'
                : 'sx-lesson-step'
          }
          style={{ ['--i' as string]: i }}
        />
      ))}
    </span>
  )
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_MS = 86_400_000

export interface StreakTileProps {
  current: number
  best: number
  weekCounts: number[]
  todayUtcMs: number | null
  className?: string
  style?: CSSProperties
}

/** Rebuilt interactive Streak tile: count roll, 7 interactive day buttons, instant detail readout. */
export function StreakTile({
  current,
  best,
  weekCounts,
  todayUtcMs,
  className,
  style,
}: StreakTileProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [rolling, setRolling] = useState(false)
  const prevCurrentRef = useRef(current)

  useEffect(() => {
    if (prevCurrentRef.current !== current) {
      prevCurrentRef.current = current
      setRolling(true)
      const timer = window.setTimeout(() => setRolling(false), 620)
      return () => window.clearTimeout(timer)
    }
  }, [current])

  const unit = current === 1 ? 'day' : 'days'
  const lit = current > 0
  const todayCount = weekCounts[6] ?? 0

  const activeIdx = hoveredIdx ?? focusedIdx ?? selectedIdx

  const detailText = (() => {
    if (activeIdx !== null) {
      const count = weekCounts[activeIdx] ?? 0
      const dayIdx =
        todayUtcMs === null ? null : new Date(todayUtcMs - (6 - activeIdx) * DAY_MS).getUTCDay()
      const dayLabel = dayIdx === null ? (activeIdx === 6 ? 'Today' : `Day ${activeIdx + 1}`) : DAY_SHORT[dayIdx]!
      return `${dayLabel}: ${count} ${count === 1 ? 'lesson' : 'lessons'}`
    }
    if (todayCount > 0) return 'Active today'
    if (current === 0) return 'Finish 1 lesson to start counting'
    return 'Finish 1 lesson today to keep it going'
  })()

  const tileClass = ['sx-home-streak', className ?? ''].filter(Boolean).join(' ')

  return (
    <Island
      className={tileClass}
      style={style}
      data-lit={lit || undefined}
      aria-label={`${current} ${unit} in a row. Best ${best}.`}
      data-testid="home-streak"
    >
      <div className="sx-home-streak-top">
        <div className="sx-home-streak-head">
          <span className="sx-home-streak-spark" aria-hidden="true">
            <Flame size={16} strokeWidth={2.2} />
          </span>
          <span className="sx-home-streak-title">Days in a row</span>
        </div>
        <p className="sx-home-streak-value">
          <span
            key={current}
            className={`sx-home-streak-num${rolling ? ' is-rolling' : ''}`}
            data-testid="home-streak-count"
          >
            {current}
          </span>
          <span className="sx-home-streak-unit">
            {unit}
            <span className="sx-home-streak-unit-tail"> in a row</span>
          </span>
        </p>
        <span className="sx-home-streak-best" data-testid="home-streak-best">
          Best {best}
        </span>
      </div>

      <p
        className="sx-home-streak-detail"
        data-testid="home-streak-detail"
        data-active={activeIdx !== null || undefined}
        aria-live="polite"
      >
        {detailText}
      </p>

      <div className="sx-home-streak-week" role="group" aria-label="Last 7 days">
        {weekCounts.map((count, i) => {
          const active = count > 0
          const isToday = i === 6
          const isSelected = selectedIdx === i
          const dayIdx =
            todayUtcMs === null ? null : new Date(todayUtcMs - (6 - i) * DAY_MS).getUTCDay()
          const fullName = dayIdx === null ? (isToday ? 'Today' : `Day ${i + 1}`) : isToday ? `Today (${DAY_NAMES[dayIdx]})` : DAY_NAMES[dayIdx]!
          const letter = dayIdx === null ? '' : DAY_LETTERS[dayIdx]!
          const buttonAria = `${fullName}: ${count} ${count === 1 ? 'lesson' : 'lessons'}`

          return (
            <button
              key={i}
              type="button"
              className="sx-home-streak-day-btn"
              data-active={active || undefined}
              data-today={isToday || undefined}
              data-selected={isSelected || undefined}
              aria-pressed={isSelected}
              aria-label={buttonAria}
              data-testid={`home-streak-day-${i}`}
              style={{ ['--day-i' as string]: i } as CSSProperties}
              onPointerEnter={event => {
                if (event.pointerType === 'mouse') setHoveredIdx(i)
              }}
              onPointerLeave={event => {
                if (event.pointerType === 'mouse') {
                  setHoveredIdx(prev => (prev === i ? null : prev))
                }
              }}
              onFocus={() => setFocusedIdx(i)}
              onBlur={() => setFocusedIdx(prev => (prev === i ? null : prev))}
              onClick={() => setSelectedIdx(prev => (prev === i ? null : i))}
            >
              <span className="sx-home-streak-day-mark" aria-hidden="true" />
              <span className="sx-home-streak-day-letter" aria-hidden="true">
                {letter}
              </span>
            </button>
          )
        })}
      </div>
    </Island>
  )
}

export function StreakTileSkeleton() {
  return (
    <Island className="sx-home-streak sx-home-streak-skeleton" aria-hidden="true">
      <div className="sx-home-streak-skel-head">
        <span className="sx-home-skeleton-bar sx-home-streak-skel-label" />
        <span className="sx-home-skeleton-bar sx-home-streak-skel-best" />
      </div>
      <div className="sx-home-skeleton-bar sx-home-streak-skel-count" />
      <div className="sx-home-streak-week">
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="sx-home-streak-skel-day">
            <span className="sx-home-streak-skel-sq" />
          </div>
        ))}
      </div>
    </Island>
  )
}
