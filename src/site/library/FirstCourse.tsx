import type { CSSProperties } from 'react'
import { Play } from 'lucide-react'
import { courseColorVars, CourseGround, LessonSteps } from '../home/HomeDecor'
import { LessonObject } from '../pixelCards/LessonTile'
import { playNow } from '../pixelIcons/turns'
import { getCourseState } from './libraryModel'
import type { Said } from './sections'
import type { YourLesson } from './yours'

/** More letters than this do not fit beside the icon in two lines, so the name goes over it. */
const BESIDE = 22
/** How many letters the longest of its two lines has, or its longest word: the name is as large as that leaves room for (library.css). */
const lettersOf = (name: string) => Math.max(name.length * 0.62, ...name.split(/\s+/).map(word => word.length))

/** The course you were doing, as a banner over the others. Open beside the list it takes the deeper colour of the open course, and has no play button: the way on is over there. */
export function FirstCourse({ lesson, said, open, controls, onPress, onStart }: {
  lesson: YourLesson
  said: Said
  open: boolean
  /** The tray it opens, in a hand. */
  controls?: string
  onPress: (courseId: string) => void
  onStart: (courseId: string) => void
}) {
  const { course } = lesson
  const begun = getCourseState(course) === 'in-progress'
  const word = begun ? 'Continue' : 'Start'
  const line = begun ? 'Last Played' : said.words
  return (
    <section
      className="sx-first sx-course-colors"
      style={courseColorVars(course.hue)}
      data-open={open && !controls || undefined}
      data-long={course.name.length > BESIDE || undefined}
      data-piece=""
      data-row={course.id}
      data-course-id={course.id}
      data-testid="library-first"
      aria-label={line}
      onPointerEnter={event => playNow(event.currentTarget.querySelector('canvas')!)}
    >
      <CourseGround courseId={course.id} />
      <button type="button" className="sx-first-open" data-stop="" data-course-id={course.id} aria-label={`${course.name}. ${line}. ${said.words}.`} aria-current={open && !controls ? 'true' : undefined} aria-expanded={controls ? open : undefined} aria-controls={controls} data-testid="library-first-open" onClick={() => onPress(course.id)} />
      <span className="sx-first-icon" data-icon={course.id}><LessonObject lesson={course} /></span>
      <div className="sx-first-words">
        <em>{line}</em>
        <h2 style={{ '--letters': lettersOf(course.name) } as CSSProperties}>{course.name}</h2>
        {begun ? <LessonSteps total={course.totalLessons} done={course.completedLessons} /> : null}
      </div>
      {course.totalLessons > 0 && (
        <button type="button" className="sx-first-go" aria-label={`${word} ${course.name}`} inert={open && !controls} data-testid="library-first-start" onClick={() => onStart(course.id)}>
          <span>{word}</span>
          <Play size={16} fill="currentColor" strokeWidth={0} aria-hidden="true" />
        </button>
      )}
    </section>
  )
}
