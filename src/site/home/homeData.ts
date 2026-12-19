import {
  finishedLessonCount,
  getNextLessonForCourse,
  type SiteCourse,
} from '../courses'
import type { CourseArtKind, CourseCoverHue } from '../components/CourseCover'

export interface HomeCourseItem {
  id: string
  name: string
  subject?: string | null
  hue: CourseCoverHue
  art: CourseArtKind
  completedLessons: number
  totalLessons: number
  /** True when at least one lesson has been opened and not all are finished. */
  hasOpenedLesson: boolean
  nextLessonId: string
  nextLessonTitle: string
  /** 1-based position of the next lesson in the course. */
  nextLessonNumber: number
  lastOpenedAt: number
  installedAt: number
  inLibrary: boolean
  needsConnection?: boolean
  loadFailed?: boolean
  disabled?: boolean
  /** Syntax made it. */
  official?: boolean
}

export function cleanDisplayWords(text: string): string {
  return text.replace(/\s*&\s*/g, ' and ').trim()
}

export function siteCourseToHomeItem(
  course: SiteCourse,
  inLibrary: boolean,
): HomeCourseItem {
  const next = getNextLessonForCourse(course)
  const completedLessons = finishedLessonCount(course)
  const totalLessons = course.lessons.length
  const lastOpenedAt = course.progress.lastOpenedAt ?? 0
  const hasOpenedLesson =
    completedLessons > 0 ||
    course.progress.lastOpenedLessonId !== null ||
    lastOpenedAt > 0

  return {
    id: course.id,
    name: cleanDisplayWords(course.name),
    subject: course.subject,
    hue: course.cover.hue,
    art: course.cover.art,
    completedLessons,
    totalLessons,
    hasOpenedLesson,
    nextLessonId: next.lessonId,
    nextLessonTitle: cleanDisplayWords(next.lessonTitle),
    nextLessonNumber: next.lessonNumber,
    lastOpenedAt,
    installedAt: course.addedAt,
    inLibrary,
    needsConnection: course.needsConnection ?? false,
    disabled: !course.enabled,
    official: course.isSample || course.author === 'Syntax',
  }
}

export function readInstalledHomeCourses(courses: readonly SiteCourse[]): HomeCourseItem[] {
  return courses
    .filter(course => course.enabled)
    .map(course => siteCourseToHomeItem(course, true))
}

export function buildTryNextCandidates(
  installedCourseIds: ReadonlySet<string>,
  availableCourses: readonly SiteCourse[],
): HomeCourseItem[] {
  const items: HomeCourseItem[] = []
  const seen = new Set<string>(installedCourseIds)

  for (const course of availableCourses) {
    if (seen.has(course.id)) continue
    seen.add(course.id)
    items.push(siteCourseToHomeItem(course, false))
  }

  return items
}

export function isCourseFinished(course: HomeCourseItem): boolean {
  return course.totalLessons > 0 && course.completedLessons >= course.totalLessons
}

export function isCourseInProgress(course: HomeCourseItem): boolean {
  if (isCourseFinished(course)) return false
  return course.completedLessons > 0 || course.hasOpenedLesson
}
