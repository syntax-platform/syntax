import { useRegistryStore } from '../../core/registry'
import { OFFICIAL_BY_ID } from '../../packages/catalog'
import { MPM2D_LESSON_INDEX, readMpm2dProgressSummary } from '../../packages/courseMeta'
import { logInfo } from '../log'
import { recordCourseOpened } from '../library/libraryData'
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
  course: LibraryCourse
  lessonId: string
  lessonTitle: string
  lessonPath: string
  alreadyStarted: boolean
}

export function getWelcomeFeaturedLesson(opts?: {
  longNames?: boolean
}): WelcomeFeaturedLesson {
  const summary = readMpm2dProgressSummary()
  const firstStub = MPM2D_LESSON_INDEX[0]!
  const alreadyStarted = summary.completedCount > 0 || summary.hasResume
  const targetLessonId = alreadyStarted ? summary.nextLessonId : firstStub.id
  const targetLessonTitle = alreadyStarted ? summary.nextLessonTitle : firstStub.title

  const course: LibraryCourse = {
    id: 'mpm2d-analytic-geometry',
    name: opts?.longNames
      ? 'Analytic Geometry and Coordinate Proofs in Two Dimensions'
      : 'Analytic Geometry',
    subject: 'Math',
    author: 'Syntax',
    completedLessons: summary.completedCount,
    totalLessons: summary.totalLessons,
    hasOpenedLesson: alreadyStarted,
    lastOpenedAt: null,
    addedAt: 0,
    finishedAt: null,
    hue: 'blue',
    art: 'slope',
  }

  return {
    course,
    lessonId: targetLessonId,
    lessonTitle: opts?.longNames
      ? 'Slopes, Perpendicular Lines, and Finding Shortest Distance on the Plane'
      : targetLessonTitle,
    lessonPath: `/course/mpm2d-analytic-geometry/lesson/${encodeURIComponent(targetLessonId)}`,
    alreadyStarted,
  }
}

export function getWelcomeAlternativeCourses(opts?: {
  longNames?: boolean
}): LibraryCourse[] {
  return [
    {
      id: 'thinking-in-code',
      name: opts?.longNames
        ? 'Thinking in Code with Interactive Grids and Repeating Patterns'
        : 'Thinking in Code',
      subject: 'Computer science',
      author: 'Syntax',
      completedLessons: 0,
      totalLessons: 4,
      hasOpenedLesson: false,
      lastOpenedAt: null,
      addedAt: 0,
      finishedAt: null,
      hue: 'violet',
      art: 'path',
    },
    {
      id: 'pre-algebra',
      name: opts?.longNames
        ? 'Solving Equations and Visual Algebra Foundations'
        : 'Solving Equations',
      subject: 'Math',
      author: 'Syntax',
      completedLessons: 0,
      totalLessons: 10,
      hasOpenedLesson: false,
      lastOpenedAt: null,
      addedAt: 0,
      finishedAt: null,
      hue: 'teal',
      art: 'wave',
    },
  ]
}

export function startWelcomeFirstLesson(
  featured: WelcomeFeaturedLesson,
  onNavigate: (path: string) => void,
): void {
  const manifest = OFFICIAL_BY_ID.get(featured.course.id)
  if (manifest) {
    useRegistryStore.getState().installPackage(manifest, {
      source: 'official',
      skipSignInCheck: true,
    })
  }
  markHasHadCourse()
  recordCourseOpened(featured.course.id)
  recordRecentSearch({
    id: `lesson:${featured.course.id}:${featured.lessonId}`,
    kind: 'lesson',
    title: featured.lessonTitle,
    meta: `Lesson in ${featured.course.name}`,
    path: featured.lessonPath,
    hue: featured.course.hue,
    art: featured.course.art,
  })
  logInfo('welcome', 'welcome.first_lesson_started', 'Started first lesson from Welcome.', {
    courseId: featured.course.id,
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
    // ignore
  }
  return null
}
