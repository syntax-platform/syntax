import type { KeyboardEvent, MouseEvent } from 'react'
import { LessonObject } from '../pixelCards/LessonTile'
import { PressFace, PressName } from '../ui/key'
import { CourseGround, LessonSteps, courseColorVars } from './HomeDecor'
import { isCourseInProgress } from './homeData'
import type { HomeLeadPlan } from './homePlan'
import { lessonPath } from './useOpenLesson'
import './homeLead.css'

/**
 * The lead of Home: the one thing to do now, and the one raised thing on Home. The whole tile is the way in, so it has
 * no button on it (owner, 2026-12-13).
 */
export function HomeLead({ lead, eyebrow, onOpen }: {
  lead: HomeLeadPlan
  /** Above the lesson's name: Continue or Start, unless something else is said, as "Start Here" for a new account. */
  eyebrow?: string
  onOpen: () => void
}) {
  const { course } = lead
  const verb = isCourseInProgress(course) ? 'Continue' : 'Start'

  const label = `${verb} ${course.nextLessonTitle}. ${course.name}, lesson ${course.nextLessonNumber} of ${course.totalLessons}.`

  return (
    <PressFace
      feel="lean"
      href={lessonPath(course)}
      className="sx-home-lead"
      style={courseColorVars(course.hue)}
      aria-label={label}
      data-skip-target="true"
      data-testid="home-lead"
      data-course-id={course.id}
      onClick={(event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onOpen()
      }}
      onKeyDown={(event: KeyboardEvent) => {
        // It looks like a key, so Space presses it as Enter does.
        if (event.key !== ' ') return
        event.preventDefault()
        onOpen()
      }}
    >
      <CourseGround courseId={course.id} />
      <LessonObject lesson={course} className="sx-home-lead-object" />

      <span className="sx-home-lead-words">
        <span className="sx-home-lead-top">
          <span data-testid="home-lead-verb">{eyebrow ?? verb}</span>
        </span>
        <span className="sx-home-lead-stage">
          <h2 className="sx-home-lead-title" data-testid="home-lead-title">
            <PressName>{course.nextLessonTitle}</PressName>
          </h2>
        </span>
        <span className="sx-home-lead-course" data-testid="home-lead-meta">
          {course.name}
        </span>
        <span className="sx-home-lead-foot">
          <span className="sx-home-lead-place">
            <span data-testid="home-lead-pos">Lesson {course.nextLessonNumber} of {course.totalLessons}</span>
          </span>
          <LessonSteps total={course.totalLessons} done={course.completedLessons} />
        </span>
      </span>
    </PressFace>
  )
}
