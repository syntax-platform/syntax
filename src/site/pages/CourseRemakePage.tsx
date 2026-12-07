import { ArrowLeft } from 'lucide-react'
import { CourseCover } from '../components/CourseCover'
import type { SiteCourse } from '../courses'
import { defaultResolveCourseName } from '../frame/routeState'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import './courseRemake.css'

export interface CourseRemakePageProps {
  courseId: string
  lessonId: string | null
  course: SiteCourse | null
  onNavigate: (path: string) => void
}

export function CourseRemakePage({
  courseId,
  lessonId,
  course,
  onNavigate,
}: CourseRemakePageProps) {
  const courseName = course?.name ?? defaultResolveCourseName(courseId)
  const matchedLesson = lessonId
    ? course?.lessons.find(item => item.id === lessonId) ?? null
    : null
  const lessonName = matchedLesson?.name ?? (lessonId ? defaultResolveCourseName(lessonId) : null)
  const isLessonView = Boolean(lessonId)

  const coverCourse = course ? siteCourseToLibraryCourse(course) : null

  return (
    <section
      className={`sx-remake-page${isLessonView ? ' sx-remake-fullscreen' : ''}`}
      data-testid={isLessonView ? 'page-lesson-remake' : 'page-course-remake'}
    >
      {isLessonView && (
        <div className="sx-remake-back-row">
          <a
            href={`#/course/${encodeURIComponent(courseId)}`}
            className="sx-remake-back-link sx-pressable"
            data-testid="remake-back-course"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate(`/course/${encodeURIComponent(courseId)}`)
            }}
          >
            <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
            <span>Back to {courseName}</span>
          </a>
        </div>
      )}

      <div className="sx-remake-card">
        {coverCourse && (
          <div className="sx-remake-cover" aria-hidden="true">
            <CourseCover
              course={coverCourse}
              showBadgeSlot={false}
              showProgressLine={false}
            />
          </div>
        )}

        {isLessonView && <p className="sx-remake-kicker">{courseName}</p>}
        <h1 className="sx-remake-title">{lessonName ?? courseName}</h1>

        {!isLessonView && course?.quietLine && (
          <p className="sx-remake-quiet">{course.quietLine}</p>
        )}

        <p className="sx-remake-notice">
          The lesson player is being remade. Lessons will open here once the new player is ready.
        </p>

        <div className="sx-remake-actions">
          <a
            href="#/library"
            className="sx-btn-outline sx-pressable"
            data-testid="remake-back-library"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/library')
            }}
          >
            Back to Library
          </a>
          <a
            href="#/"
            className="sx-btn-quiet sx-pressable"
            data-testid="remake-go-home"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/')
            }}
          >
            Go Home
          </a>
        </div>
      </div>

      {!isLessonView && course && course.lessons.length > 0 && (
        <div className="sx-remake-lessons">
          <h2 className="sx-remake-lessons-heading">Lessons in this course</h2>
          <ol className="sx-remake-lessons-list">
            {course.lessons.map((lesson, idx) => {
              const lessonPath = `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(lesson.id)}`
              return (
                <li key={lesson.id}>
                  <a
                    href={`#${lessonPath}`}
                    className="sx-remake-lesson-link sx-pressable"
                    onClick={event => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      onNavigate(lessonPath)
                    }}
                  >
                    <span>{lesson.name}</span>
                    <span className="sx-remake-lesson-num">Lesson {idx + 1}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}
