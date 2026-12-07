import type { HomeCourseItem } from './homeData'
import type { HomeStateFixture } from './HomePage'

export const FIXED_PREVIEW_TODAY = '2026-12-07'

export const SAMPLE_COURSES_THREE_IN_PROGRESS: HomeCourseItem[] = [
  {
    id: 'mpm2d-analytic-geometry',
    name: 'Analytic Geometry',
    color: '#2563EB',
    artKind: 'analytic-geometry',
    hasArtwork: true,
    completedLessons: 4,
    totalLessons: 16,
    hasOpenedLesson: true,
    nextLessonId: 'u2-l5-right-tri',
    nextLessonTitle: 'Right Triangles',
    nextLessonNumber: 5,
    lastOpenedAt: 3000,
    installedAt: 1000,
    inLibrary: true,
    requiresConnection: false,
  },
  {
    id: 'thinking-in-code',
    name: 'Thinking in Code',
    color: '#7C3AED',
    artKind: 'thinking-in-code',
    hasArtwork: true,
    completedLessons: 2,
    totalLessons: 4,
    hasOpenedLesson: true,
    nextLessonId: 'repetition-tappy-insight-ss-exp',
    nextLessonTitle: 'Repeating Patterns',
    nextLessonNumber: 3,
    lastOpenedAt: 2000,
    installedAt: 900,
    inLibrary: true,
    requiresConnection: false,
  },
  {
    id: 'winning-with-probability',
    name: 'Probability and Chance',
    color: '#D97706',
    artKind: 'probability',
    hasArtwork: true,
    completedLessons: 3,
    totalLessons: 10,
    hasOpenedLesson: true,
    nextLessonId: 'lesson-4',
    nextLessonTitle: 'Conditional Odds',
    nextLessonNumber: 4,
    lastOpenedAt: 1500,
    installedAt: 800,
    inLibrary: true,
    requiresConnection: false,
  },
]

export const SAMPLE_TRY_NEXT_COURSES: HomeCourseItem[] = [
  {
    id: 'linear-expressions-and-equations',
    name: 'Linear Equations',
    color: '#2563EB',
    artKind: 'algebra',
    hasArtwork: true,
    completedLessons: 0,
    totalLessons: 12,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Balancing Equations',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    requiresConnection: true,
  },
  {
    id: 'geometry-fundamentals',
    name: 'Geometry and Measurement',
    color: '#059669',
    artKind: 'geometry',
    hasArtwork: true,
    completedLessons: 0,
    totalLessons: 10,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Angles and Shapes',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    requiresConnection: true,
  },
  {
    id: 'logic-deduction',
    name: 'Logic',
    color: '#4F46E5',
    artKind: 'logic',
    hasArtwork: true,
    completedLessons: 0,
    totalLessons: 8,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'True and False',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    requiresConnection: true,
  },
  {
    id: 'digital-circuits',
    name: 'Digital Circuits',
    color: '#0891B2',
    artKind: 'circuits',
    hasArtwork: true,
    completedLessons: 0,
    totalLessons: 9,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Logic Gates',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    requiresConnection: true,
  },
  {
    id: 'calculus-nutshell',
    name: 'Calculus',
    color: '#DC2626',
    artKind: 'calculus',
    hasArtwork: true,
    completedLessons: 0,
    totalLessons: 12,
    hasOpenedLesson: false,
    nextLessonId: 'lesson-1',
    nextLessonTitle: 'Rates of Change',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: false,
    requiresConnection: true,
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
