import {
  FIXED_PREVIEW_TODAY,
  buildSampleActivityRecords,
  getSampleAvailableCourses,
  getSampleLibraryCourses,
  type LessonFinishRecord,
} from '../courses'
import { coverOfDoc } from '../courses/fromDoc'
import { realCourses } from '../courses/realCourses'
import { buildTryNextCandidates, readInstalledHomeCourses, type HomeCourseItem } from './homeData'
import type { HomeStateFixture } from './HomePage'

export { FIXED_PREVIEW_TODAY, buildSampleActivityRecords }

export const SAMPLE_ACTIVITY_RECORDS: LessonFinishRecord[] =
  buildSampleActivityRecords(FIXED_PREVIEW_TODAY)

/** The day after FIXED_PREVIEW_TODAY, for the "today not yet" days tile. */
export const STREAK_NOT_YET_TODAY = '2026-12-08'

/** A Home card for one of Syntax's own courses, at a made up place in it. */
function homeItem(
  id: string,
  completedLessons: number,
  at: { lastOpenedAt: number; installedAt: number; inLibrary: boolean },
): HomeCourseItem {
  const doc = realCourses().get(id)
  if (!doc) throw new Error(`Home preview fixtures need the course file ${id}.`)
  const cover = coverOfDoc(doc)
  const next = doc.lessons[Math.min(completedLessons, doc.lessons.length - 1)]!
  return {
    id,
    name: doc.name,
    subject: doc.subject ?? null,
    hue: cover.hue,
    art: cover.art,
    completedLessons,
    totalLessons: doc.lessons.length,
    hasOpenedLesson: completedLessons > 0,
    nextLessonId: next.id,
    nextLessonTitle: next.name,
    nextLessonNumber: Math.min(completedLessons, doc.lessons.length - 1) + 1,
    lastOpenedAt: at.lastOpenedAt,
    installedAt: at.installedAt,
    inLibrary: at.inLibrary,
    needsConnection: false,
  }
}

export const SAMPLE_COURSES_THREE_IN_PROGRESS: HomeCourseItem[] = [
  homeItem('sample-boolean-circuits', 2, { lastOpenedAt: 3000, installedAt: 1000, inLibrary: true }),
  homeItem('sample-patterns-in-sound', 2, { lastOpenedAt: 2000, installedAt: 900, inLibrary: true }),
  homeItem('sample-orbits-and-gravity', 1, { lastOpenedAt: 1500, installedAt: 800, inLibrary: true }),
]

export const SAMPLE_TRY_NEXT_COURSES: HomeCourseItem[] = [
  homeItem('sample-modular-clocks', 0, { lastOpenedAt: 0, installedAt: 0, inLibrary: false }),
  homeItem('sample-sorting-and-order', 0, { lastOpenedAt: 0, installedAt: 0, inLibrary: false }),
  homeItem('sample-charts-that-tell-truth', 0, { lastOpenedAt: 0, installedAt: 0, inLibrary: false }),
]

export function getDevHomePreviewFixture(previewName: string | null): HomeStateFixture | undefined {
  if (!previewName) return undefined
  switch (previewName) {
    case 'three-in-progress':
    case 'three-courses':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: SAMPLE_ACTIVITY_RECORDS,
        activityState: 'ready',
      }
    case 'demo-library': {
      const library = readInstalledHomeCourses(getSampleLibraryCourses())
      const installedIds = new Set(library.map(c => c.id))
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: library,
        tryNext: buildTryNextCandidates(installedIds, getSampleAvailableCourses()),
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: SAMPLE_ACTIVITY_RECORDS,
        activityState: 'ready',
      }
    }
    case 'streak-not-yet': {
      // The day after the sample records' last day: a run is going (yesterday
      // and before) and today is not counted yet.
      const library = readInstalledHomeCourses(getSampleLibraryCourses())
      const installedIds = new Set(library.map(c => c.id))
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: library,
        tryNext: buildTryNextCandidates(installedIds, getSampleAvailableCourses()),
        todayKey: STREAK_NOT_YET_TODAY,
        activityRecords: SAMPLE_ACTIVITY_RECORDS,
        activityState: 'ready',
      }
    }
    case 'stats-empty':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS.map(c => ({
          ...c,
          completedLessons: 0,
          hasOpenedLesson: c.id === SAMPLE_COURSES_THREE_IN_PROGRESS[0]!.id,
          nextLessonNumber: 1,
        })),
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: [],
        activityState: 'empty',
        statsState: 'empty',
      }
    case 'stats-error':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: SAMPLE_ACTIVITY_RECORDS,
        activityState: 'ready',
        statsState: 'error',
      }
    case 'single-course':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS.slice(0, 1),
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: SAMPLE_ACTIVITY_RECORDS,
        activityState: 'ready',
      }
    case 'two-courses':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS.slice(0, 2),
        tryNext: [],
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: SAMPLE_ACTIVITY_RECORDS,
        activityState: 'ready',
      }
    case 'activity-empty':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS.slice(0, 1).map(c => ({
          ...homeItem(c.id, 0, { lastOpenedAt: c.lastOpenedAt, installedAt: c.installedAt, inLibrary: true }),
          hasOpenedLesson: true,
        })),
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: [],
        activityState: 'empty',
      }
    case 'activity-error':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: [],
        activityState: 'error',
      }
    case 'nothing-to-continue':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS.map(c => ({
          ...c,
          completedLessons: c.totalLessons,
        })),
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
        activityRecords: SAMPLE_ACTIVITY_RECORDS,
        activityState: 'ready',
      }
    case 'loading':
      return {
        firstName: 'Ada',
        signedIn: true,
        loading: true,
        loadingTimeoutMs: 60000,
        todayKey: FIXED_PREVIEW_TODAY,
      }
    case 'empty-library':
      return {
        firstName: null,
        signedIn: false,
        courses: [],
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
      }
    default:
      return undefined
  }
}
