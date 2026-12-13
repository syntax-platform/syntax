import { forwardRef, type MouseEvent, type ReactNode } from 'react'
import { CourseCover, type CourseCoverCourse } from '../../components/CourseCover'
import { CourseObject, hasCourseObject } from '../../course/pictures'
import { CourseGround, LessonSteps, courseColorVars } from '../../home/HomeDecor'
import { Part, Slot } from '../../slots/Part'
import { PressFace, PressName } from '../key'
import './courseTile.css'

/*
 * One course as a tile in its own colour: its object on the wall, its name and
 * one quiet line in white on the floor. The same tile as Home's Next Up, so a
 * course looks the same wherever it appears (plan/design/screens/library-tiles.md).
 */
export interface CourseTileProps {
  course: CourseCoverCourse
  /** Where the tile goes. Left out when the course cannot be opened. */
  href?: string
  onOpen?: () => void
  meta: ReactNode
  /** Lesson steps under the line, for a course that has been started. */
  steps?: { total: number; done: number } | null
  finished?: boolean
  justAdded?: boolean
  ariaLabel: string
  testId?: string
  showBadgeSlot?: boolean
}

export const CourseTile = forwardRef<HTMLAnchorElement, CourseTileProps>(function CourseTile(
  { course, href, onOpen, meta, steps, finished = false, justAdded = false, ariaLabel, testId, showBadgeSlot = false },
  ref,
) {
  const unavailable = !href
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (unavailable) {
      event.preventDefault()
      return
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onOpen?.()
  }

  return (
    <Part id="ui.card@1" model={{ courseId: course.id, disabled: unavailable }}>
      <PressFace
        ref={ref}
        href={href}
        className={`sx-course-tile${justAdded ? ' is-just-added' : ''}`}
        style={courseColorVars(course.hue)}
        aria-label={ariaLabel}
        aria-disabled={unavailable || undefined}
        tabIndex={unavailable ? -1 : undefined}
        data-course-id={course.id}
        data-testid={testId}
        onClick={onClick}
        onKeyDown={event => {
          if (event.key !== ' ' || unavailable) return
          event.preventDefault()
          onOpen?.()
        }}
      >
        <span className="sx-course-tile-art">
          {hasCourseObject(course.id) ? (
            <>
              <CourseGround courseId={course.id} />
              <CourseObject courseId={course.id} className="sx-course-tile-object" />
            </>
          ) : (
            <CourseCover course={course} size="card" showBadgeSlot={false} showProgressLine={false} />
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
          <span className="sx-course-tile-meta">{meta}</span>
          {steps && <LessonSteps total={steps.total} done={steps.done} />}
        </span>
      </PressFace>
    </Part>
  )
})
