import { describe, expect, it } from 'vitest'
import {
  FIXED_PREVIEW_TODAY,
  buildSampleActivityRecords,
  computeLearningStats,
  finishedLessonCount,
  finishedLessonRecords,
  getSampleLibraryCourses,
  siteCoursesToStatInputs,
  type SiteCourse,
} from '../courses'
import { buildActivityIndex, buildChartModel, buildSummaryModel } from '../ui/activity/activityModel'
import { siteCourseToHomeItem } from '../home/homeData'
import { siteCourseToLibraryCourse } from '../library/libraryData'

/**
 * J2 row 1: Profile's numbers must agree with each other and with Home and
 * the Library. Builds every Profile number from the forty samples the way
 * the page does and checks they count the same lessons.
 */
function profileNumbers(courses: SiteCourse[], log = buildSampleActivityRecords(FIXED_PREVIEW_TODAY)) {
  const todayKey = FIXED_PREVIEW_TODAY
  const records = finishedLessonRecords({ courses, records: log, todayKey })
  const stats = computeLearningStats({ courses: siteCoursesToStatInputs(courses), activityRecords: records, todayKey })
  const hints = courses.map(c => ({ id: c.id, name: c.name, hue: c.cover.hue }))
  const index = buildActivityIndex({ records, courseHints: hints, todayKey })
  const summary = buildSummaryModel(index)
  const chart = buildChartModel({ index, period: 'year' })
  const chartTotal = chart.buckets.reduce((sum, b) => sum + b.total, 0)
  return { records, stats, index, summary, chartTotal }
}

describe('Profile numbers come from one source', () => {
  const courses = getSampleLibraryCourses()

  it('the sample activity log holds one finish per finished lesson', () => {
    const log = buildSampleActivityRecords(FIXED_PREVIEW_TODAY)
    const expected = courses.reduce((sum, c) => sum + finishedLessonCount(c), 0)
    expect(log).toHaveLength(expected)
    const keys = new Set(log.map(r => `${r.courseId}::${r.lessonId}`))
    expect(keys.size).toBe(expected)
    // A streak shows: finishes today and yesterday.
    expect(log.some(r => r.localDay === FIXED_PREVIEW_TODAY)).toBe(true)
    expect(log.some(r => r.localDay === '2026-12-06')).toBe(true)
  })

  it('Your progress, Learning summary, Lessons over time and Finishes by course agree', () => {
    const { stats, summary, chartTotal, index } = profileNumbers(courses)
    expect(stats.lessonsFinished).toBeGreaterThan(0)
    expect(summary.lessonsFinished).toBe(stats.lessonsFinished)
    expect(chartTotal).toBe(stats.lessonsFinished)
    expect(summary.coursesStudied).toBe(stats.coursesStudied)
    expect(stats.donut.slices.reduce((sum, s) => sum + s.count, 0)).toBe(stats.lessonsFinished)
    expect(stats.daysActive).toBe(index.activeDaysCount)
  })

  it('no course shows more finishes than it has lessons, and each agrees with Home and the Library', () => {
    const { index } = profileNumbers(courses)
    const totals = new Map<string, number>()
    for (const day of index.countsByDayUtc.values()) {
      for (const [id, n] of day) totals.set(id, (totals.get(id) ?? 0) + n)
    }
    for (const course of courses) {
      const finishes = totals.get(course.id) ?? 0
      expect(finishes).toBeLessThanOrEqual(course.lessons.length)
      expect(finishes).toBe(finishedLessonCount(course))
      expect(siteCourseToHomeItem(course, true).completedLessons).toBe(finishes)
      expect(siteCourseToLibraryCourse(course).completedLessons).toBe(finishes)
    }
    // A course not started has no finishes anywhere.
    const notStarted = courses.filter(c => finishedLessonCount(c) === 0)
    expect(notStarted.length).toBeGreaterThan(0)
    for (const c of notStarted) expect(totals.has(c.id)).toBe(false)
  })

  it('a stray, repeated, future or off-course log never adds finishes', () => {
    const [a, b] = courses.filter(c => finishedLessonCount(c) > 0)
    const off = { ...b!, enabled: false }
    const log = [
      { courseId: a!.id, lessonId: a!.progress.completedLessonIds[0]!, localDay: '2026-11-01' },
      { courseId: a!.id, lessonId: a!.progress.completedLessonIds[0]!, localDay: '2026-11-03' },
      { courseId: a!.id, lessonId: 'not-a-lesson', localDay: '2026-11-02' },
      { courseId: a!.id, lessonId: a!.progress.completedLessonIds[1] ?? 'x', localDay: '2027-01-01' },
      { courseId: 'gone-course', lessonId: 'l1', localDay: '2026-11-02' },
      { courseId: off.id, lessonId: off.progress.completedLessonIds[0]!, localDay: '2026-11-02' },
    ]
    const records = finishedLessonRecords({ courses: [a!, off], records: log, todayKey: FIXED_PREVIEW_TODAY })
    expect(records).toHaveLength(finishedLessonCount(a!))
    // The first finish day wins.
    expect(records.find(r => r.lessonId === a!.progress.completedLessonIds[0])!.localDay).toBe('2026-11-01')
    expect(records.every(r => r.localDay <= FIXED_PREVIEW_TODAY)).toBe(true)
  })

  it('progress with ids that are not lessons counts only real lessons', () => {
    const course = courses.find(c => c.lessons.length > 2)!
    const padded: SiteCourse = {
      ...course,
      progress: {
        ...course.progress,
        completedLessonIds: [...course.lessons.map(l => l.id), 'old-1', 'old-2', course.lessons[0]!.id],
      },
    }
    expect(finishedLessonCount(padded)).toBe(course.lessons.length)
    const stats = computeLearningStats({ courses: siteCoursesToStatInputs([padded]) })
    expect(stats.lessonsFinished).toBe(course.lessons.length)
  })
})
