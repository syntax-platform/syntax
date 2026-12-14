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
}

export type HomeLeadChoice =
  | {
      kind: 'lesson'
      course: HomeCourseItem
      verb: 'Continue' | 'Start'
      unavailableOffline: boolean
      loadError: boolean
    }
  | {
      kind: 'state'
      variant:
        | 'all-finished-none'
        | 'empty-library'
        | 'load-error'
    }

export interface HomeViewModel {
  lead: HomeLeadChoice
  /** The one row under the lead: the learner's other unfinished courses, or courses to add. */
  rowKind: 'next-up' | 'try-next' | null
  row: HomeCourseItem[]
  rowTotal: number
}

type HomeRow = Pick<HomeViewModel, 'rowKind' | 'row' | 'rowTotal'>

const ROW_SIZE = 5

function rowOf(rowKind: 'next-up' | 'try-next', courses: readonly HomeCourseItem[]): HomeRow {
  if (courses.length === 0) return { rowKind: null, row: [], rowTotal: 0 }
  return { rowKind, row: courses.slice(0, ROW_SIZE), rowTotal: courses.length }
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

/**
 * Home's one decision (EXPERIENCE.md section 7):
 * - Next Up (the lead) is the one thing to do next: the first unfinished course
 *   of your classes, in your class order, then your own courses.
 * - Try Next (the row) is only what you installed and have not started. It is
 *   never filled with courses you do not have.
 * - Nothing installed and no class: the required first step ('empty-library').
 */
export function buildHomeViewModel(input: {
  libraryCourses: readonly HomeCourseItem[]
  /** Courses of your classes, in class order (pinned classes first). */
  classCourses?: readonly HomeCourseItem[]
  offline: boolean
  loadError?: boolean
}): HomeViewModel {
  const { libraryCourses, classCourses = [], offline, loadError = false } = input

  if (loadError) {
    return { lead: { kind: 'state', variant: 'load-error' }, ...rowOf('try-next', []) }
  }

  const usable = (c: HomeCourseItem) => !(offline && c.needsConnection)

  const inProgress = libraryCourses
    .filter(isCourseInProgress)
    .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt || b.installedAt - a.installedAt)
  const notStarted = libraryCourses
    .filter(c => !isCourseFinished(c) && !isCourseInProgress(c))
    .sort((a, b) => b.installedAt - a.installedAt)

  const classLead = classCourses.find(c => !isCourseFinished(c) && usable(c)) ?? null

  if (!classLead && libraryCourses.length === 0) {
    return { lead: { kind: 'state', variant: 'empty-library' }, ...rowOf('try-next', []) }
  }

  let leadCourse: HomeCourseItem | null = classLead
  let unavailableOffline = false
  if (!leadCourse) {
    leadCourse = inProgress.find(usable) ?? notStarted.find(usable) ?? null
    if (!leadCourse) {
      const waiting = inProgress[0] ?? notStarted[0]
      if (!waiting) {
        return { lead: { kind: 'state', variant: 'all-finished-none' }, ...rowOf('try-next', []) }
      }
      leadCourse = waiting
      unavailableOffline = true
    }
  }

  const lead = leadCourse
  const verb: 'Continue' | 'Start' = isCourseInProgress(lead) ? 'Continue' : 'Start'
  const tryNext = notStarted.filter(c => c.id !== lead.id)

  return {
    lead: { kind: 'lesson', course: lead, verb, unavailableOffline, loadError: Boolean(lead.loadFailed) },
    ...rowOf('try-next', tryNext),
  }
}
