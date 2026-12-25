import { filterActivityRecordsUpToToday, formatUtcDayKey, parseLocalDayKey, type LessonFinishRecord } from '../../courses'
import { resolveCourseChartColor, type ThemeColorPair } from '../../components/courseColors'
import type { CourseCoverHue } from '../../library/libraryModel'

export const DAY_MS = 86_400_000

export type YearChoice = 'rolling' | number
export type Period = 'week' | 'month' | 'year'

export interface CourseHint {
  id: string
  name: string
  hue?: CourseCoverHue
}

/** One course's part of a day, a bar or a weekday. */
export interface Segment {
  courseId: string
  name: string
  color: ThemeColorPair
  count: number
}

const locale = typeof navigator === 'undefined' ? undefined : navigator.language || undefined
const dates = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
export const DATES = {
  shortMonth: dates({ month: 'short' }),
  fullMonth: dates({ month: 'long', year: 'numeric' }),
  fullDay: dates({ dateStyle: 'full' }),
  shortWeekday: dates({ weekday: 'short' }),
  weekday: dates({ weekday: 'long' }),
  dayTick: dates({ month: 'short', day: 'numeric' }),
  monthDay: dates({ month: 'long', day: 'numeric' }),
}
const numbers = new Intl.NumberFormat(locale)
export const formatCount = (value: number) => numbers.format(value)
export const lessonCount = (value: number) => `${formatCount(value)} lesson${value === 1 ? '' : 's'}`

/** What a screen reader says for a day or a bar: when, how many, and in which courses. */
export const spoken = (when: string, total: number, segments: readonly Segment[]) =>
  [when, `${lessonCount(total)} finished`, ...segments.map(item => `${item.name}: ${formatCount(item.count)}`)].join('. ')

type Counts = Map<string, number>
const add = (to: Counts, courseId: string, count: number) => to.set(courseId, (to.get(courseId) ?? 0) + count)

/** What the charts are drawn from: each day's finished lessons by course, up to today. */
export function buildActivityIndex({ records, courseHints, todayKey }: {
  records: readonly LessonFinishRecord[]
  courseHints: readonly CourseHint[]
  todayKey: string
}) {
  const today = parseLocalDayKey(todayKey)!
  const shown = filterActivityRecordsUpToToday(records, todayKey)
  const countsByDayUtc = new Map<number, Counts>()
  const studied = new Set<string>()
  for (const { courseId, localDay } of shown) {
    const day = parseLocalDayKey(localDay)?.utcMs
    if (day === undefined) continue
    if (!countsByDayUtc.has(day)) countsByDayUtc.set(day, new Map())
    add(countsByDayUtc.get(day)!, courseId, 1)
    studied.add(courseId)
  }
  const courses = courseHints
    .filter(course => studied.has(course.id))
    .map(({ id, name, hue }, i) => ({ id, name, color: resolveCourseChartColor({ courseId: id, hue, fallbackIndex: i }) }))
  const firstYear = new Date(Math.min(today.utcMs, ...countsByDayUtc.keys())).getUTCFullYear()
  const years: YearChoice[] = ['rolling']
  for (let year = today.year; year >= firstYear; year -= 1) years.push(year)
  return { todayUtc: today.utcMs, courses, countsByDayUtc, totalRecords: shown.length, activeDaysCount: countsByDayUtc.size, years }
}
export type ActivityIndex = ReturnType<typeof buildActivityIndex>

function sumUp(courses: ActivityIndex['courses'], counts: Counts | undefined): { total: number; segments: Segment[] } {
  if (!counts) return { total: 0, segments: [] }
  const segments = courses.flatMap(({ id, name, color }) => {
    const count = counts.get(id)
    return count ? [{ courseId: id, name, color, count }] : []
  })
  return { total: segments.reduce((sum, item) => sum + item.count, 0), segments }
}

/** The days' counts added up by month or by weekday. */
function regroup(index: ActivityIndex, keyOf: (dayUtc: number) => number) {
  const groups = new Map<number, Counts>()
  for (const [day, counts] of index.countsByDayUtc) {
    const key = keyOf(day)
    if (!groups.has(key)) groups.set(key, new Map())
    for (const [courseId, count] of counts) add(groups.get(key)!, courseId, count)
  }
  return groups
}

/** Five shades: 0 for none, then 1 to 4 by which quarter of the days with lessons a day falls in. */
export function computeIntensityLevels(amounts: readonly number[]): number[] {
  const positives = amounts.filter(amount => amount > 0).sort((a, b) => a - b)
  const cutoffs = [0.25, 0.5, 0.75].map(part => positives[Math.floor(part * (positives.length - 1))]!)
  return amounts.map(amount => (amount > 0 ? 1 + cutoffs.filter(cutoff => amount > cutoff).length : 0))
}

/** Fewest weeks a month label needs before the next one (or the edge). */
const MONTH_LABEL_MIN_WEEKS = 3

/**
 * Month labels as GitHub places them: each month is named over the first week whose first day falls in it. The first
 * is dropped when the next is fewer than three weeks away, and the last when fewer than three weeks are left, so
 * labels never crowd or run off the right edge.
 */
export function calendarMonthLabels(days: readonly { column: number; utcMs: number }[], weeks: number) {
  const labels: { month: number; label: string; column: number }[] = []
  days.forEach((day, i) => {
    if (day.column === days[i - 1]?.column) return
    const month = new Date(day.utcMs).getUTCMonth()
    if (labels.at(-1)?.month !== month) labels.push({ month, label: DATES.shortMonth.format(day.utcMs), column: day.column })
  })
  return labels.filter(({ column }, i) => {
    if (i === 0) return labels.length > 1 && labels[1]!.column - column >= MONTH_LABEL_MIN_WEEKS
    return i < labels.length - 1 || weeks - column >= MONTH_LABEL_MIN_WEEKS
  })
}

/** The squares of the past year, or of one calendar year, in weeks that start on Sunday. */
export function buildCalendarModel({ index, year, courseId }: { index: ActivityIndex; year: YearChoice; courseId: string | null }) {
  const { todayUtc } = index
  const firstUtc = year === 'rolling' ? todayUtc - (364 + new Date(todayUtc).getUTCDay()) * DAY_MS : Date.UTC(year, 0, 1)
  const lastUtc = year === 'rolling' ? todayUtc : Date.UTC(year, 11, 31)
  const leadingSlots = new Date(firstUtc).getUTCDay()
  const courses = courseId ? index.courses.filter(course => course.id === courseId) : index.courses

  const plain = Array.from({ length: (lastUtc - firstUtc) / DAY_MS + 1 }, (_, i) => {
    const utcMs = firstUtc + i * DAY_MS
    const { total, segments } = sumUp(courses, index.countsByDayUtc.get(utcMs))
    return {
      index: i,
      utcMs,
      dayKey: formatUtcDayKey(utcMs),
      row: (i + leadingSlots) % 7,
      column: Math.floor((i + leadingSlots) / 7),
      total,
      label: spoken(DATES.fullDay.format(utcMs), total, segments),
      isToday: utcMs === todayUtc,
    }
  })
  const levels = computeIntensityLevels(plain.map(day => day.total))
  const days = plain.map((day, i) => ({ ...day, level: levels[i]! }))
  const weeks = Math.ceil((leadingSlots + days.length) / 7)
  return {
    leadingSlots,
    weeks,
    days,
    totalCount: days.reduce((sum, day) => sum + day.total, 0),
    monthLabels: calendarMonthLabels(days, weeks),
    defaultFocusIndex: Math.min(days.length - 1, Math.max(0, (todayUtc - firstUtc) / DAY_MS)),
  }
}
export type Calendar = ReturnType<typeof buildCalendarModel>
export type CalendarDay = Calendar['days'][number]

export interface Bar {
  key: string
  /** The word under the bar, where it has one. */
  tick: string
  fullLabel: string
  total: number
  segments: Segment[]
}

/** A bar for each of the last 7 or 30 days, or the last 12 months, without the empty months before the first lesson. */
export function buildChartModel({ index, period }: { index: ActivityIndex; period: Period }): Bar[] {
  const { courses, todayUtc } = index
  if (period !== 'year') {
    const slots = period === 'month' ? 30 : 7
    return Array.from({ length: slots }, (_, i) => {
      const ago = slots - 1 - i
      const utcMs = todayUtc - ago * DAY_MS
      const tick = period === 'week' ? DATES.shortWeekday.format(utcMs) : ago % 7 === 0 ? DATES.dayTick.format(utcMs) : ''
      return { key: `day-${utcMs}`, tick, fullLabel: DATES.fullDay.format(utcMs), ...sumUp(courses, index.countsByDayUtc.get(utcMs)) }
    })
  }
  const monthOf = (utcMs: number, move = 0) => Date.UTC(new Date(utcMs).getUTCFullYear(), new Date(utcMs).getUTCMonth() + move, 1)
  const byMonth = regroup(index, day => monthOf(day))
  const months = Array.from({ length: 12 }, (_, i) => {
    const utcMs = monthOf(todayUtc, i - 11)
    return { key: `month-${utcMs}`, tick: DATES.shortMonth.format(utcMs), fullLabel: DATES.fullMonth.format(utcMs), ...sumUp(courses, byMonth.get(utcMs)) }
  })
  return months.slice(months.findIndex(month => month.total > 0))
}

/** A bar for each day of the week, Sunday first. */
export function buildWeekdayModel(index: ActivityIndex): Bar[] {
  const byWeekday = regroup(index, day => new Date(day).getUTCDay())
  return Array.from({ length: 7 }, (_, weekday) => {
    const utcMs = Date.UTC(2024, 0, 7 + weekday) // 2024-01-07 is a Sunday.
    return { key: `weekday-${weekday}`, tick: DATES.shortWeekday.format(utcMs), fullLabel: `${DATES.weekday.format(utcMs)}s`, ...sumUp(index.courses, byWeekday.get(weekday)) }
  })
}
