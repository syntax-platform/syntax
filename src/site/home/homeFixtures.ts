import {
  FIXED_PREVIEW_TODAY,
  buildSampleActivityRecords,
  getSampleAvailableCourses,
  getSampleLibraryCourses,
  type LessonFinishRecord,
} from '../courses'
import { buildTryNextCandidates, readInstalledHomeCourses, type HomeCourseItem } from './homeData'
import type { HomeStateFixture } from './HomePage'

export { FIXED_PREVIEW_TODAY, buildSampleActivityRecords }

export const SAMPLE_ACTIVITY_RECORDS: LessonFinishRecord[] =
  buildSampleActivityRecords(FIXED_PREVIEW_TODAY)

/** The day after FIXED_PREVIEW_TODAY, for the "today not yet" days tile. */
export const STREAK_NOT_YET_TODAY = '2026-12-08'

export const SAMPLE_COURSES_THREE_IN_PROGRESS: HomeCourseItem[] = [
  {
    id: 'sample-curves-and-motion',
    name: 'Curves in Motion',
    subject: 'Math',
    hue: 'blue',
    art: 'arc',
    completedLessons: 3,
    totalLessons: 8,
    hasOpenedLesson: true,
    nextLessonId: 'cm-4',
    nextLessonTitle: 'Turning points',
    nextLessonNumber: 4,
    lastOpenedAt: 3000,
    installedAt: 1000,
    inLibrary: true,
    needsConnection: false,
  },
  {
    id: 'sample-patterns-in-sound',
    name: 'Patterns in Sound',
    subject: 'Science',
    hue: 'teal',
    art: 'wave',
    completedLessons: 2,
    totalLessons: 6,
    hasOpenedLesson: true,
    nextLessonId: 'ps-3',
    nextLessonTitle: 'Adding two waves',
    nextLessonNumber: 3,
    lastOpenedAt: 2000,
    installedAt: 900,
    inLibrary: true,
    needsConnection: false,
  },
  {
    id: 'sample-fair-games',
    name: 'Fair Games',
    subject: 'Data',
    hue: 'amber',
    art: 'dice',
    completedLessons: 2,
    totalLessons: 6,
    hasOpenedLesson: true,
    nextLessonId: 'fg-3',
    nextLessonTitle: 'Streaks and luck',
    nextLessonNumber: 3,
    lastOpenedAt: 1500,
    installedAt: 800,
    inLibrary: true,
    needsConnection: false,
  },
]

export const SAMPLE_TRY_NEXT_COURSES: HomeCourseItem[] = [
  {
    id: 'sample-small-machines',
    name: 'Small Machines',
    hue: 'violet',
    art: 'gate',
    completedLessons: 0,
    totalLessons: 5,
    hasOpenedLesson: false,
    nextLessonId: 'sm-1',
    nextLessonTitle: 'States and transitions',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: false,
  },
  {
    id: 'sample-graphs-and-routes',
    name: 'Graphs and Routes',
    hue: 'emerald',
    art: 'tree',
    completedLessons: 0,
    totalLessons: 7,
    hasOpenedLesson: false,
    nextLessonId: 'gr-1',
    nextLessonTitle: 'Nodes and links',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: false,
  },
  {
    id: 'sample-light-and-lenses',
    name: 'Light and Lenses',
    hue: 'orange',
    art: 'orbit',
    completedLessons: 0,
    totalLessons: 6,
    hasOpenedLesson: false,
    nextLessonId: 'll-1',
    nextLessonTitle: 'Shadows and rays',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: false,
  },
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
    case 'forty-samples': {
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
          hasOpenedLesson: c.id === 'sample-curves-and-motion',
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
          ...c,
          completedLessons: 0,
          hasOpenedLesson: true,
          nextLessonId: 'cm-1',
          nextLessonTitle: 'Distance over time',
          nextLessonNumber: 1,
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
