import { memo } from 'react'
import { Play } from 'lucide-react'
import { byLine } from '../courses'
import { CourseFace } from '../courseRow/CourseFace'
import { levelTag, subjectTag, tagsOf, type CourseTag } from '../courseRow/CourseTags'
import { SelectMark } from '../courseRow/SelectMark'
import { courseColorVars } from '../home/HomeDecor'
import { getCourseState } from './libraryModel'
import { NEW } from './sections'
import type { YourLesson } from './yours'

/** What it is about, who it is for, and who shared it when no account says so: a maker's own name stands over the course's. */
export function libraryTags({ site, course, origin }: YourLesson): CourseTag[] {
  return tagsOf(
    subjectTag(course.subject),
    levelTag(site.level),
    !site.maker && origin === 'community' && { label: course.author ? byLine(course.author) : 'Shared' },
  )
}

/** One course in the Library. The whole row is one press, which opens the course beside the list or, with no room there, in the tray. */
export const CourseRow = memo(function CourseRow({ lesson, words, open, beside, justAdded, selecting, picked, onPress, onStart, onSelect }: {
  lesson: YourLesson
  /** Under the name (sections.ts). */
  words: string | null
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
  const { course } = lesson
  return (
    <li className="sx-crow sx-course-colors" data-open={open || undefined} data-state={getCourseState(course)} data-muted={course.disabled || undefined} data-just-added={justAdded || undefined} data-row={course.id} data-picked={picked || undefined} style={courseColorVars(course.hue)}>
      <button
        type="button"
        className="sx-crow-press"
        aria-label={`${course.name}. ${words ?? 'Not Started'}.`}
        aria-pressed={selecting ? picked : undefined}
        aria-expanded={beside || selecting ? undefined : open}
        aria-controls={beside || selecting ? undefined : 'library-open'}
        aria-current={beside && open ? 'true' : undefined}
        data-testid="library-course-row"
        data-course-id={course.id}
        disabled={selecting && !onSelect}
        onClick={event => (selecting ? onSelect?.(course.id, event.shiftKey) : onPress(course.id))}
      >
        <CourseFace cover={course} name={course.name} line={words === NEW ? <span className="sx-crow-new">{words}</span> : words} />
      </button>
      {beside && !selecting && !course.disabled && course.totalLessons > 0 && (
        <button type="button" className="sx-crow-play" tabIndex={open ? 0 : -1} aria-label={`${course.hasOpenedLesson ? 'Continue' : 'Start'} ${course.name}`} data-testid={`library-play-${course.id}`} onClick={() => onStart(course.id)}>
          <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />
        </button>
      )}
      {onSelect && <SelectMark picked={picked} onToggle={through => onSelect(course.id, through)} testId={`library-select-${course.id}`} />}
    </li>
  )
})
