import {
  formatUtcDayKey,
  parseLocalDayKey,
  type LessonFinishRecord,
} from '../../services/lessonActivity'
import type { HomeCourseItem } from './homeData'
import type { HomeStateFixture } from './HomePage'

export const FIXED_PREVIEW_TODAY = '2026-12-07'

const SAMPLE_ACTIVITY_COURSE_IDS = [
  'mpm2d-analytic-geometry',
  'thinking-in-code',
  'winning-with-probability',
] as const

export function buildSampleActivityRecords(todayKey: string = FIXED_PREVIEW_TODAY): LessonFinishRecord[] {
  const parsed = parseLocalDayKey(todayKey)
  if (!parsed) return []
  const dayMs = 86_400_000
  const todayUtc = parsed.utcMs
  const todayWeekday = new Date(todayUtc).getUTCDay()
  const startUtc = todayUtc - (364 + todayWeekday) * dayMs
  const totalDays = Math.round((todayUtc - startUtc) / dayMs)

  const out: LessonFinishRecord[] = []
  const pushCounts = (utcMs: number, counts: [number, number, number]) => {
    const localDay = formatUtcDayKey(utcMs)
    counts.forEach((count, courseIdx) => {
      const courseId = SAMPLE_ACTIVITY_COURSE_IDS[courseIdx]!
      for (let k = 1; k <= count; k += 1) {
        out.push({ courseId, lessonId: `sample-${courseIdx}-${localDay}-${k}`, localDay })
      }
    })
  }

  for (let i = 0; i <= totalDays; i += 1) {
    const utcMs = startUtc + i * dayMs
    if (utcMs >= todayUtc - 2 * dayMs) continue
    const raw = Math.sin(i * 113.23 + 43.8) * 2007
    const fraction = raw - Math.floor(raw)
    const odds = 0.39 + (0.24 * (Math.sin(i / 13) + 1)) / 2
    if (fraction >= odds) continue
    const counts: [number, number, number] = [0, 0, 0]
    const primary = i % 3
    counts[primary] = 1 + Math.floor(((odds - fraction) / odds) ** 2.1 * 6)
    if (i % 5 === 0) counts[(i + 1) % 3] = 2
    pushCounts(utcMs, counts)
  }

  pushCounts(todayUtc, [3, 2, 1])
  pushCounts(todayUtc - dayMs, [2, 0, 1])
  return out
}

export const SAMPLE_ACTIVITY_RECORDS: LessonFinishRecord[] = buildSampleActivityRecords(FIXED_PREVIEW_TODAY)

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
          nextLessonId: 'u2-l1-slopes',
          nextLessonTitle: 'Slopes and Lines',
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
