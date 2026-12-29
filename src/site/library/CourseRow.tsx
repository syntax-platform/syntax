import { memo, useEffect, useRef, type ReactNode } from 'react'
import { NO_SUBTYPE, subtypeOf, typeOf } from '@syntax-platform/course'
import { BadgeCheck, Check, ChevronDown } from 'lucide-react'
import { byLine, getNextLessonForCourse } from '../courses'
import { whenIdle } from '../core/whenIdle'
import { readPatternAhead } from '../course/coursePattern'
import { CourseGround, courseColorVars, LessonSteps } from '../home/HomeDecor'
import { LessonObject, LessonPicture } from '../pixelCards/LessonTile'
import { useMadeAhead } from '../ui/ready'
import { formatCardAriaLabel, getCourseState } from './libraryModel'
import { Standing } from './Standing'
import type { YourLesson } from './yours'

/** Where you are in it, in a few words, and who it is for. */
const rowLine = (lesson: YourLesson) => [where(lesson), lesson.site.level].filter(Boolean).join(', ')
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

/** The same over an open course, where there is room for the subtype beside the type. */
export function typeLine(lesson: YourLesson): string {
  const { subject } = lesson.course
  return subject ? `${typeOf(subject)} · ${subtypeOf(subject) ?? NO_SUBTYPE}` : kindOf(lesson)
}

/**
 * One course in the Library: its picture, its name and where you are. The whole row is one press, which opens the course:
 * inside the row in a narrow window (`children`), beside the list in a wide one.
 */
export const CourseRow = memo(function CourseRow({ lesson, index, open, beside, justAdded, onPress, ahead, children }: {
  lesson: YourLesson
  /** Where it is in the list. */
  index: number
  open: boolean
  /** The open course stands beside the list, so the row does not unfold. */
  beside: boolean
  justAdded: boolean
  onPress: (courseId: string) => void
  /** The same course while it is shut: it stands ready in every row near the window. */
  ahead: (lesson: YourLesson) => ReactNode
  children?: ReactNode
}) {
  const { course, origin } = lesson
  const state = getCourseState(course)
  const unfolded = open && !beside
  const row = useRef<HTMLLIElement>(null)
  const made = useMadeAhead(row, unfolded, index, !beside) && !beside
  useEffect(() => {
    if (made && !open) return whenIdle(() => readPatternAhead(course.id), 'first')
  }, [made, open, course.id])
  return (
    <li ref={row} className="sx-crow sx-course-colors" data-open={open || undefined} data-unfolded={unfolded || undefined} data-state={state} data-muted={course.disabled || undefined} data-just-added={justAdded || undefined} data-row={course.id} style={courseColorVars(course.hue)}>
      <button
        type="button"
        className="sx-crow-press"
        aria-label={formatCardAriaLabel(course)}
        aria-expanded={beside ? undefined : open}
        aria-controls={unfolded ? `library-open-${course.id}` : undefined}
        aria-current={beside && open ? 'true' : undefined}
        data-testid="library-course-row"
        data-course-id={course.id}
        onClick={() => onPress(course.id)}
      >
        {unfolded ? (
          <>
            <CourseGround courseId={course.id} />
            <LessonObject lesson={course} className="sx-crow-object" />
          </>
        ) : (
          <span className="sx-crow-picture">
            <LessonPicture lesson={course} />
          </span>
        )}
        <span className="sx-crow-words">
          <span className="sx-crow-name">
            <span className="sx-crow-title">{course.name}</span>
            {origin === 'syntax' && <BadgeCheck className="sx-crow-official" strokeWidth={2.2} role="img" aria-label="Official" />}
          </span>
          <span className="sx-crow-line">
            {state === 'finished' && <Check strokeWidth={3} aria-hidden="true" />}
            {rowLine(lesson)}
          </span>
        </span>
        <span className="sx-crow-kind">{kindOf(lesson)}</span>
        <span className="sx-crow-steps">{state === 'in-progress' && <LessonSteps total={course.totalLessons} done={course.completedLessons} />}</span>
        {!beside && <ChevronDown className="sx-crow-turn" strokeWidth={2.4} aria-hidden="true" />}
      </button>
      {made && <Standing lesson={lesson} on={unfolded} ahead={ahead} className="sx-crow-inside">{children}</Standing>}
    </li>
  )
})
