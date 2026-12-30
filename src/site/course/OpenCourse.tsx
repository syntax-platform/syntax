import type { MouseEvent, ReactNode } from 'react'
import { Check, Lock, Play } from 'lucide-react'
import type { SiteCourse } from '../courses'
import { CourseGround, courseColorVars, LessonSteps } from '../home/HomeDecor'
import { LessonObject } from '../pixelCards/LessonTile'
import { useCodeAhead } from '../lesson/parts/code/useCodeAhead'
import { lessonLine, progressLine, type CourseReading, type LessonReading } from './courseReading'
import './openCourse.css'

export interface OpenCourseProps {
  course: SiteCourse
  reading: CourseReading
  /** Inside the row that was pressed, which already shows its picture and name. Otherwise it stands by itself. */
  inRow?: boolean
  id?: string
  /** Who made it, or what else there is to say under the name. */
  line: ReactNode
  menu?: ReactNode
  /** What stands under the lessons: a finished course's card, or the way to turn a course on. */
  after?: ReactNode
  onLesson: (lessonId: string) => void
}

const lessonHref = (courseId: string, lessonId: string) => `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`

/**
 * A course, open: its colour, its thing standing on the floor, and on the floor its lessons in order. The next one is the
 * one white key among them, so where you are and what to press are the same place. The Library, a course's own page and a
 * course found on Community all open this.
 */
export function OpenCourse({ course, reading, inRow = false, id, line, menu, after, onLesson }: OpenCourseProps) {
  const closed = reading.standing === 'turned-off'
  const about = course.quietLine.trim()
  useCodeAhead(course, reading.next?.lessonId)
  return (
    <div id={id} className="sx-open sx-course-colors" data-in-row={inRow || undefined} data-standing={reading.standing} style={courseColorVars(course.cover.hue)} data-testid="open-course" data-course-id={course.id}>
      {inRow ? (
        <div className="sx-open-about">
          {about && <p>{about}</p>}
          {menu}
        </div>
      ) : (
        <header className="sx-open-head">
          <CourseGround courseId={course.id} />
          <LessonObject lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} className="sx-open-object" />
          <div className="sx-open-words">
            <p className="sx-open-line">{line}</p>
            <h2 className="sx-open-name" data-testid="open-course-name">{course.name}</h2>
            {about && <p className="sx-open-blurb">{about}</p>}
            <div className="sx-open-far">
              {!closed && <LessonSteps total={reading.facts.lessons} done={reading.finished} />}
              <span data-testid="open-course-progress">{progressLine(reading)}</span>
              {course.level && <span className="sx-open-level" data-testid="open-course-level">{course.level}</span>}
            </div>
          </div>
          {menu && <div className="sx-open-menu">{menu}</div>}
        </header>
      )}
      <div className="sx-open-floor">
        {!closed && reading.lessons.length > 0 && reading.sections.map((section, at) => {
          const lessons = section.lessonIds.flatMap(lessonId => reading.lessons.filter(lesson => lesson.id === lessonId))
          const list = (
            <ol className="sx-open-lessons" aria-label={section.name ? `Lessons of ${section.name}` : 'Lessons'}>
              {lessons.map(lesson => (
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
          )
          if (!section.name) return <div key="lessons">{list}</div>
          return (
            <section key={section.id ?? at} className="sx-open-chapter" aria-labelledby={`chapter-${course.id}-${at}`} data-testid={`open-chapter-${section.id}`}>
              <header className="sx-open-chapter-head">
                <p className="sx-open-chapter-number">Chapter {at + 1}</p>
                <h3 className="sx-open-chapter-name" id={`chapter-${course.id}-${at}`}>{section.name}</h3>
                {section.about && <p className="sx-open-chapter-about">{section.about}</p>}
              </header>
              {list}
            </section>
          )
        })}
        {after && <div className="sx-open-after">{after}</div>}
      </div>
    </div>
  )
}

function Lesson({ lesson, word, href, onOpen }: { lesson: LessonReading; word: string | null; href: string; onOpen: () => void }) {
  const locked = lesson.standing === 'locked'
  const finished = lesson.standing === 'finished'
  const line = word && lesson.page === null ? null : lessonLine(lesson)
  const inside = (
    <>
      <span className="sx-open-lesson-mark" aria-hidden="true">
        {finished ? <Check strokeWidth={3} /> : locked ? <Lock strokeWidth={2.2} /> : lesson.number}
      </span>
      <span className="sx-open-lesson-name">{lesson.name}</span>
      {line && <span className="sx-open-lesson-line">{line}</span>}
      {word && (
        <span className="sx-open-lesson-go">
          {word}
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
