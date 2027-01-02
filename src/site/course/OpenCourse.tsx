import { useId, useState, type MouseEvent, type ReactNode } from 'react'
import { Check, Info, Lock, Play } from 'lucide-react'
import type { SiteCourse } from '../courses'
import { CourseTags, type CourseTag } from '../courseRow/CourseTags'
import { CourseGround, courseColorVars, LessonSteps } from '../home/HomeDecor'
import { LessonObject } from '../pixelCards/LessonTile'
import { MakerName } from '../maker/MakerName'
import { makerPerson } from '../maker/person'
import { Key } from '../ui/key'
import { useCodeAhead } from '../lesson/parts/code/useCodeAhead'
import { lessonLine, progressLine, type CourseReading, type LessonReading } from './courseReading'
import { oneLine } from './oneLine'
import './openCourse.css'

export interface OpenCourseProps {
  course: SiteCourse
  reading: CourseReading
  /** What stands over the name, when there is something to say about having it. Who made it comes after it by itself. */
  line?: ReactNode
  /** What it is about and who it is for. */
  tags: readonly CourseTag[]
  menu?: ReactNode
  /** What stands under the lessons: a finished course's card, or the way to turn a course on. */
  after?: ReactNode
  onLesson: (lessonId: string) => void
}

const lessonHref = (courseId: string, lessonId: string) => `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`

/**
 * A course, open: its colour, its thing, and on the floor its lessons in order. The way on is the one white key,
 * under its name, and the lesson it starts is lit. In a hand, what it is about waits behind
 * Info. The Library, a course's own page and a course from a shared link all open this.
 */
export function OpenCourse({ course, reading, line, tags, menu, after, onLesson }: OpenCourseProps) {
  const closed = reading.standing === 'turned-off'
  const about = oneLine(course.quietLine)
  const { next } = reading
  const maker = course.maker && <span>By <MakerName person={makerPerson(course.maker)} /></span>
  const [told, setTold] = useState(false)
  const aboutId = useId()
  useCodeAhead(course, reading.next?.lessonId)
  return (
    <div className="sx-open sx-course-colors" data-standing={reading.standing} style={courseColorVars(course.cover.hue)} data-testid="open-course" data-course-id={course.id}>
      <header className="sx-open-head">
        <CourseGround courseId={course.id} />
        <LessonObject lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} className="sx-open-object" />
        <div className="sx-open-words">
          {(line || maker) && <p className="sx-open-line">{line && <span>{line}</span>}{line && maker && <span aria-hidden="true">·</span>}{maker}</p>}
          <h2 className="sx-open-name" data-testid="open-course-name">{course.name}</h2>
          {about && <p className="sx-open-blurb">{about}</p>}
          <div className="sx-open-far">
            {!closed && reading.finished > 0 && <LessonSteps total={reading.facts.lessons} done={reading.finished} />}
            <span data-testid="open-course-progress">{progressLine(reading)}</span>
          </div>
          <div className="sx-open-tags sx-on-course"><CourseTags tags={tags} testId="open-course-tags" /></div>
          {next && (
            <Key tone="white" className="sx-open-start" data-testid="open-course-start" onClick={() => onLesson(next.lessonId)}>
              {next.word}
              <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />
            </Key>
          )}
        </div>
        {(about || menu) && (
          <button type="button" className="sx-open-info" aria-label="About This Course" aria-expanded={told} aria-controls={aboutId} data-testid="open-course-info" onClick={() => setTold(!told)}>
            <Info size={21} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </header>
      {(about || menu) && (
        <div id={aboutId} className="sx-open-about" data-told={told || undefined}>
          {about && <p>{about}</p>}
          {menu}
        </div>
      )}
      <div className="sx-open-floor">
        {!closed && reading.lessons.length > 0 && (
          <ol className="sx-open-lessons" aria-label="Lessons">
            {reading.lessons.map(lesson => (
              <li key={lesson.id}>
                <Lesson
                  lesson={lesson}
                  word={reading.next?.lessonId === lesson.id ? reading.next.word : null}
                  href={lessonHref(course.id, lesson.id)}
                  onOpen={() => onLesson(lesson.id)}
                />
              </li>
            ))}
          </ol>
        )}
        {after && <div className="sx-open-after">{after}</div>}
      </div>
    </div>
  )
}

function Lesson({ lesson, word, href, onOpen }: { lesson: LessonReading; word: string | null; href: string; onOpen: () => void }) {
  const locked = lesson.standing === 'locked'
  const finished = lesson.standing === 'finished'
  // The mark already says finished and locked, and a plain number that it is still to come.
  const line = !finished && !locked && (lesson.standing === 'opened' || lesson.page !== null) ? lessonLine(lesson) : null
  const inside = (
    <>
      <span className="sx-open-lesson-mark" aria-hidden="true">
        {finished ? <Check strokeWidth={3} /> : locked ? <Lock strokeWidth={2.2} /> : lesson.number}
      </span>
      <span className="sx-open-lesson-name">{lesson.name}</span>
      {line && <span className="sx-open-lesson-line">{line}</span>}
      {word && (
        <span className="sx-open-lesson-go">
          <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />
        </span>
      )}
    </>
  )
  const look = {
    className: 'sx-open-lesson',
    'data-standing': lesson.standing,
    'data-next': word ? true : undefined,
    'data-testid': `open-lesson-${lesson.id}`,
    'aria-label': `${word ? `${word}: ` : ''}Lesson ${lesson.number}, ${lesson.name}, ${locked ? 'locked until the lesson before it is finished' : lessonLine(lesson).toLowerCase()}`,
  }
  // A locked lesson is a button and not a link, so no way of pressing it goes round the lock; it says what to finish.
  if (locked) return <button type="button" aria-disabled="true" {...look} onClick={onOpen}>{inside}</button>
  return (
    <a
      href={href}
      {...look}
      onClick={(event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onOpen()
      }}
    >
      {inside}
    </a>
  )
}
