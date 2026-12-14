import type { CSSProperties, KeyboardEvent, MouseEvent, Ref } from 'react'
import { Plus } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../../components/CourseCover'
import { COURSE_HUE_LINE_COLORS } from '../../components/courseColors'
import { coursePatternUrl } from '../../course/coursePattern'
import { CourseObject, hasCourseObject } from '../../course/pictures'
import type { CourseCoverHue } from '../../library/libraryModel'
import { Part, Slot } from '../../slots/Part'
import { PressFace, PressName } from '../key'
import './courseTile.css'

/*
 * One course as a raised tile in its own colour, the same on Home and in the Library
 * (plan/blueprints/course-tile.md), and the quiet plus tile that ends a row of them.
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

/**
 * A tile is a link, so the browser follows it on Enter. A plain click and Space open it in the page instead;
 * a click with a modifier key is left to the browser, so a new tab still works.
 */
function openOnPlainClick(onOpen: () => void, canOpen: boolean) {
  return {
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (!canOpen) {
        event.preventDefault()
        return
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      onOpen()
    },
    onKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => {
      if (event.key !== ' ') return
      event.preventDefault()
      if (canOpen) onOpen()
    },
  }
}

export interface CourseTileProps {
  course: CourseCoverCourse
  /** Where the tile goes. Left out when the course cannot be opened. */
  href?: string
  onOpen: () => void
  /** The one quiet line under the name. */
  line: string
  ariaLabel: string
  testId?: string
  /** Mutes the cover of a course that has no object and needs a connection. */
  isOffline?: boolean
  justAdded?: boolean
  showBadgeSlot?: boolean
  ref?: Ref<HTMLAnchorElement>
}

export function CourseTile({
  course,
  href,
  onOpen,
  line,
  ariaLabel,
  testId,
  isOffline = false,
  justAdded = false,
  showBadgeSlot = false,
  ref,
}: CourseTileProps) {
  const canOpen = Boolean(href)
  const finished = course.totalLessons > 0 && course.completedLessons >= course.totalLessons
  const inProgress = !finished && (course.completedLessons > 0 || course.hasOpenedLesson)

  return (
    <Part id="ui.card@1" model={{ courseId: course.id, disabled: !canOpen }}>
      <PressFace
        ref={ref}
        href={href}
        className={`sx-course-tile${justAdded ? ' is-just-added' : ''}`}
        style={courseColorVars(course.hue)}
        aria-label={ariaLabel}
        aria-disabled={!canOpen || undefined}
        tabIndex={canOpen ? undefined : -1}
        data-course-id={course.id}
        data-testid={testId}
        {...openOnPlainClick(onOpen, canOpen)}
      >
        <span className="sx-course-tile-art">
          <CourseGround courseId={course.id} />
          {hasCourseObject(course.id) ? (
            <CourseObject courseId={course.id} className="sx-course-tile-object" />
          ) : (
            <span className="sx-course-tile-cover">
              <CourseCover course={course} isOffline={isOffline} size="card" showBadgeSlot={false} showProgressLine={false} />
            </span>
          )}
        </span>
        {showBadgeSlot && (
          <span className="sx-course-tile-badge">
            <Slot id="library.card.badge@1" model={{ course }} />
          </span>
        )}
        {finished && (
          <span className="sx-course-tile-done" aria-hidden="true" data-testid="course-done-tick">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
        )}
        <span className="sx-course-tile-words">
          <span className="sx-course-tile-name"><PressName>{course.name}</PressName></span>
          <span className="sx-course-tile-line">{line}</span>
          {inProgress && <LessonSteps total={course.totalLessons} done={course.completedLessons} />}
        </span>
      </PressFace>
    </Part>
  )
}

export interface PlusTileProps {
  name: string
  line: string
  href: string
  onOpen: () => void
  testId?: string
}

/** The quiet tile that ends a row of courses: Home's Add a Course, the Library's Make Your Own Course. */
export function PlusTile({ name, line, href, onOpen, testId }: PlusTileProps) {
  return (
    <PressFace href={href} className="sx-plus-tile" data-testid={testId} {...openOnPlainClick(onOpen, true)}>
      <span className="sx-plus-tile-mark" aria-hidden="true">
        <Plus size={24} strokeWidth={2.25} />
      </span>
      <span className="sx-course-tile-words">
        <span className="sx-course-tile-name"><PressName>{name}</PressName></span>
        <span className="sx-course-tile-line">{line}</span>
      </span>
    </PressFace>
  )
}
