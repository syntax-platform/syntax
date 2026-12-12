import type { CourseCoverHue } from '../../library/libraryModel'
import { formatCount, type ActivityCourseBreakdown, type CalendarYearChoice } from './activityModel'
import type { PopupCourseRow } from '../popup'

export function popupDayWhen(utcMs: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(utcMs)
}

/** "December 7" for one day, "December 1 to 7" when the bar covers a month. */
export function barSpanLabel(
  utcMs: number,
  monthly: boolean,
  todayUtc: number,
  locale?: string,
): string {
  const dayFmt = new Intl.DateTimeFormat(locale, {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
  if (!monthly) return dayFmt.format(utcMs)
  const start = new Date(utcMs)
  const year = start.getUTCFullYear()
  const month = start.getUTCMonth()
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const endUtc = Math.min(Date.UTC(year, month, lastDay), todayUtc)
  const endDay = new Date(endUtc).getUTCDate()
  const monthName = new Intl.DateTimeFormat(locale, {
    month: 'long',
    timeZone: 'UTC',
  }).format(utcMs)
  if (endDay <= 1) return `${monthName} 1`
  return `${monthName} 1 to ${endDay}`
}

export function toPopupCourses(
  breakdown: readonly ActivityCourseBreakdown[],
  hueById?: ReadonlyMap<string, CourseCoverHue | undefined>,
): PopupCourseRow[] {
  return breakdown
    .filter(item => item.count > 0)
    .map(item => ({
      id: item.courseId,
      name: item.name,
      count: item.count,
      hue: hueById?.get(item.courseId),
    }))
}

function pluralWeekday(name: string): string {
  return name.endsWith('s') ? name : `${name}s`
}

export function busiestWeekdayLabel(
  days: readonly { utcMs: number; total: number }[],
  locale?: string,
): string | null {
  const counts = [0, 0, 0, 0, 0, 0, 0]
  for (const day of days) {
    counts[new Date(day.utcMs).getUTCDay()] += day.total
  }
  let best = 0
  for (let i = 1; i < 7; i += 1) {
    if (counts[i] > counts[best]) best = i
  }
  if (counts[best] <= 0) return null
  const name = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(Date.UTC(2024, 0, 7 + best))
  return pluralWeekday(name)
}

export function activityRangeSentence(
  total: number,
  yearChoice: CalendarYearChoice,
  days: readonly { utcMs: number; total: number }[],
  locale?: string,
): string {
  const range = yearChoice === 'rolling' ? 'the last 12 months' : String(yearChoice)
  const lessons = `${formatCount(total, locale)} ${total === 1 ? 'lesson' : 'lessons'}`
  const often = busiestWeekdayLabel(days, locale)
  return `${lessons} in ${range}${often ? `, most often on ${often}` : ''}.`
}

export function daySpoken(
  when: string,
  total: number,
  courses: readonly PopupCourseRow[],
): string {
  const ranked = [...courses].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  const shown = ranked.slice(0, 3)
  const more = ranked.length - shown.length
  const parts = [when, `${total} ${total === 1 ? 'Lesson' : 'Lessons'} Finished`]
  if (ranked.length === 1) {
    parts.push(shown[0]!.name)
  } else {
    for (const course of shown) parts.push(`${course.name}, ${course.count}`)
  }
  if (more > 0) parts.push(`and ${more} more ${more === 1 ? 'course' : 'courses'}`)
  return parts.join('. ')
}
