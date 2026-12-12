import { Check } from 'lucide-react'
import { lessonLine, progressLine } from './courseReading'
import {
  CardStop, CourseCardFace, LessonFace, LessonLink, haloClass, moveBetweenStops, PagesBar, PrimaryKey, Tick,
  type LessonsProps,
} from './lessonParts'
import './nextLesson.css'

export function NextLesson(props: LessonsProps) {
  const { courseId, courseName, reading, primary, hrefOf, onOpen, onCard } = props
  const { lessons, standing } = reading
  const earned = standing === 'finished'
  const start = standing === 'not-started' || standing === 'not-added'
  const next = lessons.find(lesson => lesson.id === reading.next?.lessonId)
    ?? lessons.find(lesson => lesson.standing === 'current')
  const card = <CourseCardFace courseId={courseId} courseName={courseName} earned={earned} />

  return (
    <section aria-label="Lessons" data-testid="course-journey" data-layout="next" onKeyDown={moveBetweenStops}>
      <div className="sx-cp-hero" data-testid="course-hero">
        <div className="sx-cp-hero-picture">{next ? <LessonFace lesson={next} /> : card}</div>
        <div className="sx-cp-hero-body">
          <small>
            {next ? `${start ? 'Start Here' : 'Up Next'} · Lesson ${next.number} of ${lessons.length}` : 'Course Finished'}
          </small>
          <h2>{next ? next.name : `You Earned the ${courseName} Card`}</h2>
          {next?.page && <PagesBar lesson={next} />}
          <p>{next ? lessonLine(next) : progressLine(reading)}</p>
          {primary && <PrimaryKey primary={primary} />}
        </div>
      </div>
      <h3 className="sx-cp-all">All Lessons</h3>
      <ol className="sx-cp-strip">
        {lessons.map(lesson => (
          <li key={lesson.id}>
            <LessonLink className={`sx-cp-chip${haloClass(lesson)}`} lesson={lesson} href={hrefOf(lesson.id)} onOpen={onOpen}>
              <span data-face><LessonFace lesson={lesson} /></span>
              {lesson.standing === 'finished' && <Tick />}
              <span className="sx-cp-chip-words">
                <small>Lesson {lesson.number}</small>
                <b data-name>{lesson.name}</b>
                <small>
                  {lesson.standing === 'finished' && <Check aria-hidden="true" size={14} strokeWidth={3.2} />}
                  {lessonLine(lesson)}
                </small>
              </span>
            </LessonLink>
          </li>
        ))}
        <li>
          <CardStop className="sx-cp-chip" reading={reading} onCard={onCard}>
            <span data-face>{card}</span>
            <span className="sx-cp-chip-words">
              <small>At the End</small>
              <b data-name>Your Course Card</b>
              <small>{earned ? 'Earned' : 'Not yet earned'}</small>
            </span>
          </CardStop>
        </li>
      </ol>
    </section>
  )
}
