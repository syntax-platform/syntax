import { memo, type PointerEvent } from 'react'
import { byLine } from '../courses'
import { levelTag, subjectTag, tagsOf, type CourseTag } from '../courseRow/CourseTags'
import { SelectMark } from '../courseRow/SelectMark'
import { courseColorVars } from '../home/HomeDecor'
import { LessonPicture } from '../pixelCards/LessonTile'
import { playNow } from '../pixelIcons/turns'
import { getCourseState } from './libraryModel'
import { courseWords } from './sections'
import type { YourLesson } from './yours'
import '../courseRow/courseRow.css'

/** What it is about, who it is for, and who shared it when no account says so: a maker's own name stands over the course's. */
export function libraryTags({ site, course, origin }: YourLesson): CourseTag[] {
  return tagsOf(
    subjectTag(course.subject),
    levelTag(site.level),
    !site.maker && origin === 'community' && { label: course.author ? byLine(course.author) : 'Shared' },
  )
}

const wake = (event: PointerEvent<HTMLElement>) => {
  const icon = event.currentTarget.querySelector('canvas')
  if (icon) playNow(icon)
}

/** One course in the Library: a row of the list, or an icon with its name among all of them. The whole of it is one press, which opens the course. */
export const CourseRow = memo(function CourseRow({ lesson, now, nth, as, last, open, inTray, justAdded, selecting, picked, onPress, onSelect }: {
  lesson: YourLesson
  now: number
  /** Its place in its list: the ones before it lie over it while the list comes out. */
  nth: number
  as: 'row' | 'icon'
  /** The course you were doing, which says so among all of them. */
  last?: boolean
  /** It stands open, beside the list or in the tray. */
  open: boolean
  inTray: boolean
  justAdded: boolean
  /** Courses are being chosen to remove, so a press chooses this one and does not open it. */
  selecting: boolean
  picked: boolean
  onPress: (courseId: string) => void
  /** Not given for a course that is not in the Library: there is nothing to take out. */
  onSelect?: (courseId: string, through: boolean) => void
}) {
  const { course } = lesson
  const said = last ? { words: 'Last Played', tag: true } : courseWords(lesson, now)
  return (
    <li className={`sx-course-colors ${as === 'row' ? 'sx-crow' : 'sx-cell'}`} data-piece="" data-open={open || undefined} data-state={getCourseState(course)} data-muted={course.disabled || undefined} data-just-added={justAdded || undefined} data-row={course.id} data-picked={picked || undefined} style={{ ...courseColorVars(course.hue), zIndex: 400 - Math.min(nth, 399) }} onPointerEnter={wake}>
      <button
        type="button"
        className={as === 'row' ? 'sx-crow-press' : 'sx-cell-press'}
        data-stop=""
        aria-label={`${course.name}. ${said.words}.`}
        aria-pressed={selecting ? picked : undefined}
        aria-expanded={inTray && !selecting ? open : undefined}
        aria-controls={inTray && !selecting ? 'library-open' : undefined}
        aria-current={!inTray && open ? 'true' : undefined}
        data-testid="library-course-row"
        data-course-id={course.id}
        disabled={selecting && !onSelect}
        onClick={event => (selecting ? onSelect?.(course.id, event.shiftKey) : onPress(course.id))}
      >
        <span className={as === 'row' ? 'sx-crow-picture' : 'sx-cell-picture'} data-icon={course.id}><LessonPicture lesson={course} /></span>
        <span className={as === 'row' ? 'sx-crow-words' : 'sx-cell-words'}>
          <span className={as === 'row' ? 'sx-crow-title' : 'sx-cell-title'}>{course.name}</span>
          <span className="sx-crow-line" data-tag={said.tag || undefined}>{said.words}</span>
        </span>
      </button>
      {selecting && onSelect && <SelectMark picked={picked} onToggle={through => onSelect(course.id, through)} testId={`library-choose-${course.id}`} />}
    </li>
  )
})
