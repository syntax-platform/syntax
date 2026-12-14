import { useEffect } from 'react'
import type { SiteCourse } from '../courses'
import '../course/coursePage.css'
import { CoursePage } from '../course/CoursePage'
import { lessonToFinishFirst } from '../course/courseReading'
import { LessonScreen } from '../lesson/screen/LessonScreen'
import { DEFAULT_COURSE_ORIGIN, type CourseOrigin } from '../frame/routeState'
import { logInfo, logWarn } from '../core/log'
import { Island } from '../ui/island'
import { Key } from '../ui/key'
import { StateArt } from '../ui/state'
import { NotHerePage } from './Placeholders'
import { DEFAULT_COURSE_LAYOUT, shownCourseLayout, type CourseLayout } from '../course/courseLayout'

export interface CourseNoticeAction {
  label: string
  onPress: () => void
}

export interface CourseRemakePageProps {
  courseId: string
  lessonId: string | null
  course: SiteCourse | null
  origin?: CourseOrigin
  openedLessonFromCourse?: boolean
  /** True for a course on the list that this device does not have yet (map journey 3). */
  isAvailableToAdd?: boolean
  onGoBack?: () => void
  onNavigate: (path: string) => void
  onNotice?: (message: string, action?: CourseNoticeAction) => void
  /** Read only by the route's loading screen. */
  showSema?: boolean
  /** How the course page lays out its lessons, from Settings. */
  courseLayout?: CourseLayout
  /** The lesson's top row can turn sounds off. Settings cannot be reached from inside a lesson. */
  soundOn?: boolean
  onSoundChange?: (next: boolean) => void
}

/** The course whose lesson was on screen last, so its course page knows the learner came back from it. */
let lastLesson: { courseId: string; lessonId: string } | null = null

export function CourseRemakePage({
  courseId,
  lessonId,
  course,
  origin = DEFAULT_COURSE_ORIGIN,
  openedLessonFromCourse = false,
  isAvailableToAdd = false,
  courseLayout = DEFAULT_COURSE_LAYOUT,
  onGoBack,
  onNavigate,
  onNotice,
  soundOn = true,
  onSoundChange,
}: CourseRemakePageProps) {
  const matchedLesson = lessonId
    ? course?.lessons.find(item => item.id === lessonId) ?? null
    : null
  const isLessonView = Boolean(lessonId)
  const isUnknownLesson = Boolean(course && lessonId && !matchedLesson)
  const finishFirst = course && matchedLesson ? lessonToFinishFirst(course, matchedLesson.id) : null
  const lockedBy = finishFirst?.number ?? null
  const coursePath = `/course/${encodeURIComponent(courseId)}`
  useEffect(() => {
    if (!isUnknownLesson || !course || !lessonId) return
    logWarn(
      'navigation',
      'navigation.lesson_not_found',
      `Lesson "${lessonId}" was not found in course "${course.name}".`,
      { courseId: course.id, lessonId },
    )
  }, [isUnknownLesson, course, lessonId])

  useEffect(() => {
    if (lockedBy === null) return
    logInfo('course', 'course.lesson_locked', `A lesson that is still locked was opened by its address.`, { courseId, lessonId, opensAfter: lockedBy })
  }, [courseId, lessonId, lockedBy])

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
      <section className="sx-cp-state" data-testid="page-lesson-not-found">
        <Island className="sx-cp-state-card" role="status">
          <StateArt kind="not-found" />
          <h2 className="sx-cp-state-title">That lesson isn't in this course.</h2>
          <p className="sx-cp-state-desc">It may have moved, or the link may be wrong.</p>
          <div className="sx-cp-state-actions">
            <Key
              tone="ink"
              size="small"
              width="words"
              data-testid="lesson-not-found-back"
              onClick={() => onNavigate(coursePath)}
            >
              Back to Course
            </Key>
          </div>
        </Island>
      </section>
    )
  }

  if (finishFirst) {
    return (
      <section className="sx-cp-state" data-testid="page-lesson-locked">
        <Island className="sx-cp-state-card" role="status">
          <StateArt kind="not-found" />
          <h2 className="sx-cp-state-title">This lesson isn't open yet.</h2>
          <p className="sx-cp-state-desc">
            {`Finish Lesson ${finishFirst.number}, ${finishFirst.name.replace(/[.!]$/, '')}, and it opens.`}
          </p>
          <div className="sx-cp-state-actions">
            <Key
              tone="ink"
              size="small"
              width="words"
              data-testid="lesson-locked-back"
              onClick={() => onNavigate(coursePath)}
            >
              Back to Course
            </Key>
          </div>
        </Island>
      </section>
    )
  }

  const courseName = course.name
  const lessonName = matchedLesson?.name ?? null

  const handleCloseLesson = () => {
    const target = openedLessonFromCourse ? coursePath : origin.path
    logInfo('navigation', 'navigation.lesson_closed', `Closed lesson "${lessonName ?? lessonId}".`, {
      courseId,
      ...(lessonId ? { lessonId } : {}),
      targetPath: target,
      usedHistory: !openedLessonFromCourse && origin.fromHistory,
    })
    if (openedLessonFromCourse) {
      onNavigate(coursePath)
      return
    }
    if (onGoBack) {
      onGoBack()
      return
    }
    onNavigate(origin.path)
  }

  if (isLessonView && lessonId) {
    lastLesson = { courseId: course.id, lessonId }
    return (
      <LessonScreen
        key={lessonId}
        course={course}
        lessonId={lessonId}
        lessonName={lessonName ?? courseName}
        soundOn={soundOn}
        onSoundChange={onSoundChange}
        onNavigate={onNavigate}
        onClose={handleCloseLesson}
        closePath={openedLessonFromCourse ? coursePath : origin.path}
        onNotice={message => onNotice?.(message)}
      />
    )
  }

  return (
    <CoursePage
      course={course}
      layout={shownCourseLayout(courseLayout)}
      owned={!isAvailableToAdd}
      cameFromLesson={lastLesson?.courseId === course.id}
      finishedLesson={lastLesson?.courseId === course.id && course.progress.completedLessonIds.includes(lastLesson.lessonId)}
      onSeen={() => {
        lastLesson = null
      }}
      onNavigate={onNavigate}
      onNotice={onNotice}
    />
  )
}
