import type { HomeCourseItem } from './homeData'
import type { HomeStateFixture } from './HomePage'

export const FIXED_PREVIEW_TODAY = '2026-12-07'

export const SAMPLE_COURSES_THREE_IN_PROGRESS: HomeCourseItem[] = [
  {
    id: 'mpm2d-analytic-geometry',
    name: 'Analytic Geometry',
    hue: 'blue',
    art: 'slope',
    completedLessons: 4,
    totalLessons: 16,
    hasOpenedLesson: true,
    nextLessonId: 'u2-l5-right-tri',
    nextLessonTitle: 'Right Triangles',
    nextLessonNumber: 5,
    lastOpenedAt: 3000,
    installedAt: 1000,
    inLibrary: true,
    needsConnection: false,
  },
  {
    id: 'thinking-in-code',
    name: 'Thinking in Code',
    hue: 'violet',
    art: 'path',
    completedLessons: 2,
    totalLessons: 4,
    hasOpenedLesson: true,
    nextLessonId: 'repetition-tappy-insight-ss-exp',
    nextLessonTitle: 'Repeating Patterns',
    nextLessonNumber: 3,
    lastOpenedAt: 2000,
    installedAt: 900,
    inLibrary: true,
    needsConnection: false,
  },
  {
    id: 'winning-with-probability',
    name: 'Probability and Chance',
    hue: 'amber',
    art: 'dice',
    completedLessons: 3,
    totalLessons: 10,
    hasOpenedLesson: true,
    nextLessonId: 'lesson-4',
    nextLessonTitle: 'Conditional Odds',
    nextLessonNumber: 4,
    lastOpenedAt: 1500,
    installedAt: 800,
    inLibrary: true,
    needsConnection: false,
  },
]

export const SAMPLE_TRY_NEXT_COURSES: HomeCourseItem[] = [
  {
    id: 'linear-expressions-and-equations',
    name: 'Linear Equations',
    hue: 'sky',
    art: 'slope',
    completedLessons: 0,
    totalLessons: 12,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Balancing Equations',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: true,
  },
  {
    id: 'geometry-fundamentals',
    name: 'Geometry and Measurement',
    hue: 'emerald',
    art: 'angle',
    completedLessons: 0,
    totalLessons: 10,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Angles and Shapes',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: true,
  },
  {
    id: 'logic-deduction',
    name: 'Logic',
    hue: 'indigo',
    art: 'gate',
    completedLessons: 0,
    totalLessons: 8,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'True and False',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: true,
  },
  {
    id: 'digital-circuits',
    name: 'Digital Circuits',
    hue: 'teal',
    art: 'tree',
    completedLessons: 0,
    totalLessons: 9,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Logic Gates',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: true,
  },
  {
    id: 'calculus-nutshell',
    name: 'Calculus',
    hue: 'rose',
    art: 'wave',
    completedLessons: 0,
    totalLessons: 12,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Rates of Change',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    needsConnection: true,
  },
]

export function getDevHomePreviewFixture(previewName: string | null): HomeStateFixture | undefined {
  if (!previewName) return undefined
  switch (previewName) {
    case 'three-in-progress':
      return {
        firstName: 'Ada',
        signedIn: true,
        courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
        tryNext: SAMPLE_TRY_NEXT_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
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
