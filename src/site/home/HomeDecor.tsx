import type { CSSProperties } from 'react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { coursePatternUrl } from '../course/coursePattern'
import type { CourseCoverHue } from '../library/libraryModel'

/*
 * Home tile details: a course's colour and ground, and the lessons of a course as a row of steps.
 */

/** The course's colour in each theme, for everything inside one course's tile. */
export function courseColorVars(hue: CourseCoverHue): CSSProperties {
  const color = COURSE_HUE_LINE_COLORS[hue]
  return { '--course-l': color.light, '--course-d': color.dark } as CSSProperties
}

/** The course's colour as a wall and a floor, lit behind its object, its pattern faint on the wall. */
export function CourseGround({ courseId }: { courseId: string }) {
  const pattern = coursePatternUrl(courseId)
  return (
    <span
      className="sx-course-ground"
      style={pattern ? ({ '--pattern': pattern } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  )
}

const STEP_LIMIT = 14

/**
 * The lessons of a course as a row of steps: finished steps filled, the next
 * one half filled. Long courses draw one continuous bar instead, so the steps
 * never shrink to slivers. The colour is the tile's: `--step-ink`, and
 * `--step-rest` for steps still to do.
 */
export function LessonSteps({
  total,
  done,
  animate = false,
}: {
  total: number
  done: number
  animate?: boolean
}) {
  if (total <= 0) return null
  const finished = Math.max(0, Math.min(done, total))

  if (total > STEP_LIMIT) {
    return (
      <span
        className="sx-lesson-steps is-bar"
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
