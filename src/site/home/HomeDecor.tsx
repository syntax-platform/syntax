import type { CourseCoverHue } from '../library/libraryModel'

/*
 * Home tile details: the lessons of the lead course as a row of steps.
 * The days in a row tile lives in DaysTile.tsx.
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
