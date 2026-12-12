// One of Syntax's own courses as a card: its planet, name, what it covers and a way straight in.
import { ArrowRight } from 'lucide-react'
import { Planet } from '../../site/ui/planet'
import { startCourseUrl } from '../shared/links'
import { courseSize, planetFor, type CourseSummary } from './courseList'

export interface CourseCardProps {
  course: CourseSummary
  /** The full card on the Courses page lists the lessons; the landing page's short card does not. */
  full?: boolean
}

export function CourseCard({ course, full = false }: CourseCardProps) {
  const titleId = `course-${course.id}`
  return (
    <article className="lp-course" data-full={full || undefined} aria-labelledby={titleId}>
      <div className="lp-course-top">
        <span className="lp-course-planet" aria-hidden="true">
          <Planet category={planetFor(course.subject)} size={full ? 64 : 52} initials="none" ariaLabel="" />
        </span>
        <span className="lp-course-meta">
          <span className="lp-course-subject">{course.subject}</span>
          <span className="lp-course-size">{courseSize(course)}</span>
        </span>
      </div>
      <h3 id={titleId} className="lp-course-name">
        {course.name}
      </h3>
      <p className="lp-course-text">{course.description}</p>
      {full && course.lessons.length > 0 && (
        <ol className="lp-course-lessons" aria-label={`Lessons in ${course.name}`}>
          {course.lessons.map((lesson, i) => (
            <li key={lesson.name}>
              <span className="lp-course-num" aria-hidden="true">
                {i + 1}
              </span>
              <span>{lesson.name}</span>
            </li>
          ))}
        </ol>
      )}
      <a className="lp-course-go" href={startCourseUrl(course.id)} aria-label={`Start ${course.name}`}>
        Start Course <ArrowRight size={16} aria-hidden="true" />
      </a>
    </article>
  )
}
