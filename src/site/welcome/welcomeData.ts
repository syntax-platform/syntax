import {
  getNextLessonForCourse,
  getSiteCourses,
  installSiteExtension,
  recordCourseProgressOpened,
  type SiteCourse,
} from '../courses'
import { logInfo } from '../core/log'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import type { LibraryCourse } from '../library/libraryModel'
import { recordRecentSearch } from '../search/searchData'
import { markHasHadCourse } from './welcomeRule'

export type WelcomeStateOverride =
  | 'ready'
  | 'loading'
  | 'first-failed'
  | 'all-failed'
  | 'offline'
  | 'long-names'

export interface WelcomeFeaturedLesson {
  sourceCourse: SiteCourse
  course: LibraryCourse
  lessonId: string
  lessonTitle: string
  lessonPath: string
  alreadyStarted: boolean
}

export function getWelcomeFeaturedLesson(opts?: {
  longNames?: boolean
  samples?: boolean
}): WelcomeFeaturedLesson | null {
  const { allKnown } = getSiteCourses({ samples: opts?.samples })
  const firstCourse = allKnown[0]
  if (!firstCourse) return null

  const next = getNextLessonForCourse(firstCourse)
  const completedCount = firstCourse.progress.completedLessonIds.length
  const alreadyStarted = completedCount > 0 || firstCourse.progress.lastOpenedLessonId !== null

  const baseCourse = siteCourseToLibraryCourse(firstCourse)
  const course: LibraryCourse = opts?.longNames
    ? {
        ...baseCourse,
        name: `${baseCourse.name} and Visual Exploration Across Multiple Dimensions`,
      }
    : baseCourse

  return {
    sourceCourse: firstCourse,
    course,
    lessonId: next.lessonId,
    lessonTitle: opts?.longNames
      ? `${next.lessonTitle}, Interactive Models, and Finding Patterns Step by Step`
      : next.lessonTitle,
    lessonPath: `/course/${encodeURIComponent(firstCourse.id)}/lesson/${encodeURIComponent(next.lessonId)}`,
    alreadyStarted,
  }
}

export function getWelcomeAlternativeCourses(opts?: {
  longNames?: boolean
  samples?: boolean
}): LibraryCourse[] {
  const { allKnown } = getSiteCourses({ samples: opts?.samples })
  return allKnown.slice(1, 3).map(course => {
    const lib = siteCourseToLibraryCourse(course)
    return opts?.longNames
      ? { ...lib, name: `${lib.name} with Interactive Models and Practice` }
      : lib
  })
}

export function startWelcomeFirstLesson(
  featured: WelcomeFeaturedLesson,
  onNavigate: (path: string) => void,
): void {
  const { sourceCourse } = featured
  installSiteExtension({
    id: sourceCourse.id,
    kind: 'course',
    name: sourceCourse.name,
    subject: sourceCourse.subject,
    author: sourceCourse.author,
    quietLine: sourceCourse.quietLine,
    cover: sourceCourse.cover,
    lessons: sourceCourse.lessons,
    doc: sourceCourse.doc,
    source: sourceCourse.isSample ? 'sample' : 'device',
    isSample: sourceCourse.isSample,
  })
  markHasHadCourse()
  recordCourseProgressOpened(sourceCourse.id, featured.lessonId)
  recordRecentSearch({
    id: `lesson:${sourceCourse.id}:${featured.lessonId}`,
    kind: 'lesson',
    title: featured.lessonTitle,
    meta: `Lesson in ${sourceCourse.name}`,
    path: featured.lessonPath,
    hue: featured.course.hue,
    art: featured.course.art,
  })
  logInfo('welcome', 'welcome.first_lesson_started', 'Started first lesson from Welcome.', {
    courseId: sourceCourse.id,
    lessonId: featured.lessonId,
  })
  onNavigate(featured.lessonPath)
}

export function readWelcomePreviewOverride(): {
  state?: WelcomeStateOverride
  seenAgain?: boolean
  signedIn?: boolean
} | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem('syntax.welcome.preview-mode')
    if (!raw) return null
    if (
      raw === 'loading' ||
      raw === 'first-failed' ||
      raw === 'all-failed' ||
      raw === 'offline' ||
      raw === 'long-names'
    ) {
      return { state: raw }
    }
    if (raw === 'seen-again') {
      return { state: 'ready', seenAgain: true }
    }
    if (raw === 'signed-in') {
      return { state: 'ready', signedIn: true }
    }
    if (raw === 'newcomer') {
      return { state: 'ready' }
    }
  } catch {
    // Ignore storage errors.
  }
  return null
}
