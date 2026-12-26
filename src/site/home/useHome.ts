import { useEffect, useMemo, useState } from 'react'
import { readFirstLessonDay, toLocalDayKey, useSiteCourses, type SiteCourse } from '../courses'
import type { Arrival } from '../core/sync/syncState'
import { useCodeAhead } from '../lesson/parts/code/useCodeAhead'
import { readInstalledHomeCourses, type HomeCourseItem } from './homeData'
import { planHome, type HomePlan } from './homePlan'

export interface HomeView {
  status: HomePlan['state']
  plan: HomePlan
  offline: boolean
  installed: HomeCourseItem[]
  /** Lessons anyone can add that are not on this device. */
  lessonsToAdd: SiteCourse[]
  /** A short line under the greeting, when there is something to say. */
  note: string | null
  state: Arrival
  refresh: () => void
}

export function useHome(signedIn: boolean): HomeView {
  const { courses, available, state, refresh } = useSiteCourses()
  const offline = !useOnline()

  const installed = useMemo(() => readInstalledHomeCourses(courses), [courses])

  const lessonsToAdd = useMemo(
    () => available.filter(course => !installed.some(mine => mine.id === course.id)),
    [available, installed],
  )

  const plan = useMemo(() => planHome(installed), [installed])
  const next = plan.lead?.course
  useCodeAhead(next && courses.find(course => course.id === next.id), next?.nextLessonId)

  return {
    status: plan.state,
    state,
    refresh,
    plan,
    offline,
    installed,
    lessonsToAdd,
    note: readNote(signedIn),
  }
}

function readNote(signedIn: boolean): string | null {
  const startedToday = !signedIn && readFirstLessonDay() === toLocalDayKey()
  return startedToday ? 'Your progress is saved on this device.' : null
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  useEffect(() => {
    const sync = (event: Event) => setOnline(event.type === 'online')
    window.addEventListener('offline', sync)
    window.addEventListener('online', sync)
    return () => {
      window.removeEventListener('offline', sync)
      window.removeEventListener('online', sync)
    }
  }, [])
  return online
}
