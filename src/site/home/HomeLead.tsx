import { useEffect, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { consumeRecentFinishTransition, type RecentFinishTransition } from '../courses'
import { LessonObject } from '../pixelCards/LessonTile'
import { PressFace, PressName } from '../ui/key'
import { CourseGround, LessonSteps, courseColorVars } from './HomeDecor'
import { isCourseInProgress } from './homeData'
import type { HomeLeadPlan } from './homePlan'
import { dueWords } from './homeSchool'
import { lessonPath } from './useOpenLesson'
import './homeLead.css'

/**
 * The lead of the Board: the one thing to do now, and the one raised thing on Home. The whole tile is the way in, so it has
 * no button on it (owner, 2026-12-13).
 */
export function HomeLead({ lead, eyebrow, onOpen }: {
  lead: HomeLeadPlan
  /** Above the lesson's name: Continue or Start, unless something else is said, as "Start Here" for a new account. */
  eyebrow?: string
  onOpen: () => void
}) {
  const { course, assignment, unavailable } = lead
  const verb = isCourseInProgress(course) ? 'Continue' : 'Start'
  const due = assignment ? dueWords(assignment) : null
  const finished = useFinishedLesson(course.id)
  const rolling = finished !== null

  const label = unavailable
    ? `${course.nextLessonTitle}. ${course.name}. Needs a connection.`
    : `${verb} ${course.nextLessonTitle}. ${course.name}, lesson ${course.nextLessonNumber} of ${course.totalLessons}.${due ? ` ${due}.` : ''}`

  const press = () => {
    if (!unavailable) onOpen()
  }

  return (
    <PressFace
      feel="lean"
      href={unavailable ? undefined : `#${lessonPath(course)}`}
      className="sx-home-lead"
      style={courseColorVars(course.hue)}
      aria-label={label}
      aria-disabled={unavailable || undefined}
      data-skip-target="true"
      data-testid="home-lead"
      onClick={(event: MouseEvent) => {
        if (!unavailable && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return
        event.preventDefault()
        press()
      }}
      onKeyDown={(event: KeyboardEvent) => {
        // It looks like a key, so Space presses it as Enter does.
        if (event.key !== ' ') return
        event.preventDefault()
        press()
      }}
    >
      <CourseGround courseId={course.id} />
      <LessonObject lesson={course} className="sx-home-lead-object" />

      <span className="sx-home-lead-words">
        <span className="sx-home-lead-top">
          <span data-testid="home-lead-verb" data-unavailable={unavailable || undefined}>{eyebrow ?? verb}</span>
          {due && <span className="sx-home-lead-due" data-testid="home-lead-due">{due}</span>}
        </span>
        <span className="sx-home-lead-stage">
          {rolling && <span className="sx-home-lead-title is-leaving" aria-hidden="true">{finished.prevLessonTitle}</span>}
          <h2 className={rolling ? 'sx-home-lead-title is-arriving' : 'sx-home-lead-title'} data-testid="home-lead-title">
            <PressName>{course.nextLessonTitle}</PressName>
          </h2>
        </span>
        <span className="sx-home-lead-course" data-testid="home-lead-meta">
          {unavailable ? 'Needs a connection' : course.name}
          {assignment && !unavailable && <span data-testid="home-lead-class"> in {assignment.cls.name}</span>}
        </span>
        <span className="sx-home-lead-foot">
          <span className="sx-home-lead-place">
            <span data-testid="home-lead-pos">Lesson {course.nextLessonNumber} of {course.totalLessons}</span>
          </span>
          <LessonSteps total={course.totalLessons} done={course.completedLessons} animate={rolling} />
        </span>
      </span>
    </PressFace>
  )
}

/** The lesson you just finished, for the moment its name rolls away and the next one arrives. */
function useFinishedLesson(courseId: string): RecentFinishTransition | null {
  const [finished, setFinished] = useState<RecentFinishTransition | null>(null)
  useEffect(() => {
    const transition = consumeRecentFinishTransition(courseId)
    if (!transition) return
    setFinished(transition)
    const timer = window.setTimeout(() => setFinished(null), 420)
    return () => window.clearTimeout(timer)
  }, [courseId])
  return finished?.courseId === courseId ? finished : null
}
