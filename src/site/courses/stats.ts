import {
  COURSE_HUE_LINE_COLORS,
  resolveCourseChartColor,
  type ThemeColorPair,
} from '../components/courseColors'
import type { CourseCoverHue } from '../library/libraryModel'
import {
  filterActivityRecordsUpToToday,
  toLocalDayKey,
  type LessonFinishRecord,
} from './activityStore'
import { finishedLessonCount } from './finishedLessons'
import type { SiteCourse } from './types'

export interface LearningCourseStatInput {
  id: string
  name: string
  subject?: string | null
  hue: CourseCoverHue
  completedLessons: number
  totalLessons: number
  hasOpenedLesson: boolean
  enabled?: boolean
}

export interface DonutSliceData {
  id: string
  label: string
  count: number
  percentage: number
  color: ThemeColorPair
}

/** One subject on Home's ring: its lessons finished and its lessons in all. */
export interface SubjectProgress {
  id: string
  label: string
  done: number
  total: number
  color: ThemeColorPair
}

export interface LearningDonutData {
  mode: 'course' | 'subject'
  total: number
  slices: DonutSliceData[]
}

export interface LearningStatsSummary {
  lessonsFinished: number
  totalLessons: number
  coursesInLibrary: number
  coursesInProgress: number
  coursesFinished: number
  coursesNotStarted: number
  coursesStudied: number
  daysActive: number
  donut: LearningDonutData
  /**
   * Every subject in the Library, also those with nothing finished: finished first, as the donut
   * orders them and in the same colours, then the rest by size. Many are joined into "Other".
   */
  subjects: SubjectProgress[]
}

const MAX_COURSE_SLICES = 5
const MAX_SUBJECT_SLICES = 6

const SUBJECT_HUE_ORDER: readonly Exclude<CourseCoverHue, 'neutral'>[] = [
  'blue',
  'violet',
  'teal',
  'amber',
  'rose',
  'emerald',
  'sky',
  'orange',
  'indigo',
  'green',
  'coral',
  'plum',
]

function cleanStatLabel(text: string): string {
  return text.replace(/\s*&\s*/g, ' and ').trim()
}

export function siteCoursesToStatInputs(courses: readonly SiteCourse[]): LearningCourseStatInput[] {
  return courses.map(course => {
    const completedLessons = finishedLessonCount(course)
    const hasOpenedLesson =
      completedLessons > 0 ||
      course.progress.lastOpenedLessonId !== null ||
      (course.progress.lastOpenedAt ?? 0) > 0
    return {
      id: course.id,
      name: cleanStatLabel(course.name),
      subject: course.subject,
      hue: course.cover.hue,
      completedLessons,
      totalLessons: course.lessons.length,
      hasOpenedLesson,
      enabled: course.enabled,
    }
  })
}

/**
 * Computes integer percentages summing to exactly 100 using the Hamilton
 * largest-remainder method. Every positive count receives at least 1% when
 * there are 100 or fewer non-zero buckets.
 */
export function computeIntegerPercentages(counts: readonly number[]): number[] {
  if (counts.length === 0) return []
  const sanitized = counts.map(c => (Number.isFinite(c) && c > 0 ? c : 0))
  const total = sanitized.reduce((sum, c) => sum + c, 0)
  if (total <= 0) return sanitized.map(() => 0)

  const exact = sanitized.map(c => (c / total) * 100)
  const floors = exact.map(v => Math.floor(v))
  const remainders = exact.map((v, idx) => v - floors[idx]!)

  const leftover = 100 - floors.reduce((sum, v) => sum + v, 0)
  const order = sanitized
    .map((count, idx) => ({ idx, count, rem: remainders[idx]! }))
    .sort((a, b) => b.rem - a.rem || b.count - a.count || a.idx - b.idx)

  const result = [...floors]
  for (let i = 0; i < leftover && i < order.length; i += 1) {
    result[order[i]!.idx] = (result[order[i]!.idx] ?? 0) + 1
  }

  // Ensure every non-zero slice is at least 1% when total slice count <= 100.
  const nonZeroCount = sanitized.filter(c => c > 0).length
  if (nonZeroCount <= 100) {
    for (let i = 0; i < sanitized.length; i += 1) {
      if (sanitized[i]! > 0 && result[i] === 0) {
        let donorIdx = -1
        let donorVal = 1
        for (let j = 0; j < result.length; j += 1) {
          if (result[j]! > donorVal) {
            donorVal = result[j]!
            donorIdx = j
          }
        }
        if (donorIdx >= 0) {
          result[i] = 1
          result[donorIdx] = result[donorIdx]! - 1
        }
      }
    }
  }

  return result
}

const HUE_FAMILY: Record<CourseCoverHue, string> = {
  blue: 'cool-blue',
  sky: 'cool-blue',
  indigo: 'cool-blue',
  violet: 'purple',
  plum: 'purple',
  teal: 'green-teal',
  emerald: 'green-teal',
  green: 'green-teal',
  rose: 'red-pink',
  coral: 'red-pink',
  amber: 'warm-amber',
  orange: 'warm-amber',
  neutral: 'neutral',
}

function pickSubjectColor(
  hueWeights: ReadonlyMap<CourseCoverHue, number>,
  usedHues: Set<CourseCoverHue>,
  usedFamilies: Set<string>,
): ThemeColorPair {
  const candidates = Array.from(hueWeights.entries())
    .filter(([hue]) => hue !== 'neutral')
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))

  const take = (hue: CourseCoverHue): ThemeColorPair => {
    usedHues.add(hue)
    usedFamilies.add(HUE_FAMILY[hue])
    return COURSE_HUE_LINE_COLORS[hue]
  }

  for (const [hue] of candidates) {
    if (!usedHues.has(hue) && !usedFamilies.has(HUE_FAMILY[hue])) return take(hue)
  }

  for (const hue of SUBJECT_HUE_ORDER) {
    if (!usedHues.has(hue) && !usedFamilies.has(HUE_FAMILY[hue])) return take(hue)
  }

  for (const [hue] of candidates) {
    if (!usedHues.has(hue)) return take(hue)
  }

  for (const hue of SUBJECT_HUE_ORDER) {
    if (!usedHues.has(hue)) return take(hue)
  }

  const primaryHue = candidates[0]?.[0] ?? 'blue'
  return COURSE_HUE_LINE_COLORS[primaryHue]
}

/**
 * The courses grouped by subject, in one order and one set of colours for the donut and for Home's
 * ring: most lessons finished first, then subjects not begun, largest first. Past six, the smallest
 * are joined into "Other".
 */
function groupBySubject(courses: readonly LearningCourseStatInput[]): SubjectProgress[] {
  const bySubject = new Map<string, { label: string; done: number; total: number; hueWeights: Map<CourseCoverHue, number> }>()
  for (const course of courses) {
    const total = Math.max(0, Math.floor(course.totalLessons))
    if (total === 0) continue
    const done = Math.min(total, Math.max(0, Math.floor(course.completedLessons)))
    const label = cleanStatLabel(course.subject?.trim() || 'General')
    const entry = bySubject.get(label) ?? { label, done: 0, total: 0, hueWeights: new Map<CourseCoverHue, number>() }
    entry.done += done
    entry.total += total
    bySubject.set(label, entry)
  }
  // A subject takes the colour of the courses that count most in it: by lessons finished, or by
  // lessons in all while nothing is finished.
  for (const course of courses) {
    const entry = bySubject.get(cleanStatLabel(course.subject?.trim() || 'General'))
    if (!entry) continue
    const weight = entry.done > 0 ? Math.max(0, Math.floor(course.completedLessons)) : Math.max(0, Math.floor(course.totalLessons))
    entry.hueWeights.set(course.hue, (entry.hueWeights.get(course.hue) ?? 0) + weight)
  }
  const sorted = Array.from(bySubject.values()).sort(
    (a, b) =>
      Number(b.done > 0) - Number(a.done > 0) ||
      (a.done > 0 ? b.done - a.done : b.total - a.total) ||
      a.label.localeCompare(b.label),
  )
  const usedHues = new Set<CourseCoverHue>()
  const usedFamilies = new Set<string>()
  const groups = sorted.map(item => ({
    id: `subject:${item.label.toLowerCase()}`,
    label: item.label,
    done: item.done,
    total: item.total,
    color: pickSubjectColor(item.hueWeights, usedHues, usedFamilies),
  }))
  if (groups.length <= MAX_SUBJECT_SLICES) return groups
  const rest = groups.slice(MAX_SUBJECT_SLICES - 1)
  return [
    ...groups.slice(0, MAX_SUBJECT_SLICES - 1),
    {
      id: 'subject:other',
      label: 'Other',
      done: rest.reduce((sum, item) => sum + item.done, 0),
      total: rest.reduce((sum, item) => sum + item.total, 0),
      color: COURSE_HUE_LINE_COLORS.neutral,
    },
  ]
}

/**
 * Single source of truth for learning stats and the donut chart across Home
 * and Profile. Groups finished lessons by course when 5 or fewer courses have
 * finishes, and by subject when more than 5 courses have finishes.
 */
export function computeLearningStats(input: {
  courses: readonly LearningCourseStatInput[]
  activityRecords?: readonly LessonFinishRecord[]
  todayKey?: string
  /** Left out, few courses are shown one by one and many are grouped by subject. */
  groupBy?: 'course' | 'subject'
}): LearningStatsSummary {
  const enabledCourses = input.courses.filter(c => c.enabled !== false)

  let lessonsFinished = 0
  let totalLessons = 0
  let coursesInProgress = 0
  let coursesFinished = 0
  let coursesNotStarted = 0
  let coursesStudied = 0

  const coursesWithFinishes: LearningCourseStatInput[] = []

  for (const course of enabledCourses) {
    const completed = Math.max(0, Math.floor(course.completedLessons))
    const total = Math.max(0, Math.floor(course.totalLessons))
    lessonsFinished += completed
    totalLessons += total
    if (completed > 0) {
      coursesStudied += 1
      coursesWithFinishes.push(course)
    }
    if (total > 0 && completed >= total) {
      coursesFinished += 1
    } else if (completed > 0 || course.hasOpenedLesson) {
      coursesInProgress += 1
    } else {
      coursesNotStarted += 1
    }
  }

  const todayKey = input.todayKey ?? toLocalDayKey()
  const validRecords = input.activityRecords
    ? filterActivityRecordsUpToToday(input.activityRecords, todayKey)
    : []
  const daysActive = new Set(validRecords.map(r => r.localDay)).size

  const subjects = groupBySubject(enabledCourses)

  const mode: 'course' | 'subject' =
    input.groupBy ?? (coursesWithFinishes.length > MAX_COURSE_SLICES ? 'subject' : 'course')

  interface RawSlice {
    id: string
    label: string
    count: number
    color: ThemeColorPair
    isOther?: boolean
  }

  let rawSlices: RawSlice[] = []

  if (coursesWithFinishes.length === 0) {
    rawSlices = []
  } else if (mode === 'course') {
    const sorted = [...coursesWithFinishes].sort(
      (a, b) =>
        b.completedLessons - a.completedLessons ||
        cleanStatLabel(a.name).localeCompare(cleanStatLabel(b.name)),
    )
    rawSlices = sorted.map((course, idx) => ({
      id: course.id,
      label: cleanStatLabel(course.name),
      count: Math.max(0, Math.floor(course.completedLessons)),
      color: resolveCourseChartColor({
        courseId: course.id,
        hue: course.hue,
        fallbackIndex: idx,
      }),
    }))
  } else {
    const withFinishes = subjects.filter(item => item.done > 0)
    rawSlices = withFinishes.map(item => ({ id: item.id, label: item.label, count: item.done, color: item.color }))
  }

  const percentages = computeIntegerPercentages(rawSlices.map(s => s.count))
  const slices: DonutSliceData[] = rawSlices.map((slice, idx) => ({
    id: slice.id,
    label: slice.label,
    count: slice.count,
    percentage: percentages[idx] ?? 0,
    color: slice.color,
  }))

  return {
    lessonsFinished,
    totalLessons,
    coursesInLibrary: enabledCourses.length,
    coursesInProgress,
    coursesFinished,
    coursesNotStarted,
    coursesStudied,
    daysActive,
    donut: {
      mode,
      total: lessonsFinished,
      slices,
    },
    subjects,
  }
}
