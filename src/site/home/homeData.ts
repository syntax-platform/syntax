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
        | 'all-finished-with-try-next'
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

export function buildHomeViewModel(input: {
  libraryCourses: readonly HomeCourseItem[]
  tryNextCourses: readonly HomeCourseItem[]
  offline: boolean
  tryNextFailed?: boolean
  loadError?: boolean
}): HomeViewModel {
  const { libraryCourses, tryNextCourses, offline, tryNextFailed = false, loadError = false } = input

  if (loadError) {
    return {
      lead: { kind: 'state', variant: 'load-error' },
      ...rowOf('try-next', []),
    }
  }

  const onOffer = offline || tryNextFailed ? [] : tryNextCourses

  if (libraryCourses.length === 0) {
    // Nothing saved yet: lead with the first course on offer, so a visitor can try a lesson straight away.
    const [offer, ...rest] = onOffer
    if (offer) {
      return {
        lead: { kind: 'lesson', course: offer, verb: 'Start', unavailableOffline: false, loadError: false },
        ...rowOf('try-next', rest),
      }
    }
    return {
      lead: { kind: 'state', variant: 'empty-library' },
      ...rowOf('try-next', onOffer),
    }
  }

  const inProgress = libraryCourses
    .filter(isCourseInProgress)
    .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt || b.installedAt - a.installedAt)

  const notStarted = libraryCourses
    .filter(c => !isCourseFinished(c) && !isCourseInProgress(c))
    .sort((a, b) => b.installedAt - a.installedAt)

  const allFinished = inProgress.length === 0 && notStarted.length === 0
  if (allFinished) {
    return {
      lead: {
        kind: 'state',
        variant:
          onOffer.length > 0 ? 'all-finished-with-try-next' : 'all-finished-none',
      },
      ...rowOf('try-next', onOffer),
    }
  }

  let leadCourse: HomeCourseItem | null = null
  let leadVerb: 'Continue' | 'Start' = 'Continue'
  let unavailableOffline = false

  if (inProgress.length > 0) {
    const usableInProgress = offline
      ? inProgress.find(c => !c.needsConnection)
      : inProgress[0]
    if (usableInProgress) {
      leadCourse = usableInProgress
      leadVerb = 'Continue'
    } else {
      const usableNotStarted = offline ? notStarted.find(c => !c.needsConnection) : undefined
      if (usableNotStarted) {
        leadCourse = usableNotStarted
        leadVerb = 'Start'
      } else {
        leadCourse = inProgress[0]!
        leadVerb = 'Continue'
        unavailableOffline = true
      }
    }
  } else {
    const usableNotStarted = offline
      ? notStarted.find(c => !c.needsConnection)
      : notStarted[0]
    if (usableNotStarted) {
      leadCourse = usableNotStarted
      leadVerb = 'Start'
    } else {
      leadCourse = notStarted[0]!
      leadVerb = 'Start'
      unavailableOffline = true
    }
  }

  // One row, not two half-empty ones: what is under way first, then what is waiting.
  const others = [...inProgress, ...notStarted].filter(c => c.id !== leadCourse!.id)

  return {
    lead: {
      kind: 'lesson',
      course: leadCourse!,
      verb: leadVerb,
      unavailableOffline,
      loadError: Boolean(leadCourse!.loadFailed),
    },
    ...(others.length > 0 ? rowOf('next-up', others) : rowOf('try-next', onOffer)),
  }
}
