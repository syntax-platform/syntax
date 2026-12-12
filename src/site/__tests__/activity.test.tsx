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
import {
  FIXED_PREVIEW_TODAY,
  SAMPLE_ACTIVITY_RECORDS,
  SAMPLE_COURSES_THREE_IN_PROGRESS,
} from '../home/homeFixtures'
import {
  buildActivityIndex,
  buildCalendarModel,
  buildChartModel,
  computeIntensityLevels,
} from '../ui/activity/activityModel'
import { ActivityTimeline } from '../ui/activity/ActivityTimeline'

/**
 * A dense year of finishes in three courses, for the timeline's interaction
 * tests (popups, capsules, bars). These are not the preview samples: the
 * preview's activity log is built from the sample courses' own progress.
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

const THREE_COURSE_RECORDS = buildThreeCourseRecords(FIXED_PREVIEW_TODAY)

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

const SAMPLE_COURSES = SAMPLE_COURSES_THREE_IN_PROGRESS.map(c => ({
  id: c.id,
  name: c.name,
  hue: c.hue,
}))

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
      courseHints: SAMPLE_COURSES,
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
      records: SAMPLE_ACTIVITY_RECORDS,
      courseHints: SAMPLE_COURSES,
      todayKey: FIXED_PREVIEW_TODAY,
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

describe('ActivityTimeline interactions, capsules, bars, colours, and states', () => {
  it('opens day popup on hover, tap, and keyboard focus with date, total, and per-course lines, and Escape closes it', () => {
    render(
      <ActivityTimeline
        courses={SAMPLE_COURSES}
        todayKey={FIXED_PREVIEW_TODAY}
        fixtureRecords={THREE_COURSE_RECORDS}
        fixtureState="ready"
      />,
    )

    const grid = screen.getByTestId('activity-calendar-grid')
    const todayCell = grid.querySelector<HTMLButtonElement>(`[data-date="${FIXED_PREVIEW_TODAY}"]`)!
    const emptyCell = grid.querySelector<HTMLButtonElement>('[data-date="2026-12-05"]')!
    const popup = screen.getByTestId('activity-popup')

    expect(todayCell.getAttribute('aria-current')).toBe('date')
    expect(todayCell.dataset.count).toBe('6')
    expect(popup.getAttribute('data-open')).toBe('false')

    // 1. Mouse hover on active day
    fireEvent.pointerOver(todayCell, { pointerType: 'mouse' })
    expect(popup.getAttribute('data-open')).toBe('true')
    expect(popup.textContent).toContain('December 7')
    expect(popup.textContent).toContain('6 Lessons Finished')
    expect(popup.textContent).toContain('Circuits That Decide')
    expect(popup.textContent).toContain('Patterns in Sound')
    expect(popup.textContent).toContain('Counting Arrangements')

    // Escape closes it
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(popup.getAttribute('data-open')).toBe('false')

    // 2. Touch tap opens popup
    fireEvent.pointerDown(todayCell, { pointerType: 'touch' })
    expect(popup.getAttribute('data-open')).toBe('true')
    expect(popup.textContent).toContain('6 Lessons Finished')

    // Outside tap closes popup
    fireEvent.pointerDown(document.body, { pointerType: 'touch' })
    expect(popup.getAttribute('data-open')).toBe('false')

    // 3. Keyboard focus + navigation opens popup even for zero days
    fireEvent.keyDown(document, { key: 'Tab' })
    fireEvent.focus(todayCell)
    expect(popup.getAttribute('data-open')).toBe('true')
    expect(popup.textContent).toContain('6 Lessons Finished')

    fireEvent.keyDown(todayCell, { key: 'Enter' })
    expect(popup.getAttribute('data-open')).toBe('true')

    // An empty day stays quiet. The square still says the zero out loud.
    fireEvent.focus(emptyCell)
    expect(popup.getAttribute('data-open')).toBe('false')
    expect(emptyCell.getAttribute('aria-label')).toContain('0 Lessons Finished')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(popup.getAttribute('data-open')).toBe('false')
  })

  it('changes displayed data when switching year, course filter, and chart period capsules', () => {
    const replaceSpy = vi.spyOn(window.history, 'replaceState')

    render(
      <ActivityTimeline
        courses={SAMPLE_COURSES}
        todayKey={FIXED_PREVIEW_TODAY}
        fixtureRecords={THREE_COURSE_RECORDS}
        fixtureState="ready"
      />,
    )

    const dayHeadline = screen.getByTestId('activity-day-headline')
    const chartHeadline = screen.getByTestId('activity-chart-headline')
    const initialDaysText = dayHeadline.textContent
    const initialChartText = chartHeadline.textContent

    // Switch calendar to explicit year 2025
    fireEvent.click(screen.getByTestId('activity-year-trigger'))
    fireEvent.click(screen.getByTestId('activity-year-option-2025'))
    expect(screen.getByTestId('activity-year-trigger').textContent).toContain('2025')
    expect(dayHeadline.textContent).not.toBe(initialDaysText)
    // Chart stays on its own range
    expect(chartHeadline.textContent).toBe(initialChartText)
    expect(replaceSpy).toHaveBeenCalled()
    expect(window.location.search).toContain('calendar=2025')

    // Return to rolling year, then filter to one course
    fireEvent.click(screen.getByTestId('activity-year-trigger'))
    fireEvent.click(screen.getByTestId('activity-year-option-rolling'))
    expect(dayHeadline.textContent).toBe(initialDaysText)

    // The course filter is the Library's filter menu (P2): one trigger, a list of courses.
    const courseTrigger = screen.getByTestId('activity-course-trigger')
    expect(courseTrigger.textContent).toContain('All Courses')
    fireEvent.click(courseTrigger)
    fireEvent.click(screen.getByTestId('activity-course-option-sample-boolean-circuits'))
    expect(screen.getByTestId('activity-course-trigger').textContent).toContain('Circuits That Decide')
    expect(screen.getByTestId('activity-course-trigger').className).toContain('is-filtered')
    expect(dayHeadline.textContent).not.toBe(initialDaysText)
    // Chart headline remains unaffected by calendar course filter
    expect(chartHeadline.textContent).toBe(initialChartText)

    // Day popup under single-course filter shows only that course
    const todayCell = screen.getByTestId('activity-calendar-grid').querySelector<HTMLButtonElement>(`[data-date="${FIXED_PREVIEW_TODAY}"]`)!
    fireEvent.pointerOver(todayCell, { pointerType: 'mouse' })
    const popup = screen.getByTestId('activity-popup')
    expect(popup.textContent).toContain('3 Lessons Finished')
    expect(popup.textContent).toContain('Circuits That Decide')
    expect(popup.textContent).not.toContain('Patterns in Sound')

    // Switch chart period to Week (7 days)
    fireEvent.click(screen.getByTestId('activity-period-trigger'))
    fireEvent.click(screen.getByTestId('activity-period-option-week'))
    expect(screen.getByTestId('activity-period-trigger').textContent).toContain('Week')
    expect(screen.getByTestId('activity-chart-bars').querySelectorAll('.sx-activity-bucket').length).toBe(7)
    expect(window.location.search).toContain('trend=week')
  })

  it('keeps stacked bar totals equal to the sum of their course segments and shares cover colours', () => {
    const index = buildActivityIndex({
      records: SAMPLE_ACTIVITY_RECORDS,
      courseHints: SAMPLE_COURSES,
      todayKey: FIXED_PREVIEW_TODAY,
    })

    for (const period of ['week', 'month', 'year'] as const) {
      const model = buildChartModel({ index, period, locale: 'en-US' })
      let sumBuckets = 0
      for (const bucket of model.buckets) {
        const pieceSum = bucket.segments.reduce((acc, seg) => acc + seg.count, 0)
        expect(bucket.total).toBe(pieceSum)
        sumBuckets += bucket.total
      }
      expect(model.periodTotal).toBe(sumBuckets)
    }

    render(
      <ActivityTimeline
        courses={SAMPLE_COURSES}
        todayKey={FIXED_PREVIEW_TODAY}
        fixtureRecords={SAMPLE_ACTIVITY_RECORDS}
        fixtureState="ready"
      />,
    )

    const barsContainer = screen.getByTestId('activity-chart-bars')
    const buckets = Array.from(barsContainer.querySelectorAll<HTMLButtonElement>('.sx-activity-bucket'))
    expect(buckets.length).toBeGreaterThan(0)

    for (const bucket of buckets) {
      const expectedTotal = Number(bucket.dataset.total)
      const segments = Array.from(bucket.querySelectorAll<HTMLElement>('.sx-activity-segment'))
      const pieceSum = segments.reduce((acc, seg) => acc + Number(seg.dataset.segmentCount), 0)
      expect(pieceSum).toBe(expectedTotal)
      const annotation = bucket.querySelector('.sx-activity-annotation')
      if (expectedTotal > 0) {
        expect(annotation?.textContent).toBe(String(expectedTotal))
      } else {
        expect(annotation).toBeNull()
      }
    }

    // Course colours match CourseCover's shared hue colours
    const curvesSegment = barsContainer.querySelector<HTMLElement>(
      '.sx-activity-segment[data-course-id="sample-boolean-circuits"]',
    )!
    expect(curvesSegment.style.getPropertyValue('--course-color-light')).toBe(
      COURSE_HUE_LINE_COLORS.emerald.light,
    )
    expect(curvesSegment.style.getPropertyValue('--course-color-dark')).toBe(
      COURSE_HUE_LINE_COLORS.emerald.dark,
    )

    // Hovering a bar opens the bar popup with matching course breakdown and dims other bars
    const lastBar = buckets[buckets.length - 1]!
    fireEvent.pointerOver(lastBar, { pointerType: 'mouse' })
    expect(barsContainer.getAttribute('data-dimming')).toBe('true')
    const popup = screen.getByTestId('activity-popup')
    expect(popup.getAttribute('data-open')).toBe('true')
    expect(popup.dataset.kind).toBe('bar')
    expect(popup.textContent).toContain('December 1 to')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(popup.getAttribute('data-open')).toBe('false')
    expect(barsContainer.getAttribute('data-dimming')).toBeNull()
  })

  it('renders loading, empty, and failed states with exact words and working retry', async () => {
    const { rerender } = render(
      <ActivityTimeline
        courses={SAMPLE_COURSES}
        todayKey={FIXED_PREVIEW_TODAY}
        fixtureState="loading"
        fixtureRecords={[]}
      />,
    )

    expect(screen.getByText('Loading learning activity')).toBeTruthy()
    expect(screen.getByTestId('activity-loading-placeholder')).toBeTruthy()
    expect(screen.getByTestId('activity-year-trigger').hasAttribute('disabled')).toBe(true)
    expect(screen.queryByTestId('activity-chart-section')).toBeNull()

    rerender(
      <ActivityTimeline
        courses={SAMPLE_COURSES}
        todayKey={FIXED_PREVIEW_TODAY}
        fixtureState="empty"
        fixtureRecords={[]}
      />,
    )

    expect(screen.getByTestId('activity-day-headline').textContent).toContain('0 lessons')
    expect(screen.getByText('Finish a lesson to add your first day.')).toBeTruthy()
    expect(screen.getByTestId('activity-calendar-grid').querySelectorAll('[data-level="0"]').length).toBe(366)
    expect(screen.queryByTestId('activity-chart-section')).toBeNull()

    // Failed state with retry transitioning to ready via async loader
    let attempts = 0
    const recordsAfterRetry: LessonFinishRecord[] = [
      { courseId: 'sample-boolean-circuits', lessonId: 'when-is-a-wire-on', localDay: FIXED_PREVIEW_TODAY },
    ]
    const loader = vi.fn(async () => {
      attempts += 1
      if (attempts === 1) {
        throw new Error('storage read failed')
      }
      return { records: recordsAfterRetry }
    })

    cleanup()
    render(
      <ActivityTimeline
        courses={SAMPLE_COURSES}
        todayKey={FIXED_PREVIEW_TODAY}
        loadActivity={loader}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('activity-error-notice')).toBeTruthy()
    })
    expect(screen.getByText('Learning activity could not load.')).toBeTruthy()
    const retryBtn = screen.getByRole('button', { name: 'Retry activity' })
    expect(retryBtn).toBeTruthy()

    await act(async () => {
      fireEvent.click(retryBtn)
    })

    await waitFor(() => {
      expect(screen.getByTestId('activity-day-headline').textContent).toContain('1 lesson')
    })
    expect(screen.getByTestId('activity-chart-section')).toBeTruthy()
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('respects prefers-reduced-motion by disabling animation frames and marking reduced motion', () => {
    mockMatchMedia({ reducedMotion: true })
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')

    render(
      <ActivityTimeline
        courses={SAMPLE_COURSES}
        todayKey={FIXED_PREVIEW_TODAY}
        fixtureRecords={SAMPLE_ACTIVITY_RECORDS}
        fixtureState="ready"
      />,
    )

    const root = screen.getByTestId('activity-timeline')
    expect(root.getAttribute('data-reduced-motion')).toBe('true')

    rafSpy.mockClear()
    fireEvent.click(screen.getByTestId('activity-period-trigger'))
    fireEvent.click(screen.getByTestId('activity-period-option-week'))

    const expectedWeekTotal = buildChartModel({
      index: buildActivityIndex({
        records: SAMPLE_ACTIVITY_RECORDS,
        courseHints: SAMPLE_COURSES,
        todayKey: FIXED_PREVIEW_TODAY,
      }),
      period: 'week',
      locale: 'en-US',
    }).periodTotal

    // Under reduced motion, the total updates at once. The menu may return
    // focus on one frame; it does not run a counting loop.
    expect(screen.getByTestId('activity-chart-headline').textContent).toContain(
      `${expectedWeekTotal} lessons`,
    )
    expect(rafSpy.mock.calls.length).toBeLessThanOrEqual(1)
  })
})
