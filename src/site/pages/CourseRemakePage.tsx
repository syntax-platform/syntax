import { useEffect } from 'react'
import type { SiteCourse } from '../courses'
import '../course/coursePage.css'
import { CoursePage } from '../course/CoursePage'
import { lessonToFinishFirst } from '../course/courseReading'
import { LessonLoop } from '../lesson/loop/LessonLoop'
import { DEFAULT_COURSE_ORIGIN, type CourseOrigin } from '../frame/routeState'
import { logInfo, logWarn } from '../core/log'
import { StateBlock } from '../ui/state'
import { NotHerePage } from './Placeholders'
import { DEFAULT_COURSE_LAYOUT, type CourseLayout } from '../course/courseLayout'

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

/** The lesson on screen last, so its course page knows the learner came back from it, and if it was finished then. */
let lastLesson: { courseId: string; lessonId: string; finishedBefore: boolean } | null = null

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
        <StateBlock
          art="not-found"
          title="That lesson isn't in this course."
          description="It may have moved, or the link may be wrong."
          primaryAction={{
            label: 'Back to Course',
            onClick: () => onNavigate(coursePath),
            variant: 'primary',
            testId: 'lesson-not-found-back',
          }}
          role="status"
        />
      </section>
    )
  }

  if (finishFirst) {
    return (
      <section className="sx-cp-state" data-testid="page-lesson-locked">
        <StateBlock
          art="not-found"
          title="This lesson isn't open yet."
          description={`Finish Lesson ${finishFirst.number}, ${finishFirst.name.replace(/[.!]$/, '')}, and it opens.`}
          primaryAction={{
            label: 'Back to Course',
            onClick: () => onNavigate(coursePath),
            variant: 'primary',
            testId: 'lesson-locked-back',
          }}
          role="status"
        />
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
    if (lastLesson?.courseId !== course.id || lastLesson.lessonId !== lessonId) {
      lastLesson = { courseId: course.id, lessonId, finishedBefore: course.progress.completedLessonIds.includes(lessonId) }
    }
    return (
      <LessonLoop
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
      layout={courseLayout}
      owned={!isAvailableToAdd}
      cameFrom={
        lastLesson?.courseId === course.id
          ? {
              lessonId: lastLesson.lessonId,
              finishedNow: !lastLesson.finishedBefore && course.progress.completedLessonIds.includes(lastLesson.lessonId),
            }
          : null
      }
      onSeen={() => {
        lastLesson = null
      }}
      onNavigate={onNavigate}
      onNotice={onNotice}
    />
  )
}
