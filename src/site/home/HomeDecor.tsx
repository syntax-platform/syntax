import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronRight, Flame } from 'lucide-react'
import type { CourseCoverHue } from '../library/libraryModel'
import { Island } from '../ui/island'

/*
 * Home tile details: the lessons of the lead course as a row of steps,
 * and the days in a row tile (the week as a chain of marks, a day list on
 * hover or tap, a count roll). Neutral look (rule 1): the flame is the one
 * mark that carries the accent.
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
const DAY_LIST_LIMIT = 3

export interface StreakDayLesson {
  id: string
  title: string
  course: string | null
}

export interface StreakTileDay {
  utcMs: number
  lessons: StreakDayLesson[]
}

export interface StreakTileProps {
  current: number
  best: number
  /** The last seven days, oldest first, today last. */
  week: StreakTileDay[]
  todayUtcMs: number | null
  /** The next lesson, for "Start today" when nothing is counted yet. */
  nextLesson?: { title: string; onOpen: () => void } | null
  className?: string
  style?: CSSProperties
}

function lessonsWord(count: number): string {
  return count === 1 ? 'lesson' : 'lessons'
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Days in a row (owner, 2026-12-08 night: "not very interactive and still
 * looks pretty bad"). The week reads as seven round marks; finished days in a
 * row join into one run, like a chain. Today carries the flame. Hover, focus
 * or tap a day to see what was finished on it. When today is already counted
 * the run fills in and today's mark pops once as the tile comes into view.
 * Colour: only the flame, the tile's mark, carries the accent (rule 1).
 */
export function StreakTile({
  current,
  best,
  week,
  todayUtcMs,
  nextLesson = null,
  className,
  style,
}: StreakTileProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [rolling, setRolling] = useState(false)
  const prevCurrentRef = useRef(current)
  const tileRef = useRef<HTMLDivElement>(null)
  const days0 = week.length === 7 ? week : null
  const todayDoneAtMount = (days0?.[6]?.lessons.length ?? 0) > 0
  // 'pending' holds the start pose from the very first frame (so the tile
  // never shows its final state and then snaps back), 'run' plays it once
  // the tile is seen, 'idle' is the still final state.
  const [celebrate, setCelebrate] = useState<'idle' | 'pending' | 'run'>(() =>
    todayDoneAtMount && !readReducedMotion() ? 'pending' : 'idle',
  )
  const celebratedRef = useRef(false)

  const days = week.length === 7 ? week : Array.from({ length: 7 }, (_, i) => week[i] ?? { utcMs: NaN, lessons: [] })
  const counts = days.map(day => day.lessons.length)
  const todayCount = counts[6] ?? 0
  const todayDone = todayCount > 0
  const neverStarted = best === 0 && current === 0

  useEffect(() => {
    if (prevCurrentRef.current !== current) {
      prevCurrentRef.current = current
      setRolling(true)
      const timer = window.setTimeout(() => setRolling(false), 620)
      return () => window.clearTimeout(timer)
    }
  }, [current])

  // Today already counted: play the run fill and today's pop once, when the
  // tile is first seen (not while it is off screen).
  useEffect(() => {
    if (celebrate !== 'pending' || celebratedRef.current) return
    const el = tileRef.current
    const start = () => {
      if (celebratedRef.current) return
      celebratedRef.current = true
      setCelebrate('run')
    }
    if (!el || typeof IntersectionObserver === 'undefined') {
      start()
      return
    }
    const io = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        start()
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  }, [celebrate])

  useEffect(() => {
    if (celebrate !== 'run') return
    const timer = window.setTimeout(() => setCelebrate('idle'), 1400)
    return () => window.clearTimeout(timer)
  }, [celebrate])

  const unit = current === 1 ? 'day' : 'days'
  const lit = current > 0
  const activeIdx = hoveredIdx ?? focusedIdx ?? selectedIdx

  const dayIndex = (i: number): number | null => {
    const ms = days[i]?.utcMs
    if (typeof ms === 'number' && Number.isFinite(ms)) return new Date(ms).getUTCDay()
    if (todayUtcMs === null) return null
    return new Date(todayUtcMs - (6 - i) * 86_400_000).getUTCDay()
  }
  const dayName = (i: number, short: boolean): string => {
    const idx = dayIndex(i)
    if (i === 6) return 'Today'
    if (i === 5) return 'Yesterday'
    if (idx === null) return `Day ${i + 1}`
    return short ? DAY_SHORT[idx]! : DAY_NAMES[idx]!
  }

  const statusText = (() => {
    if (todayDone) return `Today counted, ${todayCount} ${lessonsWord(todayCount)}`
    if (current > 0) return `Finish a lesson today to make it ${current + 1}`
    if (neverStarted) return 'Finish 1 lesson to start counting'
    return 'Finish a lesson today to start a new run'
  })()

  const detailText =
    activeIdx !== null
      ? `${dayName(activeIdx, true)}: ${counts[activeIdx] ?? 0} ${lessonsWord(counts[activeIdx] ?? 0)}`
      : statusText

  const tileClass = ['sx-home-streak', className ?? ''].filter(Boolean).join(' ')
  const activeDay = activeIdx !== null ? days[activeIdx] : null
  const activeLessons = activeDay?.lessons ?? []

  return (
    <Island
      className={tileClass}
      style={style}
      data-lit={lit || undefined}
      data-today-done={todayDone || undefined}
      data-celebrate={celebrate === 'idle' ? undefined : celebrate}
      data-empty={neverStarted || undefined}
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
        {best > 0 && (
          <span className="sx-home-streak-best" data-testid="home-streak-best">
            Best {best}
          </span>
        )}
        {neverStarted ? (
          <div className="sx-home-streak-start" data-testid="home-streak-start">
            <p className="sx-home-streak-start-title">Start today</p>
            {nextLesson && (
              <button
                type="button"
                className="sx-home-streak-start-link"
                data-testid="home-streak-start-lesson"
                onClick={nextLesson.onOpen}
              >
                <span className="sx-home-streak-start-lesson">{nextLesson.title}</span>
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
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
        )}
      </div>

      <div className="sx-home-streak-week-wrap" ref={tileRef}>
        {activeDay && (
          <div
            className="sx-home-streak-pop"
            role="tooltip"
            id="home-streak-pop"
            data-testid="home-streak-pop"
            style={{ ['--pop-i' as string]: activeIdx } as CSSProperties}
          >
            <p className="sx-home-streak-pop-day">
              {activeIdx === 6 || activeIdx === 5
                ? dayName(activeIdx!, false)
                : (() => {
                    const idx = dayIndex(activeIdx!)
                    return idx === null ? dayName(activeIdx!, false) : DAY_NAMES[idx]!
                  })()}
            </p>
            {activeLessons.length === 0 ? (
              <p className="sx-home-streak-pop-none">
                {activeIdx === 6 ? 'Nothing finished yet' : 'Nothing finished'}
              </p>
            ) : (
              <ul className="sx-home-streak-pop-list">
                {activeLessons.slice(0, DAY_LIST_LIMIT).map(lesson => (
                  <li key={lesson.id} className="sx-home-streak-pop-item">
                    <span className="sx-home-streak-pop-lesson">{lesson.title}</span>
                    {lesson.course && (
                      <span className="sx-home-streak-pop-course">{lesson.course}</span>
                    )}
                  </li>
                ))}
                {activeLessons.length > DAY_LIST_LIMIT && (
                  <li className="sx-home-streak-pop-more">
                    and {activeLessons.length - DAY_LIST_LIMIT} more
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        <div className="sx-home-streak-week" role="group" aria-label="Last 7 days">
          {days.map((day, i) => {
            const count = counts[i] ?? 0
            const active = count > 0
            const isToday = i === 6
            const isSelected = selectedIdx === i
            const joinLeft = active && i > 0 && (counts[i - 1] ?? 0) > 0
            const joinRight = active && i < 6 && (counts[i + 1] ?? 0) > 0
            const idx = dayIndex(i)
            const fullName =
              idx === null ? dayName(i, false) : isToday ? `Today (${DAY_NAMES[idx]})` : DAY_NAMES[idx]!
            const letter = idx === null ? '' : DAY_LETTERS[idx]!
            const buttonAria = `${fullName}: ${count} ${lessonsWord(count)}`

            return (
              <button
                key={i}
                type="button"
                className="sx-home-streak-day-btn"
                data-active={active || undefined}
                data-today={isToday || undefined}
                data-selected={isSelected || undefined}
                data-join-left={joinLeft || undefined}
                data-join-right={joinRight || undefined}
                aria-pressed={isSelected}
                aria-label={buttonAria}
                aria-describedby={activeIdx === i ? 'home-streak-pop' : undefined}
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
                onKeyDown={event => {
                  if (event.key === 'Escape') {
                    setSelectedIdx(null)
                    setFocusedIdx(null)
                  }
                }}
                onClick={() => setSelectedIdx(prev => (prev === i ? null : i))}
              >
                <span className="sx-home-streak-day-slot" aria-hidden="true">
                  <span className="sx-home-streak-day-join" />
                  <span className="sx-home-streak-day-mark">
                    {isToday && active ? (
                      <Flame size={13} strokeWidth={2.4} />
                    ) : active ? (
                      <Check size={12} strokeWidth={3} />
                    ) : null}
                  </span>
                </span>
                <span className="sx-home-streak-day-letter" aria-hidden="true">
                  {letter}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <p
        className="sx-home-streak-detail"
        data-testid="home-streak-detail"
        data-active={activeIdx !== null || undefined}
        aria-live="polite"
      >
        {detailText}
      </p>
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
