import { ArrowLeft } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import type { SiteCourse } from '../courses'
import { defaultResolveCourseName } from '../frame/routeState'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../log'
import { Sema } from '../sema/Sema'
import './courseRemake.css'

export interface CourseRemakePageProps {
  courseId: string
  lessonId: string | null
  course: SiteCourse | null
  onNavigate: (path: string) => void
  showSema?: boolean
}

export function CourseRemakePage({
  courseId,
  lessonId,
  course,
  onNavigate,
  showSema = true,
}: CourseRemakePageProps) {
  const courseName = course?.name ?? defaultResolveCourseName(courseId)
  const matchedLesson = lessonId
    ? course?.lessons.find(item => item.id === lessonId) ?? null
    : null
  const lessonName = matchedLesson?.name ?? (lessonId ? defaultResolveCourseName(lessonId) : null)
  const isLessonView = Boolean(lessonId)

  const coverCourse: CourseCoverCourse = course
    ? siteCourseToLibraryCourse(course)
    : {
        id: courseId,
        name: courseName,
        completedLessons: 0,
        totalLessons: 0,
        hasOpenedLesson: false,
        hue: 'blue',
        art: 'letter',
      }

  const coursePath = `/course/${encodeURIComponent(courseId)}`

  return (
    <section
      className={`sx-remake-page${isLessonView ? ' sx-remake-fullscreen' : ''}`}
      data-testid={isLessonView ? 'page-lesson-remake' : 'page-course-remake'}
    >
      {isLessonView && (
        <div className="sx-remake-back-row">
          <a
            href={`#${coursePath}`}
            className="sx-remake-back-link sx-pressable"
            data-testid="remake-back-course"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate(coursePath)
            }}
          >
            <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
            <span>Back to {courseName}</span>
          </a>
        </div>
      )}

      <div className="sx-remake-stage">
        <div className="sx-remake-visual">
          <div className="sx-remake-cover" aria-hidden="true">
            <CourseCover
              course={coverCourse}
              size="lead"
              showBadgeSlot={false}
              showProgressLine={false}
            />
          </div>
          {showSema && (
            <div className="sx-remake-sema" aria-hidden="true" data-testid="remake-sema">
              <Sema
                size={132}
                state="idle"
                expression="curious"
                shape="classic"
                tail="original"
                skin="blueberry"
                interactive={true}
                followCursor={false}
                lookAt={{ x: -0.15, y: 0.08 }}
                showTail={true}
                decorative={true}
              />
            </div>
          )}
        </div>

        <div className="sx-remake-copy">
          {isLessonView && <p className="sx-remake-kicker">{courseName}</p>}
          <h1 className="sx-remake-title">{lessonName ?? courseName}</h1>
          <p className="sx-remake-notice">
            The lesson player is being remade. Your place in this course is saved.
          </p>

          <div className="sx-remake-actions">
            {isLessonView ? (
              <a
                href={`#${coursePath}`}
                className="sx-site-btn-primary sx-pressable"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigate(coursePath)
                }}
              >
                Back to course
              </a>
            ) : null}
            <a
              href="#/library"
              className={
                isLessonView
                  ? 'sx-btn-outline sx-pressable'
                  : 'sx-site-btn-primary sx-pressable'
              }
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
                      logInfo('course', 'lesson.pressed', `Opened lesson "${lesson.name}".`, {
                        courseId: course.id,
                        lessonId: lesson.id,
                        lessonName: lesson.name,
                        source: 'course-page',
                      })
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
