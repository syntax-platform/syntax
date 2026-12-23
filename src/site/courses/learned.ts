import { useSiteCourses } from './index'
import { toLocalDayKey } from './days'
import { finishedLessonRecords, readLocalLessonActivityRecords } from './finishedLessons'
import type { LessonFinishRecord } from './courseStateStore'
import { computeLearningStats, siteCoursesToStatInputs, type LearningStatsSummary } from './stats'
import { computeStreakStats } from './streak'
import type { SiteCourse } from './types'

export interface Learned {
  todayKey: string
  /** One for each finished lesson of a course that is on, dated from the diary: every number counts these. */
  records: LessonFinishRecord[]
  stats: LearningStatsSummary
  streaks: { currentStreak: number; bestStreak: number }
}

let last: { courses: readonly SiteCourse[]; learned: Learned } | null = null

/** Everything that is worked out from what this person did, once for each change, for every screen that shows a part of it. */
export function useLearned(): Learned {
  const { courses } = useSiteCourses()
  const todayKey = toLocalDayKey()
  if (last?.courses !== courses || last.learned.todayKey !== todayKey) {
    const records = finishedLessonRecords({ courses, records: readLocalLessonActivityRecords(), todayKey })
    last = {
      courses,
      learned: {
        todayKey,
        records,
        stats: computeLearningStats({ courses: siteCoursesToStatInputs(courses), activityRecords: records, todayKey, groupBy: 'subject' }),
        streaks: computeStreakStats(records, todayKey),
      },
    }
  }
  return last.learned
}
