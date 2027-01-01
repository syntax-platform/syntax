import { useEffect } from 'react'
import type { NavigateOptions } from '../shell/place'
import { recordCourseProgressOpened, type SiteCourse } from '../courses'
import { addCourseToLibrary } from '../courses/installCourse'
import '../course/coursePage.css'
import { CoursePage } from '../course/CoursePage'
import { lessonToFinishFirst } from '../course/courseReading'
import { LessonScreen } from '../lesson/screen/LessonScreen'
import { inDevHome } from '../core/dev/devHome'
import { logInfo, logWarn } from '../core/log'
import { StateBlock } from '../ui/state'
import { lessonArrived } from '../shell/lessonArrival'
import { NotHerePage } from './Placeholders'
import type { FullPrefs, QuestionSide } from '../settings/settingsModel'

export interface CourseNoticeAction {
  label: string
  onPress: () => void
}

export interface CourseRemakePageProps {
  courseId: string
  lessonId: string | null
  course: SiteCourse | null
  /**
   * Whether the course is in this Library. One that is not opens only as its course page, a preview
   * that leads with Add and Start; its lessons say it is not in the Library and offer to add it.
   */
  inLibrary?: boolean
  onNavigate: (path: string, options?: NavigateOptions) => void
  /** Out of the lesson, to wherever it was opened from. */
  onBack: () => void
  onNotice?: (message: string, action?: CourseNoticeAction) => void
  /** Read only by the route's loading screen. */
  showSema?: boolean
  /** The lesson's top row can turn sounds off. Settings cannot be reached from inside a lesson. */
  soundOn?: boolean
  onSoundChange?: (next: boolean) => void
  questionSide?: QuestionSide
  onQuestionSideChange?: (next: QuestionSide) => void
  fullPrefs?: FullPrefs
  onFullPrefsChange?: (patch: Partial<FullPrefs>) => void
}

export function CourseRemakePage({
  courseId,
  lessonId,
  course,
  inLibrary = true,
  onNavigate,
  onBack,
  onNotice,
  soundOn = true,
  onSoundChange,
  questionSide,
  onQuestionSideChange,
  fullPrefs,
  onFullPrefsChange,
}: CourseRemakePageProps) {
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

  // A course in the Library opens there, as the open one.
  const bypassCoursePage = Boolean(course && !isLessonView && inLibrary)
  useEffect(() => {
    if (!bypassCoursePage) return
    onNavigate(`/library?course=${encodeURIComponent(courseId)}`, { replace: true, quiet: true })
  }, [bypassCoursePage, courseId, onNavigate])
  useEffect(() => {
    if (lessonId) lessonArrived()
  }, [courseId, lessonId])
  // A lesson is marked opened once it is on the page, so the Library's list never moves under the press.
  const plays = Boolean(matchedLesson && inLibrary && course?.enabled && !finishFirst)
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

  // In Dev a lesson opens from its address, and its course is put in the Library on the way.
  const addFirst = inDevHome() && Boolean(matchedLesson) && !inLibrary
  useEffect(() => {
    if (addFirst && course) addCourseToLibrary(course)
  }, [addFirst, course])

  useEffect(() => {
    if (!lessonId || !course || inLibrary || addFirst) return
    logInfo('course', 'course.lesson_not_in_library', 'A lesson of a course not in this Library was opened by its address.', { courseId: course.id, lessonId })
  }, [lessonId, course, inLibrary, addFirst])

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
  if (addFirst) return null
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
            label: 'Back to Library',
            onClick: () => onNavigate(`/library?course=${encodeURIComponent(courseId)}`),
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
    logInfo('navigation', 'navigation.lesson_closed', `Closed lesson "${lessonName ?? lessonId}".`, {
      courseId,
      ...(lessonId ? { lessonId } : {}),
    })
    onBack()
  }

  if (isLessonView && lessonId) {
    return (
      <LessonScreen
        key={lessonId}
        course={course}
        lessonId={lessonId}
        lessonName={lessonName ?? courseName}
        soundOn={soundOn}
        onSoundChange={onSoundChange}
        questionSide={questionSide}
        onQuestionSideChange={onQuestionSideChange}
        fullPrefs={fullPrefs}
        onFullPrefsChange={onFullPrefsChange}
        onNavigate={onNavigate}
        onClose={handleCloseLesson}
        closePath={libraryCoursePath}
        onNotice={message => onNotice?.(message)}
      />
    )
  }

  return <CoursePage course={course} onNavigate={onNavigate} onNotice={onNotice} />
}
