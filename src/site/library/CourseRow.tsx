import { memo, type ReactNode } from 'react'
import { BadgeCheck, Check, ChevronDown } from 'lucide-react'
import { byLine, getNextLessonForCourse } from '../courses'
import { CourseGround, courseColorVars, LessonSteps } from '../home/HomeDecor'
import { LessonObject, LessonPicture } from '../pixelCards/LessonTile'
import { formatCardAriaLabel, getCourseState } from './libraryModel'
import type { YourLesson } from './yours'

/** Where you are in it, in a few words. */
function where({ site, course, madeWithAi }: YourLesson): string {
  if (course.disabled) return 'Turned Off'
  if (course.totalLessons === 0) return 'No Lessons Yet'
  const state = getCourseState(course)
  if (state === 'finished') return 'Finished'
  if (state === 'in-progress') return `Lesson ${getNextLessonForCourse(site).lessonNumber} of ${course.totalLessons}`
  const lessons = `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`
  return madeWithAi ? `Made With AI, ${lessons}` : lessons
}

/** Subject, or who made it when it has none. */
export function kindOf({ course, origin, madeWithAi }: YourLesson): string {
  return course.subject ?? (madeWithAi ? 'Made With AI' : origin === 'you' ? 'Made by You' : byLine(course.author))
}

/**
 * One course in the Library: its picture, its name and where you are. The whole row is one press, which opens the course.
 * Beside the list in a wide window it is a quiet row; in a narrow one it is a card in the course's colour, which unfolds
 * (`children`).
 */
export const CourseRow = memo(function CourseRow({ lesson, open, beside, isOffline, justAdded, onPress, children }: {
  lesson: YourLesson
  open: boolean
  /** The open course stands beside the list, so the row does not unfold. */
  beside: boolean
  isOffline: boolean
  justAdded: boolean
  onPress: (courseId: string) => void
  children?: ReactNode
}) {
  const { course, origin } = lesson
  const state = getCourseState(course)
  const unfolded = open && !beside
  const inside = `library-open-${course.id}`
  const official = origin === 'syntax' && <BadgeCheck className="sx-crow-official" strokeWidth={2.2} role="img" aria-label="Official" />
  const steps = state === 'in-progress' && <LessonSteps total={course.totalLessons} done={course.completedLessons} />
  return (
    <li className="sx-crow sx-course-colors" data-open={open || undefined} data-unfolded={unfolded || undefined} data-state={state} data-muted={course.disabled || undefined} data-just-added={justAdded || undefined} data-row={course.id} style={courseColorVars(course.hue)}>
      <button
        type="button"
        className="sx-crow-press"
        aria-label={formatCardAriaLabel(course, isOffline)}
        aria-expanded={beside ? undefined : open}
        aria-controls={unfolded ? inside : undefined}
        aria-current={beside && open ? 'true' : undefined}
        data-testid="library-course-row"
        data-course-id={course.id}
        onClick={() => onPress(course.id)}
      >
        {beside ? (
          <span className="sx-crow-picture">
            <LessonPicture lesson={course} />
          </span>
        ) : (
          <>
            <CourseGround courseId={course.id} />
            <LessonObject lesson={course} className="sx-crow-object" />
          </>
        )}
        <span className="sx-crow-words">
          <span className="sx-crow-name">
            {/* On a card a long name takes two lines, and the mark goes with its last word. */}
            <span>{course.name}{!beside && official && <>{'\u00a0'}{official}</>}</span>
            {beside && official}
          </span>
          <span className="sx-crow-line">
            {!beside && steps}
            {state === 'finished' && <Check strokeWidth={3} aria-hidden="true" />}
            {where(lesson)}
          </span>
        </span>
        {beside && <span className="sx-crow-steps">{steps}</span>}
        {unfolded && <ChevronDown className="sx-crow-turn" strokeWidth={2.4} aria-hidden="true" />}
      </button>
      {unfolded && <div className="sx-crow-inside">{children}</div>}
    </li>
  )
})
