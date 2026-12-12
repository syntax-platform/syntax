import { Check } from 'lucide-react'
import { lessonLine } from './courseReading'
import {
  CardStop,
  CourseCardFace,
  LessonFace,
  LessonLink,
  PagesBar,
  PrimaryKey,
  Tick,
  cardLine,
  haloClass,
  moveBetweenStops,
  type LessonsProps,
} from './lessonParts'
import './lessonBoard.css'

export function LessonBoard({ reading, courseId, courseName, hrefOf, onOpen, onCard, primary }: LessonsProps) {
  return (
    <section
      className="sx-cp-board"
      aria-label="Lessons"
      data-testid="course-journey"
      data-layout="board"
      onKeyDown={moveBetweenStops}
    >
      {primary && <PrimaryKey primary={primary} />}
      {reading.lessons.map(lesson => (
        <LessonLink key={lesson.id} lesson={lesson} href={hrefOf(lesson.id)} onOpen={onOpen} className={`sx-cp-tile${haloClass(lesson)}`}>
          <span data-face>
            <LessonFace lesson={lesson} />
          </span>
          {lesson.standing === 'finished' && <Tick />}
          <span className="sx-cp-tile-words">
            <span className="sx-cp-tile-eyebrow">Lesson {lesson.number}</span>
            <strong data-name>{lesson.name}</strong>
            {lesson.standing === 'current' && lesson.page !== null && <PagesBar lesson={lesson} />}
            <span className="sx-cp-tile-status">
              {lesson.standing === 'finished' && <Check size={14} strokeWidth={3.2} aria-hidden="true" />}
              {lessonLine(lesson)}
            </span>
          </span>
        </LessonLink>
      ))}
      <CardStop reading={reading} onCard={onCard} className="sx-cp-tile">
        <span data-face>
          <CourseCardFace courseId={courseId} courseName={courseName} earned={reading.standing === 'finished'} />
        </span>
        <span className="sx-cp-tile-words">
          <span className="sx-cp-tile-eyebrow">At the End</span>
          <strong data-name>Your Course Card</strong>
          <span className="sx-cp-tile-status">{cardLine(reading)}</span>
        </span>
      </CardStop>
    </section>
  )
}
