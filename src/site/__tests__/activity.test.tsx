import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  filterActivityRecordsUpToToday,
  formatUtcDayKey,
  parseLocalDayKey,
  recordLessonFinish,
  readLocalLessonActivityRecords,
  type LessonFinishRecord,
} from '../courses'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishLog, placedCourses, THREE_COURSES, TODAY } from './testCourses'
import {
  buildActivityIndex,
  buildCalendarModel,
  buildChartModel,
  computeIntensityLevels,
} from '../ui/activity/activityModel'

/**
 * A dense year of finishes in three courses, for the timeline's interaction
 * tests (popups, capsules, bars).
 */
const THREE_COURSE_IDS = [
  'sample-boolean-circuits',
  'sample-patterns-in-sound',
  'sample-counting-arrangements',
] as const

function buildThreeCourseRecords(todayKey: string): LessonFinishRecord[] {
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
      const courseId = THREE_COURSE_IDS[courseIdx]!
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

const THREE_COURSE_RECORDS = buildThreeCourseRecords(TODAY)

function mockMatchMedia(overrides?: { reducedMotion?: boolean; dark?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce')
        ? Boolean(overrides?.reducedMotion)
        : query.includes('prefers-color-scheme: dark')
          ? Boolean(overrides?.dark)
          : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

const COURSES = placedCourses(THREE_COURSES).map(c => ({ id: c.id, name: c.name, hue: c.cover.hue }))
const RECORDS = finishLog(placedCourses(THREE_COURSES), TODAY)

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Activity calendar math and deduplication', () => {
  it('builds 365+ local days in 53 Sunday-first weeks and ignores future dates', () => {
    // Sunday 2026-12-06 gives exactly 365 local days (Sun Dec 7 2025 through Sun Dec 6 2026).
    const indexSunday = buildActivityIndex({
      records: [
        { courseId: 'sample-boolean-circuits', lessonId: 'when-is-a-wire-on', localDay: '2026-12-06' },
        { courseId: 'sample-boolean-circuits', lessonId: 'both-have-to-be-on', localDay: '2026-12-08' },
      ],
      courseHints: COURSES,
      todayKey: '2026-12-06',
    })
    const calSunday = buildCalendarModel({
      index: indexSunday,
      yearChoice: 'rolling',
      courseFilterId: null,
      locale: 'en-US',
    })

    expect(calSunday.days.length).toBe(365)
    expect(calSunday.weeks).toBe(53)
    expect(calSunday.leadingSlots).toBe(0)
    expect(calSunday.days[0]?.row).toBe(0)
    expect(calSunday.days[0]?.dayKey).toBe('2025-12-07')
    expect(calSunday.days[calSunday.days.length - 1]?.dayKey).toBe('2026-12-06')
    // Future-dated 2026-12-08 record is excluded until that day arrives.
    expect(indexSunday.totalRecords).toBe(1)

    // Monday 2026-12-07 gives 366 days starting Sunday 2025-12-07 across 53 Sunday-first weeks.
    const indexMonday = buildActivityIndex({
      records: RECORDS,
      courseHints: COURSES,
      todayKey: TODAY,
    })
    const calMonday = buildCalendarModel({
      index: indexMonday,
      yearChoice: 'rolling',
      courseFilterId: null,
      locale: 'en-US',
    })
    expect(calMonday.days.length).toBe(366)
    expect(calMonday.weeks).toBe(53)
    expect(calMonday.days[0]?.row).toBe(0)
    expect(calMonday.days[calMonday.days.length - 1]?.row).toBe(1)

    // Explicit year 2026 starts on Thursday Jan 1 (row 4) and ends Dec 31.
    const cal2026 = buildCalendarModel({
      index: indexMonday,
      yearChoice: 2026,
      courseFilterId: null,
      locale: 'en-US',
    })
    expect(cal2026.days.length).toBe(365)
    expect(cal2026.leadingSlots).toBe(4)
    expect(cal2026.days[0]?.dayKey).toBe('2026-01-01')
    expect(cal2026.days[cal2026.days.length - 1]?.dayKey).toBe('2026-12-31')
  })

  it('maps counts to the five intensity shades (0 through 4) using strict quartile cutoffs', () => {
    const levels = computeIntensityLevels([0, 1, 2, 3, 4, 5, 6, 7, 8])
    // Positives: [1,2,3,4,5,6,7,8], indices 0..7 -> cutoffs at floor(.25*7)=1 (2), floor(.5*7)=3 (4), floor(.75*7)=5 (6)
    expect(levels).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4])

    // Ties leave upper shades unused.
    expect(computeIntensityLevels([0, 2, 2, 2])).toEqual([0, 1, 1, 1])
    expect(computeIntensityLevels([0, 0, 0])).toEqual([0, 0, 0])
  })

  it('counts a finish only once per lesson per local day and allows retakes on a later day', () => {
    recordLessonFinish({ courseId: 'sample-boolean-circuits', lessonId: 'when-is-a-wire-on', localDay: '2026-12-07' })
    recordLessonFinish({ courseId: 'sample-boolean-circuits', lessonId: 'when-is-a-wire-on', localDay: '2026-12-07' })
    recordLessonFinish({ courseId: 'sample-boolean-circuits', lessonId: 'both-have-to-be-on', localDay: '2026-12-07' })
    recordLessonFinish({ courseId: 'sample-boolean-circuits', lessonId: 'when-is-a-wire-on', localDay: '2026-12-08' })

    const saved = readLocalLessonActivityRecords()
    expect(saved.length).toBe(3)

    const upToDec7 = filterActivityRecordsUpToToday(saved, '2026-12-07')
    expect(upToDec7.length).toBe(2)

    const upToDec8 = filterActivityRecordsUpToToday(saved, '2026-12-08')
    expect(upToDec8.length).toBe(3)
  })
})
