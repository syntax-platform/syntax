// Syntax's own courses as the demo account shows them. The courses are the real course files in
// /courses; the demo only adds a made up place in each, so Home, the Library and Profile have
// something in every state. Nothing here invents a course.
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import type { LessonFinishRecord } from './activityStore'
import { sampleFinishedLessonRecords } from './finishedLessons'
import { realCourses } from './realCourses'
import { siteCourseFromDoc } from './fromDoc'
import type { CourseDoc } from '@syntax-platform/course'
import type { SiteCourse } from './types'

export const FIXED_PREVIEW_TODAY = '2026-12-07'

const SAMPLE_BASE_NOW = 1_765_000_000_000
const HOUR = 3_600_000
const DAY = 86_400_000

/** Where the demo account is in one course: lessons finished, when it was last opened and added. */
interface DemoPlace {
  finished: number | 'all'
  openedHoursAgo: number | null
  addedDaysAgo: number
}

/**
 * The demo Library: three in progress, two not started, two finished. A course file with no entry
 * here is left for Add, so the demo always has something to find.
 */
const DEMO_LIBRARY: Readonly<Record<string, DemoPlace>> = {
  'sample-boolean-circuits': { finished: 2, openedHoursAgo: 2, addedDaysAgo: 6 },
  'sample-patterns-in-sound': { finished: 2, openedHoursAgo: 26, addedDaysAgo: 4 },
  'sample-springs-and-pendulums': { finished: 1, openedHoursAgo: 50, addedDaysAgo: 5 },
  'sample-orbits-and-gravity': { finished: 0, openedHoursAgo: null, addedDaysAgo: 1 },
  'sample-sorting-and-order': { finished: 0, openedHoursAgo: null, addedDaysAgo: 2 },
  'sample-counting-arrangements': { finished: 'all', openedHoursAgo: 75, addedDaysAgo: 12 },
  'sample-modular-clocks': { finished: 'all', openedHoursAgo: 150, addedDaysAgo: 20 },
}

function withPlace(doc: CourseDoc, place: DemoPlace | undefined): SiteCourse {
  if (!place) return siteCourseFromDoc(doc, { isSample: true })
  const total = doc.lessons.length
  const finished = place.finished === 'all' ? total : Math.min(place.finished, total)
  const completedLessonIds = doc.lessons.slice(0, finished).map(lesson => lesson.id)
  const next = doc.lessons[finished] ?? doc.lessons[0] ?? null
  const lastOpenedAt = place.openedHoursAgo !== null ? SAMPLE_BASE_NOW - place.openedHoursAgo * HOUR : null
  return siteCourseFromDoc(doc, {
    progress: {
      completedLessonIds,
      lastOpenedLessonId: finished > 0 ? (next?.id ?? null) : null,
      lastOpenedAt,
      finishedAt: finished >= total && total > 0 ? lastOpenedAt : null,
    },
    addedAt: SAMPLE_BASE_NOW - place.addedDaysAgo * DAY,
    enabled: true,
    isSample: true,
  })
}

/** Every course of Syntax's own, with the demo account's place in it. */
export function getSampleCourses(): SiteCourse[] {
  return [...realCourses().values()].map(doc => withPlace(doc, DEMO_LIBRARY[doc.id]))
}

export function getSampleLibraryCourses(): SiteCourse[] {
  return getSampleCourses().filter(course => DEMO_LIBRARY[course.id])
}

export function getSampleAvailableCourses(): SiteCourse[] {
  return getSampleCourses().filter(course => !DEMO_LIBRARY[course.id])
}

/** Courses the demo activity log has finishes in. */
export const SAMPLE_ACTIVITY_COURSE_IDS: readonly string[] = Object.entries(DEMO_LIBRARY)
  .filter(([id, place]) => realCourses().has(id) && place.finished !== 0)
  .map(([id]) => id)

/**
 * The demo's activity log, built from the demo Library's own progress, so it holds exactly one
 * finish per finished lesson and agrees with every count on Home, the Library and Profile.
 */
export function buildSampleActivityRecords(todayKey: string = FIXED_PREVIEW_TODAY): LessonFinishRecord[] {
  return sampleFinishedLessonRecords(getSampleLibraryCourses(), todayKey)
}

const HUE_CYCLE: readonly CourseCoverHue[] = [
  'blue', 'teal', 'amber', 'violet', 'emerald', 'orange', 'rose', 'indigo', 'sky', 'green', 'coral', 'plum',
]

const ART_CYCLE: readonly CourseArtKind[] = [
  'arc', 'wave', 'dice', 'gate', 'tree', 'orbit', 'slope', 'path', 'dots', 'bars', 'angle', 'sort',
]

/**
 * Many copies of Syntax's courses, for tests that need a long Library (up to 400 cards). Copies
 * after the first round are numbered so every id and name stays different.
 */
export function buildSampleSiteCourses(count: number): SiteCourse[] {
  const base = [...realCourses().values()]
  const out: SiteCourse[] = []
  if (base.length === 0) return out
  for (let i = 0; i < count; i += 1) {
    const seed = base[i % base.length]!
    const copyIndex = Math.floor(i / base.length)
    const id = copyIndex === 0 ? seed.id : `${seed.id}-${copyIndex + 1}`
    const name = copyIndex === 0 ? seed.name : `${seed.name} ${copyIndex + 1}`
    const total = seed.lessons.length

    let completedCount = 0
    let lastOpenedAt: number | null = null
    let finishedAt: number | null = null
    if (i < Math.min(6, Math.max(1, Math.floor(count * 0.25)))) {
      completedCount = Math.max(1, Math.min(total - 1, (i % 3) + 1))
      lastOpenedAt = SAMPLE_BASE_NOW - i * HOUR
    } else if (i < Math.min(10, Math.floor(count * 0.4))) {
      completedCount = total
      lastOpenedAt = SAMPLE_BASE_NOW - i * 2 * HOUR
      finishedAt = lastOpenedAt
    }

    out.push(
      siteCourseFromDoc(
        { ...seed, id, name, colour: HUE_CYCLE[i % HUE_CYCLE.length]!, picture: ART_CYCLE[i % ART_CYCLE.length]! },
        {
          progress: {
            completedLessonIds: seed.lessons.slice(0, completedCount).map(lesson => lesson.id),
            lastOpenedLessonId: completedCount > 0 ? (seed.lessons[completedCount]?.id ?? seed.lessons[0]?.id ?? null) : null,
            lastOpenedAt,
            finishedAt,
          },
          addedAt: SAMPLE_BASE_NOW - i * DAY,
          enabled: true,
          isSample: true,
        },
      ),
    )
  }
  return out
}
