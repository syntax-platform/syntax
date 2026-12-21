import { useEffect } from 'react'
import { useLab } from '../core/labs'
import { recordCourseProgressOpened, type SiteCourse } from '../courses'
import { addCourseToLibrary } from '../courses/installCourse'
import '../course/coursePage.css'
import { CoursePage } from '../course/CoursePage'
import { lessonToFinishFirst } from '../course/courseReading'
import { LessonScreen } from '../lesson/screen/LessonScreen'
import { DEFAULT_COURSE_ORIGIN, type CourseOrigin } from '../frame/routeState'
import { logInfo, logWarn } from '../core/log'
import { StateBlock } from '../ui/state'
import { lessonArrived } from '../shell/lessonDoor'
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
  /**
   * Whether the course is in this Library. One that is not opens only as its course page, a preview
   * that leads with Add and Start; its lessons say it is not in the Library and offer to add it.
   */
  inLibrary?: boolean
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
  inLibrary = true,
  courseLayout = DEFAULT_COURSE_LAYOUT,
  onGoBack,
  onNavigate,
  onNotice,
  soundOn = true,
  onSoundChange,
}: CourseRemakePageProps) {
  const newLibrary = useLab('newLibrary')
  const matchedLesson = lessonId
    ? course?.lessons.find(item => item.id === lessonId) ?? null
    : null
  const isLessonView = Boolean(lessonId)
  const isUnknownLesson = Boolean(course && lessonId && !matchedLesson)
  const isCourseDisabled = Boolean(isLessonView && course && inLibrary && !course.enabled)
  const finishFirst = course && matchedLesson ? lessonToFinishFirst(course, matchedLesson.id) : null
  const lockedBy = finishFirst?.number ?? null
  const coursePath = `/course/${encodeURIComponent(courseId)}`
  const libraryCoursePath = `/library?course=${encodeURIComponent(courseId)}${lessonId ? `&lesson=${encodeURIComponent(lessonId)}` : ''}`

  // When New Library lab is enabled, bypass CoursePage for courses in the Library and open New Library with it selected.
  const bypassCoursePage = Boolean(newLibrary && course && !isLessonView && inLibrary)
  useEffect(() => {
    if (!bypassCoursePage) return
    onNavigate(`/library?course=${encodeURIComponent(courseId)}`)
  }, [bypassCoursePage, courseId, onNavigate])
  useEffect(() => {
    if (lessonId) lessonArrived()
  }, [courseId, lessonId])
  // The full-screen Syntax marks a lesson opened once it is on the page, so the Library's list never moves under the press.
  const plays = Boolean(newLibrary && matchedLesson && inLibrary && course?.enabled && !finishFirst)
  useEffect(() => {
    if (plays && lessonId) recordCourseProgressOpened(courseId, lessonId)
  }, [plays, courseId, lessonId])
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
    if (!lessonId || !course || inLibrary) return
    logInfo('course', 'course.lesson_not_in_library', 'A lesson of a course not in this Library was opened by its address.', { courseId: course.id, lessonId })
  }, [lessonId, course, inLibrary])

  useEffect(() => {
    if (!isCourseDisabled || !course || !lessonId) return
    logInfo('course', 'course.lesson_course_disabled', 'A lesson inside a turned-off course was opened by its address.', { courseId: course.id, lessonId })
  }, [isCourseDisabled, course, lessonId])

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
            testId: 'lesson-not-found-back',
          }}
          role="status"
        />
      </section>
    )
  }

  // A lesson plays only for a course in this Library, so nothing is saved for a course the account does not have.
  if (isLessonView && !inLibrary) {
    const addAndOpen = () => {
      const added = addCourseToLibrary(course)
      if (!added.ok) {
        logWarn('add', 'add.install_failed', `Could not add ${course.name}.`, { id: course.id, error: added.error, source: 'lesson-not-in-library' })
        onNotice?.(`${course.name} didn't add. Try again`)
        return
      }
      logInfo('add', 'add.item_added', `Added ${course.name}.`, { id: course.id, kind: 'course', source: 'lesson-not-in-library' })
      onNavigate(finishFirst ? coursePath : `${coursePath}/lesson/${encodeURIComponent(lessonId!)}`)
    }
    return (
      <section className="sx-cp-state" data-testid="page-lesson-not-in-library">
        <StateBlock
          art="not-found"
          title="This course isn't in your Library."
          description={`Add ${course.name.replace(/[.!]$/, '')} to start this lesson.`}
          primaryAction={{ label: 'Add It', onClick: addAndOpen, testId: 'lesson-not-in-library-add' }}
          secondaryAction={{ label: 'See the Course', onClick: () => onNavigate(coursePath), testId: 'lesson-not-in-library-course' }}
          role="status"
        />
      </section>
    )
  }

  if (isCourseDisabled) {
    return (
      <section className="sx-cp-state" data-testid="page-lesson-course-disabled">
        <StateBlock
          art="not-found"
          title="This course is turned off."
          description={`Turn on ${course.name.replace(/[.!]$/, '')} on its course page to open this lesson. Your progress is safe.`}
          primaryAction={{
            label: 'Back to Course',
            onClick: () => onNavigate(coursePath),
            testId: 'lesson-disabled-back',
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
            label: newLibrary ? 'Back to Library' : 'Back to Course',
            onClick: () => onNavigate(newLibrary ? `/library?course=${encodeURIComponent(courseId)}` : coursePath),
            testId: 'lesson-locked-back',
          }}
          role="status"
        />
      </section>
    )
  }

  if (bypassCoursePage) return null

  const courseName = course.name
  const lessonName = matchedLesson?.name ?? null

  const handleCloseLesson = () => {
    if (newLibrary) {
      logInfo('navigation', 'navigation.lesson_closed', `Closed lesson "${lessonName ?? lessonId}".`, {
        courseId,
        ...(lessonId ? { lessonId } : {}),
        targetPath: libraryCoursePath,
        usedHistory: false,
      })
      onNavigate(libraryCoursePath)
      return
    }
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
        closePath={newLibrary ? libraryCoursePath : openedLessonFromCourse ? coursePath : origin.path}
        onNotice={message => onNotice?.(message)}
      />
    )
  }

  return (
    <CoursePage
      course={course}
      layout={shownCourseLayout(courseLayout)}
      owned={inLibrary}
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
