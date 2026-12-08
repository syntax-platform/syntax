import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import {
  getNextLessonForCourse,
  recordCourseProgressOpened,
  setSiteExtensionEnabled,
  type SiteCourse,
} from '../courses'
import { DEFAULT_COURSE_ORIGIN, type CourseOrigin } from '../frame/routeState'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo, logWarn } from '../log'
import { Sema } from '../sema/Sema'
import { Button } from '../ui/action'
import { Island } from '../ui/island'
import { StateBlock } from '../ui/state'
import { NotHerePage } from './Placeholders'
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
  const matchedLesson = lessonId
    ? course?.lessons.find(item => item.id === lessonId) ?? null
    : null
  const isLessonView = Boolean(lessonId)
  const isUnknownLesson = Boolean(course && lessonId && !matchedLesson)
  const coursePath = `/course/${encodeURIComponent(courseId)}`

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

  useEffect(() => {
    if (!isUnknownLesson || !course || !lessonId) return
    logWarn(
      'navigation',
      'navigation.lesson_not_found',
      `Lesson "${lessonId}" was not found in course "${course.name}".`,
      { courseId: course.id, lessonId },
    )
  }, [isUnknownLesson, course, lessonId])

  // C51: unknown course URL renders the shared not-found state rather than a fabricated course title.
  if (!course) {
    return (
      <NotHerePage
        path={lessonId ? `${coursePath}/lesson/${encodeURIComponent(lessonId)}` : coursePath}
        onNavigate={onNavigate}
      />
    )
  }

  // C51: unknown lesson inside a known course offers a single Back to course recovery.
  if (isUnknownLesson) {
    return (
      <section className="sx-remake-page" data-testid="page-lesson-not-found">
        <StateBlock
          art="not-found"
          title="That lesson isn't in this course."
          description="It may have moved, or the link may be wrong."
          primaryAction={{
            label: 'Back to course',
            onClick: () => onNavigate(coursePath),
            variant: 'primary',
            testId: 'lesson-not-found-back',
          }}
          role="status"
        />
      </section>
    )
  }

  const courseName = course.name
  const lessonName = matchedLesson?.name ?? null
  const coverCourse: CourseCoverCourse = siteCourseToLibraryCourse(course)

  const doneCount = course.lessons.filter(item =>
    course.progress.completedLessonIds.includes(item.id),
  ).length
  const totalCount = course.lessons.length
  const nextLesson = totalCount > 0 ? getNextLessonForCourse(course) : null
  const nextLessonPath = nextLesson
    ? `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(nextLesson.lessonId)}`
    : null
  const primaryLessonVerb =
    doneCount >= totalCount && totalCount > 0
      ? 'Review'
      : doneCount > 0 || course.progress.lastOpenedLessonId !== null
        ? 'Continue'
        : 'Start'

  const courseProgressLine =
    totalCount === 0
      ? course.quietLine ?? ''
      : doneCount === 0
        ? `${totalCount} ${totalCount === 1 ? 'lesson' : 'lessons'}. ${course.quietLine ?? ''}`.trim()
        : doneCount >= totalCount
          ? `All ${totalCount} lessons finished.`
          : `${doneCount} of ${totalCount} lessons finished.`
  const backLabel = `Back to ${origin.label}`
  const isOriginLibrary = origin.path === '/library' || origin.path.startsWith('/library?')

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

  const handleOpenNextLesson = () => {
    if (!nextLesson || !nextLessonPath) return
    recordCourseProgressOpened(course.id, nextLesson.lessonId)
    logInfo('course', 'course.lesson_opened', `Opened lesson "${nextLesson.lessonTitle}".`, {
      courseId: course.id,
      lessonId: nextLesson.lessonId,
      lessonName: nextLesson.lessonTitle,
      source: 'course-primary',
    })
    onNavigate(nextLessonPath)
  }

  const isTurnedOff = !course.enabled

  const handleTurnOn = () => {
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

  if (isTurnedOff) {
    return (
      <section className="sx-remake-page" data-testid="course-turned-off">
        <Island as="div" className="sx-remake-stage">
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
              <Button variant="primary" data-testid="course-turn-on" onClick={handleTurnOn}>
                Turn on
              </Button>

              <a
                href="#/settings/extensions"
                className="sx-action-btn is-outline sx-pressable"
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
                className="sx-action-btn is-quiet sx-pressable"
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
        </Island>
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
            className="sx-action-btn is-quiet sx-remake-back-link sx-pressable"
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
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            <span>{openedLessonFromCourse ? `Back to ${courseName}` : backLabel}</span>
          </a>
        </div>
      )}

      <Island as="div" className="sx-remake-stage">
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
          ) : (
            <p className="sx-remake-notice" data-testid="course-progress-line">
              {courseProgressLine}
            </p>
          )}

          {/* C42: Course primary action opens the next available lesson; lesson stub keeps only the single top quiet back link. */}
          {!isLessonView && (
            <div className="sx-remake-actions">
              {nextLesson && nextLessonPath && (
                <a
                  href={`#${nextLessonPath}`}
                  className="sx-action-btn is-primary sx-pressable"
                  aria-label={`${primaryLessonVerb}, ${nextLesson.lessonTitle}`}
                  data-testid="course-primary-action"
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    handleOpenNextLesson()
                  }}
                >
                  {primaryLessonVerb}
                </a>
              )}

              <a
                href={`#${origin.path}`}
                className="sx-action-btn is-quiet sx-pressable"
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
          )}
        </div>
      </Island>

      {!isLessonView && course.lessons.length > 0 && (
        <div className="sx-remake-lessons">
          <h2 className="sx-remake-lessons-heading">Lessons in this course</h2>
          <ol className="sx-remake-lessons-list">
            {course.lessons.map((lesson, idx) => {
              const lessonPath = `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(lesson.id)}`
              return (
                <li key={lesson.id}>
                  <a
                    href={`#${lessonPath}`}
                    className="sx-remake-lesson-link"
                    onClick={event => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      recordCourseProgressOpened(course.id, lesson.id)
                      logInfo('course', 'course.lesson_opened', `Opened lesson "${lesson.name}".`, {
                        courseId: course.id,
                        lessonId: lesson.id,
                        lessonName: lesson.name,
                        source: 'course-page',
                      })
                      onNavigate(lessonPath)
                    }}
                  >
                    <span className="sx-remake-lesson-name">{lesson.name}</span>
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
