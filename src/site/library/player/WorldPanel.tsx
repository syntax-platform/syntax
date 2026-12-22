import { Award, ChevronRight, Lock, Play } from 'lucide-react'
import type { RefObject } from 'react'
import { getNextLessonForCourse } from '../../courses'
import { courseColorVars } from '../../home/HomeDecor'
import { Key } from '../../ui/key'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import type { GroundGrip } from './World'

/**
 * The card at the foot holds every word on the screen: the course, the lesson in front of you and the key that starts it.
 * Drawn sideways it turns the ground; pulled up, or pressed on the course's name, it opens the course.
 */
export function WorldPanel({ lesson: { course, site, madeWithAi }, index, lockedBy, ground, onStart, onDetails, onSeeCard }: {
  lesson: YourLesson
  index: number
  /** The number of the lesson that has to be finished before this one. */
  lockedBy: number | null
  ground: RefObject<GroundGrip | null>
  onStart: () => void
  onDetails: () => void
  onSeeCard?: () => void
}) {
  const state = getCourseState(course)
  const step = site.lessons[index]
  const finished = Boolean(step && site.progress.completedLessonIds.includes(step.id))
  const next = state !== 'finished' && step?.id === getNextLessonForCourse(site).lessonId
  const label = lockedBy ? `Go to Lesson ${lockedBy}` : finished ? 'Open Again' : next && state !== 'not-started' ? 'Continue' : 'Start'
  return (
    <div
      className="sx-worlds-panel"
      style={courseColorVars(course.hue)}
      data-testid="world-panel"
      onPointerDown={event => ground.current?.words.onPointerDown(event)}
      onPointerMove={event => ground.current?.words.onPointerMove(event)}
      onPointerUp={event => ground.current?.words.onPointerUp(event)}
      onPointerCancel={event => ground.current?.words.onPointerCancel(event)}
      onClickCapture={event => ground.current?.words.onClickCapture(event)}
    >
      <div className="sx-worlds-words">
        <h2 key={course.id}>
          <button type="button" className="sx-worlds-course" onClick={onDetails} aria-label={`${course.name}, Course Details`} data-testid="carousel-details">
            <span>{course.name}</span>
            {madeWithAi && !course.hasOpenedLesson ? <b>Just Made</b> : <ChevronRight strokeWidth={2.6} aria-hidden="true" />}
          </button>
        </h2>
        <p key={`${course.id} ${index}`}>
          <span className="sx-sr-only">Lesson {index + 1}: </span>
          {step?.name}
        </p>
      </div>
      <div className="sx-worlds-actions">
        <Key width="full" onClick={onStart} data-testid="carousel-open">
          {lockedBy ? <Lock strokeWidth={2.4} aria-hidden="true" /> : <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />}
          {label}
        </Key>
        {onSeeCard && state === 'finished' && (
          <Key tone="quiet" width="words" onClick={onSeeCard} data-testid="carousel-view-card" aria-label="View Card">
            <Award strokeWidth={2.2} aria-hidden="true" />
          </Key>
        )}
      </div>
    </div>
  )
}
