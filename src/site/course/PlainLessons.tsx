import { CardStop, CourseCardFace, LessonLink, PrimaryKey, cardLine, moveBetweenStops, type LessonsProps } from './lessonParts'
import { lessonLine } from './courseReading'
import type { CourseLayout } from './courseLayout'

/** A plain list of the lessons and the card, standing in for a layout while it is built. */
export function PlainLessons({ courseId, courseName, reading, primary, hrefOf, onOpen, onCard, layout }: LessonsProps & { layout: CourseLayout }) {
  return (
    <section className="sx-cp-lessons" aria-label="Lessons" data-testid="course-journey" data-layout={layout} onKeyDown={moveBetweenStops}>
      {reading.lessons.map(lesson => (
        <LessonLink key={lesson.id} lesson={lesson} href={hrefOf(lesson.id)} onOpen={onOpen} className="sx-cp-plain">
          <b>
            {lesson.number}. {lesson.name}
          </b>
          <small>{lessonLine(lesson)}</small>
        </LessonLink>
      ))}
      <CardStop reading={reading} onCard={onCard} className="sx-cp-plain">
        <span style={{ width: 40 }}>
          <CourseCardFace courseId={courseId} courseName={courseName} earned={reading.standing === 'finished'} />
        </span>
        <small>{cardLine(reading)}</small>
      </CardStop>
      {primary ? <PrimaryKey primary={primary} /> : null}
    </section>
  )
}
