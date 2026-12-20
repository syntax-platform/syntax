import { useEffect, useMemo, useState } from 'react'
import { readHomeRecency, toLocalDayKey, useSiteCourses, type SiteCourse } from '../courses'
import { logWarn } from '../core/log'
import { getAllJoinedActiveClasses, getJoinedSchools, useStudentState } from '../student/studentStore'
import { cleanDisplayWords, readInstalledHomeCourses, siteCourseToHomeItem, type HomeCourseItem } from './homeData'
import { planHome, type HomePlan } from './homePlan'
import { collectAssignments } from './homeSchool'

/** A made up Home for previews and tests, in place of what is on this device. */
export interface HomeStateFixture {
  firstName?: string | null
  signedIn?: boolean
  firstLessonStartedToday?: boolean
  noLessonsStartedOnDevice?: boolean
  offline?: boolean
  loading?: boolean
  loadingTimeoutMs?: number
  loadError?: boolean
  courses?: HomeCourseItem[]
  /** Lessons the dev preview puts in the catalogue (SiteApp). Home itself shows only what you have. */
  tryNext?: HomeCourseItem[]
  openLessonShouldFail?: boolean
  todayKey?: string
}

const LOAD_TIMEOUT_MS = 8000
/** The course picked from the course picker, for this visit. */

export interface HomeView {
  status: 'loading' | 'failed' | HomePlan['state']
  plan: HomePlan
  offline: boolean
  /** With My School, and in one. */
  school: ReturnType<typeof getJoinedSchools>[number] | null
  mode: 'school' | 'solo'
  /** On your own, the school you joined before, if any. */
  pausedSchool: ReturnType<typeof getJoinedSchools>[number] | null
  installed: HomeCourseItem[]
  /** Shows another course on Home, from the course picker. Kept for the visit. */
  /** Lessons anyone can add that are not on this device. */
  lessonsToAdd: SiteCourse[]
  /** A short line under the greeting, when there is something to say. */
  note: string | null
  retry: () => void
}

export function useHome({
  fixture,
  signedIn,
  samples,
}: {
  fixture?: HomeStateFixture
  signedIn: boolean
  samples?: boolean
}): HomeView {
  const { courses, available, waiting } = useSiteCourses({ samples })
  const student = useStudentState()
  const online = useOnline()
  const offline = fixture?.offline ?? !online
  const [tries, setTries] = useState(0)
  const retried = tries > 0
  const loading = useLoading(fixture, tries)

  const installed = useMemo(() => {
    if (!fixture?.courses) return readInstalledHomeCourses(courses)
    return retried ? fixture.courses.map(course => ({ ...course, loadFailed: false })) : fixture.courses
  }, [fixture, courses, retried])

  const lessonsToAdd = useMemo(
    () => available.filter(course => !installed.some(mine => mine.id === course.id)),
    [available, installed],
  )

  const school = fixture || student.mode !== 'school' ? null : (getJoinedSchools(student)[0] ?? null)

  const plan = useMemo(() => {
    const byId = new Map(available.map(course => [course.id, siteCourseToHomeItem(course, false)]))
    for (const course of installed) byId.set(course.id, course)
    const assignments = school ? collectAssignments(getAllJoinedActiveClasses(student), byId) : []
    return planHome({ installed, assignments, offline })
  }, [available, installed, school, student, offline])

  const failed = loading === 'timed-out' || (Boolean(fixture?.loadError) && !retried)

  return {
    status: loading === 'loading' || (waiting && !fixture) ? 'loading' : failed ? 'failed' : plan.state,
    plan,
    offline,
    school,
    mode: school ? 'school' : 'solo',
    pausedSchool: fixture || school ? null : (getJoinedSchools(student)[0] ?? null),
    installed,
    lessonsToAdd,
    note: readNote(fixture, signedIn),
    retry: () => setTries(count => count + 1),
  }
}

function readNote(fixture: HomeStateFixture | undefined, signedIn: boolean): string | null {
  const startedToday = fixture
    ? Boolean(fixture.firstLessonStartedToday)
    : !signedIn && readHomeRecency().firstLessonDay === toLocalDayKey()
  if (!signedIn && startedToday) return 'Your progress is saved on this device.'
  if (signedIn && fixture?.noLessonsStartedOnDevice) return 'Progress is kept on each device, so this one starts fresh.'
  return null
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

/** Loading never lasts: after eight seconds Home says so and offers a way on. */
function useLoading(fixture: HomeStateFixture | undefined, tries: number): 'no' | 'loading' | 'timed-out' {
  const [timedOut, setTimedOut] = useState(false)
  const loading = Boolean(fixture?.loading)
  const timeoutMs = fixture?.loadingTimeoutMs ?? LOAD_TIMEOUT_MS
  useEffect(() => {
    setTimedOut(false)
    if (!loading) return
    const timer = window.setTimeout(() => {
      setTimedOut(true)
      logWarn('home', 'home.load_timeout', 'Courses did not load in time.', { timeoutMs })
    }, timeoutMs)
    return () => window.clearTimeout(timer)
  }, [loading, timeoutMs, tries])
  if (!loading) return 'no'
  return timedOut ? 'timed-out' : 'loading'
}
