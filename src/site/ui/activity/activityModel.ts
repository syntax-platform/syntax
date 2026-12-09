import {
  filterActivityRecordsUpToToday,
  formatUtcDayKey,
  parseLocalDayKey,
  toLocalDayKey,
  type LessonFinishRecord,
} from '../../courses/activityStore'
import { resolveCourseChartColor, type ThemeColorPair } from '../../components/courseColors'
import type { CourseCoverHue } from '../../library/libraryModel'

export const DAY_MS = 86_400_000

export type CalendarYearChoice = 'rolling' | number
export type ChartPeriod = 'week' | 'month' | 'year'

export interface CourseCatalogHint {
  id: string
  name: string
  hue?: CourseCoverHue
  accentColor?: string | null
}

export interface ActivityCourseInfo {
  id: string
  name: string
  color: ThemeColorPair
}

export interface ActivityCourseBreakdown {
  courseId: string
  name: string
  count: number
  color: ThemeColorPair
}

export interface ActivityIndex {
  todayKey: string
  todayUtc: number
  todayYear: number
  todayMonth: number
  records: LessonFinishRecord[]
  courses: ActivityCourseInfo[]
  courseById: ReadonlyMap<string, ActivityCourseInfo>
  /** Map of UTC midnight timestamp -> Map<courseId, count>. */
  countsByDayUtc: ReadonlyMap<number, ReadonlyMap<string, number>>
  totalRecords: number
  activeDaysCount: number
  earliestYear: number
  availableYears: CalendarYearChoice[]
}

export interface ActivityCalendarDay {
  index: number
  utcMs: number
  dayKey: string
  slot: number
  row: number
  column: number
  total: number
  level: 0 | 1 | 2 | 3 | 4
  breakdown: ActivityCourseBreakdown[]
  isToday: boolean
}

export interface ActivityMonthLabel {
  key: string
  label: string
  column: number
}

export interface ActivityCalendarModel {
  yearChoice: CalendarYearChoice
  courseFilterId: string | null
  firstUtc: number
  lastUtc: number
  leadingSlots: number
  weeks: number
  days: ActivityCalendarDay[]
  activeDayCount: number
  /** Lessons finished over the whole range (the count over the calendar). */
  totalCount: number
  monthLabels: ActivityMonthLabel[]
  defaultFocusIndex: number
}

export interface ActivityChartBucket {
  index: number
  key: string
  utcMs: number
  tick: string
  label: string
  fullLabel: string
  total: number
  segments: ActivityCourseBreakdown[]
}

export interface ActivityChartModel {
  period: ChartPeriod
  monthly: boolean
  dense: boolean
  staggered: boolean
  buckets: ActivityChartBucket[]
  maxTotal: number
  periodTotal: number
}

export interface ActivitySummaryModel {
  lessonsFinished: number
  coursesStudied: number
  daysWithFinish: number
  longestRunDays: number
  byCourse: ActivityCourseBreakdown[]
}

export function weekdayOfUtc(utcMs: number): number {
  return new Date(utcMs).getUTCDay()
}

export function rollingYearStartUtc(todayUtc: number): number {
  return todayUtc - (364 + weekdayOfUtc(todayUtc)) * DAY_MS
}

export function monthKeyFromUtc(utcMs: number): string {
  const d = new Date(utcMs)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

export function getLocale(): string | undefined {
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language
  }
  return undefined
}

const numberFormatCache = new Map<string, Intl.NumberFormat>()

function getNumberFormatter(locale?: string): Intl.NumberFormat {
  const key = locale ?? '__default__'
  let cached = numberFormatCache.get(key)
  if (!cached) {
    cached = new Intl.NumberFormat(locale)
    numberFormatCache.set(key, cached)
  }
  return cached
}

export function formatCount(value: number, locale?: string): string {
  return getNumberFormatter(locale).format(value)
}

export function formatCountUnit(value: number, singular: string, locale?: string): string {
  return `${formatCount(value, locale)} ${singular}${value === 1 ? '' : 's'}`
}

export interface ActivityFormatters {
  shortMonth: Intl.DateTimeFormat
  dayLabel: Intl.DateTimeFormat
  fullDayLabel: Intl.DateTimeFormat
  fullMonth: Intl.DateTimeFormat
  shortWeekday: Intl.DateTimeFormat
  dayTick: Intl.DateTimeFormat
  /** "December 7": the day in the Learning activity readout, as on GitHub. */
  monthDay: Intl.DateTimeFormat
}

const activityFormattersCache = new Map<string, ActivityFormatters>()

export function createActivityFormatters(locale?: string): ActivityFormatters {
  const key = locale ?? '__default__'
  const existing = activityFormattersCache.get(key)
  if (existing) return existing
  const makeDate = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
  const created: ActivityFormatters = {
    shortMonth: makeDate({ month: 'short' }),
    dayLabel: makeDate({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    fullDayLabel: makeDate({ dateStyle: 'full' }),
    fullMonth: makeDate({ month: 'long', year: 'numeric' }),
    shortWeekday: makeDate({ weekday: 'short' }),
    dayTick: makeDate({ month: 'short', day: 'numeric' }),
    monthDay: makeDate({ month: 'long', day: 'numeric' }),
  }
  activityFormattersCache.set(key, created)
  return created
}

const fullDayLabelCache = new Map<string, string>()

export function formatFullDayLabelCached(
  dayKey: string,
  utcMs: number,
  formatter: Intl.DateTimeFormat,
  locale?: string,
): string {
  const cacheKey = `${locale ?? '__default__'}:${dayKey}`
  let cached = fullDayLabelCache.get(cacheKey)
  if (!cached) {
    cached = formatter.format(utcMs)
    if (fullDayLabelCache.size > 1500) {
      fullDayLabelCache.clear()
    }
    fullDayLabelCache.set(cacheKey, cached)
  }
  return cached
}

export function formatSpokenBreakdown(
  periodFullLabel: string,
  total: number,
  breakdown: readonly ActivityCourseBreakdown[],
  locale?: string,
): string {
  const totalPart = `${formatCountUnit(total, 'lesson', locale)} finished`
  const courseParts = breakdown
    .filter(item => item.count > 0)
    .map(item => `${item.name}: ${formatCount(item.count, locale)}`)
  return [periodFullLabel, totalPart, ...courseParts].join('. ')
}

function fallbackCourseName(courseId: string): string {
  return courseId
    .split(/[-_]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

/**
 * Builds the core indexed history up to todayKey, preserving each course's
 * stable ID and shared cover/chart colour.
 */
export function buildActivityIndex(options: {
  records: readonly LessonFinishRecord[]
  courseHints: readonly CourseCatalogHint[]
  todayKey?: string
}): ActivityIndex {
  const todayKey = options.todayKey ?? toLocalDayKey()
  const parsedToday = parseLocalDayKey(todayKey) ?? parseLocalDayKey(toLocalDayKey())!
  const todayUtc = parsedToday.utcMs
  const todayYear = parsedToday.year
  const todayMonth = parsedToday.month - 1

  const validRecords = filterActivityRecordsUpToToday(options.records, todayKey)

  const hintById = new Map<string, CourseCatalogHint>()
  for (const hint of options.courseHints) {
    if (!hintById.has(hint.id)) {
      hintById.set(hint.id, hint)
    }
  }

  const totalsByCourse = new Map<string, number>()
  const countsByDayUtc = new Map<number, Map<string, number>>()
  let earliestUtc: number | null = null

  for (const rec of validRecords) {
    const parsedDay = parseLocalDayKey(rec.localDay)
    if (!parsedDay) continue
    if (earliestUtc === null || parsedDay.utcMs < earliestUtc) {
      earliestUtc = parsedDay.utcMs
    }

    let dayMap = countsByDayUtc.get(parsedDay.utcMs)
    if (!dayMap) {
      dayMap = new Map<string, number>()
      countsByDayUtc.set(parsedDay.utcMs, dayMap)
    }
    dayMap.set(rec.courseId, (dayMap.get(rec.courseId) ?? 0) + 1)
    totalsByCourse.set(rec.courseId, (totalsByCourse.get(rec.courseId) ?? 0) + 1)
  }

  // Order courses that appear in history: installed/known hint order first, then by ID.
  const historyCourseIds = Array.from(totalsByCourse.keys())
  const hintOrder = new Map<string, number>()
  options.courseHints.forEach((hint, idx) => {
    if (!hintOrder.has(hint.id)) hintOrder.set(hint.id, idx)
  })
  historyCourseIds.sort((a, b) => {
    const orderA = hintOrder.get(a)
    const orderB = hintOrder.get(b)
    if (orderA !== undefined && orderB !== undefined) return orderA - orderB
    if (orderA !== undefined) return -1
    if (orderB !== undefined) return 1
    return a.localeCompare(b)
  })

  const courses: ActivityCourseInfo[] = historyCourseIds.map((courseId, index) => {
    const hint = hintById.get(courseId)
    return {
      id: courseId,
      name: hint?.name ?? fallbackCourseName(courseId),
      color: resolveCourseChartColor({
        courseId,
        hue: hint?.hue,
        accentColor: hint?.accentColor,
        fallbackIndex: index,
      }),
    }
  })

  const courseById = new Map<string, ActivityCourseInfo>(courses.map(c => [c.id, c]))

  const earliestYear =
    earliestUtc !== null ? Math.min(todayYear, new Date(earliestUtc).getUTCFullYear()) : todayYear
  const availableYears: CalendarYearChoice[] = ['rolling']
  for (let y = todayYear; y >= earliestYear; y -= 1) {
    availableYears.push(y)
  }

  return {
    todayKey,
    todayUtc,
    todayYear,
    todayMonth,
    records: validRecords,
    courses,
    courseById,
    countsByDayUtc,
    totalRecords: validRecords.length,
    activeDaysCount: countsByDayUtc.size,
    earliestYear,
    availableYears,
  }
}

/**
 * Computes the five intensity levels (0 for zero, 1..4 by strict exceedance of
 * the 25th, 50th, and 75th percentile cutoffs of positive counts).
 */
export function computeIntensityLevels(amounts: readonly number[]): Array<0 | 1 | 2 | 3 | 4> {
  const positives = amounts.filter(amount => amount > 0).sort((a, b) => a - b)
  if (positives.length === 0) {
    return amounts.map(() => 0)
  }
  const cutoffs = [0.25, 0.5, 0.75].map(
    fraction => positives[Math.floor(fraction * (positives.length - 1))]!,
  )
  return amounts.map(amount => {
    if (amount <= 0) return 0
    let level = 1
    for (const cutoff of cutoffs) {
      if (amount > cutoff) level += 1
    }
    return level as 1 | 2 | 3 | 4
  })
}

export function buildSummaryModel(
  index: ActivityIndex,
  installedCourseHints: readonly CourseCatalogHint[] = [],
): ActivitySummaryModel {
  const countsByCourse = new Map<string, number>()
  for (const dayMap of index.countsByDayUtc.values()) {
    for (const [courseId, count] of dayMap) {
      countsByCourse.set(courseId, (countsByCourse.get(courseId) ?? 0) + count)
    }
  }

  // Longest consecutive local-day streak across all recorded days up to today.
  const activeDayUtcs = Array.from(index.countsByDayUtc.keys()).sort((a, b) => a - b)
  let longestRunDays = 0
  let currentRun = 0
  let prevUtc: number | null = null
  for (const utcMs of activeDayUtcs) {
    if (prevUtc !== null && utcMs - prevUtc === DAY_MS) {
      currentRun += 1
    } else {
      currentRun = 1
    }
    if (currentRun > longestRunDays) longestRunDays = currentRun
    prevUtc = utcMs
  }

  let byCourse: ActivityCourseBreakdown[] = index.courses
    .map(course => ({
      courseId: course.id,
      name: course.name,
      count: countsByCourse.get(course.id) ?? 0,
      color: course.color,
    }))
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 6)

  if (byCourse.length === 0 && installedCourseHints.length > 0) {
    byCourse = installedCourseHints.slice(0, 3).map((hint, idx) => ({
      courseId: hint.id,
      name: hint.name,
      count: 0,
      color: resolveCourseChartColor({
        courseId: hint.id,
        hue: hint.hue,
        accentColor: hint.accentColor,
        fallbackIndex: idx,
      }),
    }))
  }

  return {
    lessonsFinished: index.totalRecords,
    coursesStudied: Array.from(countsByCourse.values()).filter(count => count > 0).length,
    daysWithFinish: index.activeDaysCount,
    longestRunDays,
    byCourse,
  }
}

/** Fewest weeks a month label needs before the next one (or the edge). */
export const MONTH_LABEL_MIN_WEEKS = 3

/**
 * Month labels as GitHub and react-activity-calendar place them: each month
 * is named over the first week column whose first day falls in it. The first
 * label is dropped when the next one is fewer than three weeks away, and the
 * last when fewer than three weeks of the calendar are left, so labels never
 * crowd or run off the right edge.
 */
export function calendarMonthLabels(
  days: readonly { column: number; utcMs: number; dayKey: string }[],
  weeks: number,
  shortMonth: Intl.DateTimeFormat,
): ActivityMonthLabel[] {
  const labels: Array<ActivityMonthLabel & { month: number }> = []
  let column = -1
  for (const day of days) {
    if (day.column === column) continue
    column = day.column
    const month = new Date(day.utcMs).getUTCMonth()
    const prev = labels[labels.length - 1]
    if (!prev || prev.month !== month) {
      labels.push({
        key: `${day.dayKey}-${day.column}`,
        label: shortMonth.format(day.utcMs),
        column: day.column,
        month,
      })
    }
  }
  return labels
    .filter((label, idx) => {
      if (idx === 0) {
        const next = labels[1]
        return next !== undefined && next.column - label.column >= MONTH_LABEL_MIN_WEEKS
      }
      if (idx === labels.length - 1) return weeks - label.column >= MONTH_LABEL_MIN_WEEKS
      return true
    })
    .map(({ key, label, column: col }) => ({ key, label, column: col }))
}

export function buildCalendarModel(options: {
  index: ActivityIndex
  yearChoice: CalendarYearChoice
  courseFilterId: string | null
  locale?: string
}): ActivityCalendarModel {
  const { index, yearChoice, courseFilterId, locale } = options
  const formatters = createActivityFormatters(locale)

  const firstUtc =
    yearChoice === 'rolling' ? rollingYearStartUtc(index.todayUtc) : Date.UTC(yearChoice, 0, 1)
  const lastUtc =
    yearChoice === 'rolling' ? index.todayUtc : Date.UTC(yearChoice, 11, 31)

  const leadingSlots = weekdayOfUtc(firstUtc)
  const length = Math.round((lastUtc - firstUtc) / DAY_MS) + 1
  const weeks = Math.ceil((leadingSlots + length) / 7)

  const rawDays = Array.from({ length }, (_, idx) => {
    const utcMs = firstUtc + idx * DAY_MS
    const dayMap = index.countsByDayUtc.get(utcMs)
    const breakdown: ActivityCourseBreakdown[] = []
    let total = 0

    if (dayMap) {
      for (const course of index.courses) {
        if (courseFilterId && course.id !== courseFilterId) continue
        const count = dayMap.get(course.id) ?? 0
        if (count > 0) {
          breakdown.push({
            courseId: course.id,
            name: course.name,
            count,
            color: course.color,
          })
          total += count
        }
      }
    }

    const slot = idx + leadingSlots
    return {
      index: idx,
      utcMs,
      dayKey: formatUtcDayKey(utcMs),
      slot,
      row: slot % 7,
      column: Math.floor(slot / 7),
      total,
      breakdown,
      isToday: utcMs === index.todayUtc,
    }
  })

  const levels = computeIntensityLevels(rawDays.map(day => day.total))
  const days: ActivityCalendarDay[] = rawDays.map((day, idx) => ({
    ...day,
    level: levels[idx] ?? 0,
  }))

  const activeDayCount = days.reduce((sum, day) => sum + (day.total > 0 ? 1 : 0), 0)

  const totalCount = days.reduce((sum, day) => sum + day.total, 0)
  const monthLabels = calendarMonthLabels(days, weeks, formatters.shortMonth)

  const todayOffset = Math.round((index.todayUtc - firstUtc) / DAY_MS)
  const defaultFocusIndex = Math.min(length - 1, Math.max(0, todayOffset))

  return {
    yearChoice,
    courseFilterId,
    firstUtc,
    lastUtc,
    leadingSlots,
    weeks,
    days,
    activeDayCount,
    totalCount,
    monthLabels,
    defaultFocusIndex,
  }
}

export function buildChartModel(options: {
  index: ActivityIndex
  period: ChartPeriod
  locale?: string
}): ActivityChartModel {
  const { index, period, locale } = options
  const formatters = createActivityFormatters(locale)
  const monthly = period === 'year'
  const slots = monthly ? 12 : period === 'month' ? 30 : 7

  const rawBuckets = Array.from({ length: slots }, (_, idx) => {
    const utcMs = monthly
      ? Date.UTC(index.todayYear, index.todayMonth - 11 + idx, 1)
      : index.todayUtc - (slots - 1 - idx) * DAY_MS

    const tick = monthly
      ? formatters.shortMonth.format(utcMs)
      : slots === 7
        ? formatters.shortWeekday.format(utcMs)
        : (slots - 1 - idx) % 7 === 0
          ? formatters.dayTick.format(utcMs)
          : ''

    const counts = new Map<string, number>()
    if (!monthly) {
      const dayMap = index.countsByDayUtc.get(utcMs)
      if (dayMap) {
        for (const [courseId, count] of dayMap) {
          counts.set(courseId, count)
        }
      }
    }

    return {
      key: `${monthly ? 'month' : 'day'}-${utcMs}`,
      utcMs,
      tick,
      label: monthly ? formatters.fullMonth.format(utcMs) : formatters.dayLabel.format(utcMs),
      fullLabel: monthly ? formatters.fullMonth.format(utcMs) : formatters.fullDayLabel.format(utcMs),
      counts,
    }
  })

  if (monthly) {
    const byMonth = new Map<string, Map<string, number>>(
      rawBuckets.map(bucket => [monthKeyFromUtc(bucket.utcMs), bucket.counts]),
    )
    for (const [dayUtc, dayMap] of index.countsByDayUtc) {
      const target = byMonth.get(monthKeyFromUtc(dayUtc))
      if (!target) continue
      for (const [courseId, count] of dayMap) {
        target.set(courseId, (target.get(courseId) ?? 0) + count)
      }
    }
  }

  const withSegments = rawBuckets.map(bucket => {
    const segments: ActivityCourseBreakdown[] = []
    let total = 0
    for (const course of index.courses) {
      const count = bucket.counts.get(course.id) ?? 0
      if (count > 0) {
        segments.push({
          courseId: course.id,
          name: course.name,
          count,
          color: course.color,
        })
        total += count
      }
    }
    return {
      key: bucket.key,
      utcMs: bucket.utcMs,
      tick: bucket.tick,
      label: bucket.label,
      fullLabel: bucket.fullLabel,
      total,
      segments,
    }
  })

  // Trim leading zero months in 12-month view while keeping all later zero slots.
  let trimmed = withSegments
  if (monthly) {
    const firstNonZero = withSegments.findIndex(bucket => bucket.total > 0)
    trimmed = firstNonZero < 0 ? withSegments.slice(-1) : withSegments.slice(firstNonZero)
  }

  const buckets: ActivityChartBucket[] = trimmed.map((bucket, idx) => ({
    ...bucket,
    index: idx,
  }))

  const maxTotal = Math.max(1, ...buckets.map(b => b.total))
  const periodTotal = buckets.reduce((sum, b) => sum + b.total, 0)
  const dense = slots > 12

  return {
    period,
    monthly,
    dense,
    staggered: dense && maxTotal > 9,
    buckets,
    maxTotal,
    periodTotal,
  }
}

export interface ActivitySessionsBucket {
  index: number
  key: string
  tick: string
  fullLabel: string
  total: number
  activeDays: number
  segments: ActivityCourseBreakdown[]
}

export interface ActivitySessionsModel {
  buckets: ActivitySessionsBucket[]
  maxTotal: number
  totalFinishes: number
  activeDays: number
  avgPerActiveDay: number
  busiestDayLabel: string | null
}

/**
 * Group lesson finishes by day of the week (Sunday..Saturday) to show
 * study rhythm and sessions per active day without fabricating hourly data.
 */
export function buildSessionsModel(options: {
  index: ActivityIndex
  locale?: string
}): ActivitySessionsModel {
  const { index, locale } = options
  const formatters = createActivityFormatters(locale)
  const fullWeekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })

  const raw = Array.from({ length: 7 }, (_, dayIdx) => {
    const refUtc = Date.UTC(2024, 0, 7 + dayIdx) // 2024-01-07 is Sunday
    return {
      index: dayIdx,
      key: `weekday-${dayIdx}`,
      tick: formatters.shortWeekday.format(refUtc),
      fullLabel: fullWeekday.format(refUtc),
      activeDays: 0,
      counts: new Map<string, number>(),
    }
  })

  for (const [dayUtc, dayMap] of index.countsByDayUtc) {
    const bucket = raw[weekdayOfUtc(dayUtc)]
    if (!bucket) continue
    let daySum = 0
    for (const [courseId, count] of dayMap) {
      if (count <= 0) continue
      daySum += count
      bucket.counts.set(courseId, (bucket.counts.get(courseId) ?? 0) + count)
    }
    if (daySum > 0) {
      bucket.activeDays += 1
    }
  }

  let totalFinishes = 0
  let busiestIdx = -1
  let busiestTotal = 0

  const buckets: ActivitySessionsBucket[] = raw.map(b => {
    const segments: ActivityCourseBreakdown[] = []
    let total = 0
    for (const course of index.courses) {
      const count = b.counts.get(course.id) ?? 0
      if (count > 0) {
        segments.push({
          courseId: course.id,
          name: course.name,
          count,
          color: course.color,
        })
        total += count
      }
    }
    totalFinishes += total
    if (total > busiestTotal) {
      busiestTotal = total
      busiestIdx = b.index
    }
    return {
      index: b.index,
      key: b.key,
      tick: b.tick,
      fullLabel: b.fullLabel,
      total,
      activeDays: b.activeDays,
      segments,
    }
  })

  const maxTotal = Math.max(1, ...buckets.map(b => b.total))
  const avgPerActiveDay =
    index.activeDaysCount > 0 ? totalFinishes / index.activeDaysCount : 0

  return {
    buckets,
    maxTotal,
    totalFinishes,
    activeDays: index.activeDaysCount,
    avgPerActiveDay,
    busiestDayLabel: busiestIdx >= 0 ? buckets[busiestIdx]!.fullLabel : null,
  }
}
