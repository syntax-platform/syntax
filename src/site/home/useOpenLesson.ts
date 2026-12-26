import { useCallback } from 'react'
import { recordCourseProgressOpened, tellPagesLater, tellPagesNow } from '../courses'
import { logError, logInfo } from '../core/log'
import { dismissNotice, notify } from '../notice/notify'
import { installOfficialCourseById } from '../courses/installCourse'
import type { HomeCourseItem } from './homeData'

const NOTICE_ID = 'home-lesson-failed'

/** One lesson of a course; the course's next lesson when none is named. */
export interface LessonChoice {
  id: string
  name: string
}

export function lessonPath(course: HomeCourseItem, lessonId = course.nextLessonId): string {
  return `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(lessonId)}`
}

/** Opens a lesson, the course's next one unless another is named. A lesson a class set is added to this device the first time it is opened. */
export function useOpenLesson(
  onNavigate: (path: string) => void,
): (course: HomeCourseItem, lesson?: LessonChoice) => void {
  return useCallback(
    function open(course: HomeCourseItem, lesson: LessonChoice = { id: course.nextLessonId, name: course.nextLessonTitle }) {
      dismissNotice(NOTICE_ID)
      const about = { courseId: course.id, lessonId: lesson.id, source: 'home' }
      tellPagesLater()
      if (!course.inLibrary && !installOfficialCourseById(course.id)) {
        tellPagesNow()
        logError('course', 'course.lesson_open_failed', `${lesson.name} could not be added to this device.`, about)
        notify(`${lesson.name} didn't open`, {
          id: NOTICE_ID,
          source: 'home',
          testId: 'home-lesson-notice',
          tone: 'error',
          action: { label: 'Try Again', onPress: () => open(course, lesson) },
        })
        return
      }
      recordCourseProgressOpened(course.id, lesson.id)
      logInfo('course', 'course.lesson_opened', `Opened lesson "${lesson.name}".`, about)
      onNavigate(lessonPath(course, lesson.id))
    },
    [onNavigate],
  )
}
