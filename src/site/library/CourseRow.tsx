import { memo, type ReactNode } from 'react'
import { Play } from 'lucide-react'
import { byLine, getNextLessonForCourse } from '../courses'
import { CourseFace } from '../courseRow/CourseFace'
import { levelTag, subjectTag, SYNTAX_TAG, tagsOf, type CourseTag } from '../courseRow/CourseTags'
import { SelectMark } from '../courseRow/SelectMark'
import { courseColorVars, LessonSteps } from '../home/HomeDecor'
import { formatCardAriaLabel, getCourseState } from './libraryModel'
import type { YourLesson } from './yours'

/** What a row has to say: a course you are in, one you finished, or a new one. Any other is only its name. */
function aside(lesson: YourLesson): ReactNode {
  if (lesson.fresh) return <span className="sx-crow-new">New</span>
  return lesson.course.disabled || getCourseState(lesson.course) !== 'not-started' ? whereIn(lesson) : null
}

/** Where you are in it, in a few words. */
export function whereIn({ site, course }: YourLesson): string {
  if (course.disabled) return 'Turned Off'
  if (course.totalLessons === 0) return 'No Lessons Yet'
  const state = getCourseState(course)
  if (state === 'finished') return 'Finished'
  if (state === 'in-progress') return `Lesson ${getNextLessonForCourse(site).lessonNumber} of ${course.totalLessons}`
  return `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`
}

/** What it is about, who it is for, and who made it when that was not you. */
export function libraryTags({ site, course, origin }: YourLesson): CourseTag[] {
  return tagsOf(
    subjectTag(course.subject),
    levelTag(site.level),
    origin === 'syntax' ? SYNTAX_TAG : origin === 'community' && { label: course.author ? byLine(course.author) : 'Shared' },
  )
}

/** One course in the Library. The whole row is one press, which opens the course beside the list or, with no room there, in the tray. */
export const CourseRow = memo(function CourseRow({ lesson, lead, open, beside, justAdded, selecting, picked, onPress, onStart, onSelect }: {
  lesson: YourLesson
  /** The course you were in: larger and in its own colour, at the top, whichever one is open. */
  lead: boolean
  /** It stands open, beside the list or in the tray under it. */
  open: boolean
  beside: boolean
  justAdded: boolean
  /** Courses are being selected, so a press chooses this one and does not open it. */
  selecting: boolean
  picked: boolean
  onPress: (courseId: string) => void
  /** Straight into its next lesson. */
  onStart: (courseId: string) => void
  /** Not given for a course that is not in the Library: there is nothing to take out. */
  onSelect?: (courseId: string, through: boolean) => void
}) {
  const { course, fresh } = lesson
  return (
    <li className="sx-crow sx-course-colors" data-lead={lead || undefined} data-open={open || undefined} data-state={getCourseState(course)} data-muted={course.disabled || undefined} data-just-added={justAdded || undefined} data-row={course.id} data-picked={picked || undefined} style={courseColorVars(course.hue)}>
      <button
        type="button"
        className="sx-crow-press"
        aria-label={[formatCardAriaLabel(course), fresh && 'New.'].filter(Boolean).join(' ')}
        aria-pressed={selecting ? picked : undefined}
        aria-expanded={beside || selecting ? undefined : open}
        aria-controls={beside || selecting ? undefined : 'library-open'}
        aria-current={beside && open ? 'true' : undefined}
        data-testid="library-course-row"
        data-course-id={course.id}
        disabled={selecting && !onSelect}
        onClick={event => (selecting ? onSelect?.(course.id, event.shiftKey) : onPress(course.id))}
      >
        <CourseFace cover={course} name={course.name} line={lead ? <><LessonSteps total={course.totalLessons} done={course.completedLessons} />{whereIn(lesson)}</> : aside(lesson)} />
      </button>
      {beside && !selecting && !course.disabled && course.totalLessons > 0 && (
        <button type="button" className="sx-crow-play" tabIndex={open || lead ? 0 : -1} aria-label={`${course.hasOpenedLesson ? 'Continue' : 'Start'} ${course.name}`} data-testid={`library-play-${course.id}`} onClick={() => onStart(course.id)}>
          <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />
        </button>
      )}
      {onSelect && <SelectMark picked={picked} onToggle={through => onSelect(course.id, through)} testId={`library-select-${course.id}`} />}
    </li>
  )
})
