import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import { setSiteExtensionEnabled, type SiteCourse } from '../courses'
import {
  DEFAULT_COURSE_ORIGIN,
  defaultResolveCourseName,
  type CourseOrigin,
} from '../frame/routeState'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../log'
import { Sema } from '../sema/Sema'
import './courseRemake.css'

export interface CourseRemakePageProps {
  courseId: string
  lessonId: string | null
  course: SiteCourse | null
  origin?: CourseOrigin
  openedLessonFromCourse?: boolean
  onGoBack?: () => void
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  showSema?: boolean
}

export function CourseRemakePage({
  courseId,
  lessonId,
  course,
  origin = DEFAULT_COURSE_ORIGIN,
  openedLessonFromCourse = false,
  onGoBack,
  onNavigate,
  onNotice,
  showSema = true,
}: CourseRemakePageProps) {
  const courseName = course?.name ?? defaultResolveCourseName(courseId)
  const matchedLesson = lessonId
    ? course?.lessons.find(item => item.id === lessonId) ?? null
    : null
  const lessonName = matchedLesson?.name ?? (lessonId ? defaultResolveCourseName(lessonId) : null)
  const isLessonView = Boolean(lessonId)
  const [compactCourseSema, setCompactCourseSema] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 480px)').matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 480px)')
    const onChange = () => setCompactCourseSema(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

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
  const doneCount = course
    ? course.lessons.filter(item => course.progress.completedLessonIds.includes(item.id)).length
    : 0
  const totalCount = course?.lessons.length ?? 0
  const courseProgressLine =
    totalCount === 0
      ? course?.quietLine ?? ''
      : doneCount === 0
        ? `${totalCount} ${totalCount === 1 ? 'lesson' : 'lessons'}. ${course?.quietLine ?? ''}`.trim()
        : doneCount >= totalCount
          ? `All ${totalCount} lessons finished.`
          : `${doneCount} of ${totalCount} lessons finished.`
  const backLabel = `Back to ${origin.label}`
  const isOriginLibrary = origin.path === '/library' || origin.path.startsWith('/library?')
  const isOriginHome = origin.path === '/' || origin.path.startsWith('/?')

  const handleBackToOrigin = () => {
    logInfo('navigation', 'navigation.back_pressed', `Returned to ${origin.label}.`, {
      from: isLessonView ? 'lesson' : 'course',
      courseId,
      ...(lessonId ? { lessonId } : {}),
      targetPath: origin.path,
      usedHistory: origin.fromHistory,
    })
    if (onGoBack) {
      onGoBack()
      return
    }
    onNavigate(origin.path)
  }

  const isTurnedOff = Boolean(course && !course.enabled)

  const handleTurnOn = () => {
    if (!course) return
    setSiteExtensionEnabled(course.id, true)
    logInfo(
      'extensions',
      'extensions.turned_on',
      `${course.name} turned on.`,
      { kind: 'course', source: 'course-page' },
      { id: course.id },
    )
    onNotice?.(`${course.name} is on`)
  }

  if (isTurnedOff && course) {
    return (
      <section className="sx-remake-page" data-testid="course-turned-off">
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
          </div>

          <div className="sx-remake-copy">
            <p className="sx-remake-kicker">Turned off</p>
            <h1 className="sx-remake-title">{courseName}</h1>
            <p className="sx-remake-notice">
              This course is turned off. Turn it back on to open its lessons. Your progress is still saved.
            </p>

            <div className="sx-remake-actions">
              <button
                type="button"
                className="sx-site-btn-primary sx-pressable"
                data-testid="course-turn-on"
                onClick={handleTurnOn}
              >
                Turn on
              </button>

              <a
                href="#/settings/extensions"
                className="sx-btn-outline sx-pressable"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigate('/settings/extensions')
                }}
              >
                Extensions
              </a>

              <a
                href={`#${origin.path}`}
                className="sx-btn-quiet sx-pressable"
                data-testid={isOriginLibrary ? 'remake-back-library' : 'remake-back-origin'}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  handleBackToOrigin()
                }}
              >
                {backLabel}
              </a>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className={`sx-remake-page${isLessonView ? ' sx-remake-fullscreen' : ''}`}
      data-testid={isLessonView ? 'page-lesson-remake' : 'page-course-remake'}
    >
      {isLessonView && (
        <div className="sx-remake-back-row">
          <a
            href={`#${openedLessonFromCourse ? coursePath : origin.path}`}
            className="sx-remake-back-link sx-pressable"
            data-testid="remake-back-course"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              if (openedLessonFromCourse) {
                onNavigate(coursePath)
              } else {
                handleBackToOrigin()
              }
            }}
          >
            <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
            <span>{openedLessonFromCourse ? `Back to ${courseName}` : backLabel}</span>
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
                size={compactCourseSema ? 96 : 128}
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
          {isLessonView ? (
            <p className="sx-remake-notice">
              The lesson player is being remade. Your place in this course is saved.
            </p>
          ) : course ? (
            <p className="sx-remake-notice" data-testid="course-progress-line">
              {courseProgressLine}
            </p>
          ) : null}

          <div className="sx-remake-actions">
            {isLessonView && openedLessonFromCourse ? (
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
            ) : (
              <a
                href={`#${origin.path}`}
                className="sx-site-btn-primary sx-pressable"
                data-testid={isOriginLibrary ? 'remake-back-library' : 'remake-back-origin'}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  handleBackToOrigin()
                }}
              >
                {backLabel}
              </a>
            )}

            {(isLessonView && openedLessonFromCourse || !isOriginLibrary) && (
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
            )}

            {!isOriginHome && (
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
            )}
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
                      logInfo('course', 'course.lesson_opened', `Opened lesson "${lesson.name}".`, {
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
