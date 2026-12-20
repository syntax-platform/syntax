import { useEffect, useMemo, useState } from 'react'
import { readHomeRecency, toLocalDayKey, useSiteCourses, type SiteCourse } from '../courses'
import { getAllJoinedActiveClasses, getJoinedSchools, useStudentState } from '../student/studentStore'
import { cleanDisplayWords, readInstalledHomeCourses, siteCourseToHomeItem, type HomeCourseItem } from './homeData'
import { planHome, type HomePlan } from './homePlan'
import { collectAssignments } from './homeSchool'

export interface HomeView {
  status: HomePlan['state']
  plan: HomePlan
  offline: boolean
  /** With My School, and in one. */
  school: ReturnType<typeof getJoinedSchools>[number] | null
  mode: 'school' | 'solo'
  /** On your own, the school you joined before, if any. */
  pausedSchool: ReturnType<typeof getJoinedSchools>[number] | null
  installed: HomeCourseItem[]
  /** Lessons anyone can add that are not on this device. */
  lessonsToAdd: SiteCourse[]
  /** A short line under the greeting, when there is something to say. */
  note: string | null
}

export function useHome(signedIn: boolean): HomeView {
  const { courses, available } = useSiteCourses()
  const student = useStudentState()
  const offline = !useOnline()

  const installed = useMemo(() => readInstalledHomeCourses(courses), [courses])

  const lessonsToAdd = useMemo(
    () => available.filter(course => !installed.some(mine => mine.id === course.id)),
    [available, installed],
  )

  const school = student.mode !== 'school' ? null : (getJoinedSchools(student)[0] ?? null)

  const plan = useMemo(() => {
    const byId = new Map(available.map(course => [course.id, siteCourseToHomeItem(course, false)]))
    for (const course of installed) byId.set(course.id, course)
    const assignments = school ? collectAssignments(getAllJoinedActiveClasses(student), byId) : []
    return planHome({ installed, assignments, offline })
  }, [available, installed, school, student, offline])

  return {
    status: plan.state,
    plan,
    offline,
    school,
    mode: school ? 'school' : 'solo',
    pausedSchool: school ? null : (getJoinedSchools(student)[0] ?? null),
    installed,
    lessonsToAdd,
    note: readNote(signedIn),
  }
}

function readNote(signedIn: boolean): string | null {
  const startedToday = !signedIn && readHomeRecency().firstLessonDay === toLocalDayKey()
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
