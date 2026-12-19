import { useEffect, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { consumeRecentFinishTransition, type RecentFinishTransition } from '../courses'
import { CourseCover } from '../components/CourseCover'
import { CourseObject, hasCourseObject } from '../course/pictures'
import { PressFace, PressName } from '../ui/key'
import { CourseGround, LessonSteps, courseColorVars } from './HomeDecor'
import { isCourseInProgress } from './homeData'
import type { HomeLeadPlan } from './homePlan'
import { dueWords } from './homeSchool'
import { lessonPath } from './useOpenLesson'
import './homeLead.css'

/**
 * Next Up: the one thing to do now, and the one raised thing on Home. The whole tile is the way in, so it has
 * no button on it (owner, 2026-12-13).
 */
export function HomeLead({ lead, eyebrow = 'Next Up', onOpen, onRetry }: {
  lead: HomeLeadPlan
  /** "Next Up" for a lesson you have; "Start Here" for a new account's first one. */
  eyebrow?: string
  onOpen: () => void
  onRetry: () => void
}) {
  const { course, assignment, unavailable } = lead
  const failed = Boolean(course.loadFailed)
  const verb = failed ? 'Try Again' : isCourseInProgress(course) ? 'Continue' : 'Start'
  const due = assignment ? dueWords(assignment) : null
  const finished = useFinishedLesson(course.id)
  const rolling = finished !== null && !failed

  const label = failed
    ? "Try again. This lesson didn't load. Your progress in it is safe."
    : unavailable
      ? `${course.nextLessonTitle}. ${course.name}. Needs a connection.`
      : `${verb} ${course.nextLessonTitle}. ${course.name}, lesson ${course.nextLessonNumber} of ${course.totalLessons}.${due ? ` ${due}.` : ''}`

  const press = () => {
    if (unavailable) return
    if (failed) onRetry()
    else onOpen()
  }

  return (
    <PressFace
      feel="lean"
      href={unavailable || failed ? undefined : `#${lessonPath(course)}`}
      // Without an address it is no longer a link the browser lets you reach with Tab.
      role={failed ? 'button' : undefined}
      tabIndex={failed ? 0 : undefined}
      className="sx-home-lead"
      style={courseColorVars(course.hue)}
      aria-label={label}
      aria-disabled={unavailable || undefined}
      data-skip-target="true"
      data-testid="home-lead"
      onClick={(event: MouseEvent) => {
        if (!unavailable && !failed && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return
        event.preventDefault()
        press()
      }}
      onKeyDown={(event: KeyboardEvent) => {
        // It looks like a key, so Space presses it as Enter does.
        if (event.key !== ' ' && !(failed && event.key === 'Enter')) return
        event.preventDefault()
        press()
      }}
    >
      <CourseGround courseId={course.id} />
      {hasCourseObject(course.id) ? (
        <CourseObject courseId={course.id} className="sx-home-lead-object" />
      ) : (
        <span className="sx-home-lead-cover">
          <CourseCover course={course} isOffline={unavailable} size="lead" showBadgeSlot={false} showProgressLine={false} />
        </span>
      )}

      <span className="sx-home-lead-words">
        <span className="sx-home-lead-top">
          <span data-testid="home-next-up">{eyebrow}</span>
          {due && !failed && <span className="sx-home-lead-due" data-testid="home-lead-due">{due}</span>}
        </span>
        <span className="sx-home-lead-stage">
          {rolling && <span className="sx-home-lead-title is-leaving" aria-hidden="true">{finished.prevLessonTitle}</span>}
          <h2 className={rolling ? 'sx-home-lead-title is-arriving' : 'sx-home-lead-title'} data-testid="home-lead-title">
            <PressName>{failed ? "This Lesson Didn't Load" : course.nextLessonTitle}</PressName>
          </h2>
        </span>
        <span className="sx-home-lead-course" data-testid="home-lead-meta">
          {failed ? 'Your progress in it is safe.' : unavailable ? 'Needs a connection' : course.name}
          {assignment && !failed && !unavailable && <span data-testid="home-lead-class"> in {assignment.cls.name}</span>}
        </span>
        <span className="sx-home-lead-foot">
          <span className="sx-home-lead-place">
            <span data-unavailable={unavailable || undefined} data-testid="home-lead-verb">{verb}</span>
            {!failed && <span data-testid="home-lead-pos">Lesson {course.nextLessonNumber} of {course.totalLessons}</span>}
          </span>
          {!failed && <LessonSteps total={course.totalLessons} done={course.completedLessons} animate={rolling} />}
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
