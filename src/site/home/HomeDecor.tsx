import { useEffect, useRef, type ReactNode } from 'react'
import { annotate } from 'rough-notation'
import { Flame } from 'lucide-react'
import type { CourseCoverHue } from '../library/libraryModel'

/*
 * The small hand-made touches on Home: a hand-drawn underline under the
 * greeting (drawn by rough-notation), the lessons of the lead course as a row
 * of steps, and the streak with this week's days.
 */

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
}

/**
 * Wraps text in a hand-drawn underline. The stroke color comes from CSS
 * (`.sx-rough-mark .rough-annotation path`), so it follows the color mode.
 */
export function RoughUnderline({ children, delay = 250 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof el.getBoundingClientRect !== 'function') return
    let annotation: ReturnType<typeof annotate> | null = null
    const timer = window.setTimeout(() => {
      try {
        annotation = annotate(el, {
          type: 'underline',
          multiline: true,
          color: 'currentColor',
          strokeWidth: 3,
          padding: [0, 2],
          iterations: 1,
          animate: !prefersReducedMotion(),
          animationDuration: 650,
        })
        annotation.show()
      } catch {
        // Drawing is decoration only; Home is complete without it.
      }
    }, delay)
    return () => {
      window.clearTimeout(timer)
      annotation?.remove()
    }
  }, [delay])

  return (
    <span ref={ref} className="sx-rough-mark">
      {children}
    </span>
  )
}

const STEP_LIMIT = 14

/**
 * The lessons of a course as a row of steps: finished steps filled in the
 * course color, the next one half filled. Long courses draw one continuous
 * bar instead, so the steps never shrink to slivers.
 */
export function LessonSteps({ total, done, hue }: { total: number; done: number; hue: CourseCoverHue }) {
  if (total <= 0) return null
  const finished = Math.max(0, Math.min(done, total))
  const style = { ['--step-ink' as string]: `var(--sx-cov-${hue}-ln)` }

  if (total > STEP_LIMIT) {
    return (
      <span className="sx-lesson-steps is-bar" style={style} aria-hidden="true" data-testid="home-lesson-steps">
        <span className="sx-lesson-step-fill" style={{ transform: `scaleX(${finished / total})` }} />
      </span>
    )
  }

  return (
    <span className="sx-lesson-steps" style={style} aria-hidden="true" data-testid="home-lesson-steps">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={i < finished ? 'sx-lesson-step is-done' : i === finished ? 'sx-lesson-step is-next' : 'sx-lesson-step'}
          style={{ ['--i' as string]: i }}
        />
      ))}
    </span>
  )
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_MS = 86_400_000

/** The streak: how many days in a row, the best run, and the last seven days. */
export function StreakTile({
  current,
  best,
  week,
  todayUtcMs,
}: {
  current: number
  best: number
  week: boolean[]
  todayUtcMs: number | null
}) {
  const unit = current === 1 ? 'day' : 'days'
  const lit = current > 0
  return (
    <section
      className="sx-island sx-home-streak"
      data-lit={lit || undefined}
      aria-label={`Streak: ${current} ${unit} in a row. Best ${best}.`}
      data-testid="home-streak"
    >
      <div className="sx-home-streak-head">
        <span className="sx-home-streak-flame" aria-hidden="true">
          <Flame size={16} strokeWidth={2.2} />
        </span>
        <span className="sx-home-streak-title">Streak</span>
      </div>
      <p className="sx-home-streak-value">
        <span className="sx-home-streak-num">{current}</span>
        <span className="sx-home-streak-unit">{unit}</span>
      </p>
      <ol className="sx-home-streak-week" aria-hidden="true">
        {week.map((active, i) => {
          const day = todayUtcMs === null ? null : new Date(todayUtcMs - (6 - i) * DAY_MS).getUTCDay()
          return (
            <li
              key={i}
              className={active ? 'is-active' : undefined}
              data-today={i === 6 || undefined}
              title={day === null ? undefined : `${i === 6 ? 'Today' : DAY_NAMES[day]}${active ? ': learned' : ''}`}
            >
              <span className="sx-home-streak-day-mark" />
              <span className="sx-home-streak-day-letter">{day === null ? '' : DAY_LETTERS[day]}</span>
            </li>
          )
        })}
      </ol>
      {best > current && <p className="sx-home-streak-best">Best {best}</p>}
    </section>
  )
}
