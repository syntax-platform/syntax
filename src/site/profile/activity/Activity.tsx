import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { LessonFinishRecord } from '../../courses'
import { buildActivityIndex, type CourseHint, type Period, type YearChoice } from './model'
import './activity.css'

const ActivityContext = createContext<ReturnType<typeof useChoices> | null>(null)
export const useActivity = () => useContext(ActivityContext)!

export interface ActivityProviderProps {
  courses: readonly CourseHint[]
  todayKey: string
  /** One for each lesson that was finished (courses/learned.ts). */
  records: readonly LessonFinishRecord[]
  children: ReactNode
}

function useChoices({ courses, todayKey, records }: Omit<ActivityProviderProps, 'children'>) {
  const index = useMemo(() => buildActivityIndex({ records, courseHints: courses, todayKey }), [records, courses, todayKey])
  const [year, setYear] = useState<YearChoice>('rolling')
  const [courseId, setCourseId] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('year')
  return {
    index,
    year: index.years.includes(year) ? year : 'rolling' as const,
    setYear,
    /** The one course that is looked at, or all of them. */
    course: index.courses.find(course => course.id === courseId) ?? null,
    setCourseId,
    period,
    setPeriod,
  }
}

/** What Statistics' charts share: what is counted, and the year, course and period chosen, kept while another tab shows. */
export function ActivityProvider({ children, ...from }: ActivityProviderProps) {
  return <ActivityContext value={useChoices(from)}>{children}</ActivityContext>
}
