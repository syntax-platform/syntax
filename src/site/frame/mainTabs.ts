import type { DemoSchool } from '../student/demoData'
import { getJoinedSchools, useStudentState, type StudentState } from '../student/studentStore'
import type { RouteState } from './routeState'

/*
 * The site's tabs, worked out once and drawn by both the desktop bar and the phone bar.
 * On My Own: Home, Library. With My School: Home, each school, Library.
 */

export type MainTabKey = 'home' | 'library' | `school:${string}`

export interface MainTab {
  key: MainTabKey
  /** What the tab shows. A school tab shows the school's whole name. */
  label: string
  path: string
  school?: DemoSchool
}

const HOME: MainTab = { key: 'home', label: 'Home', path: '/' }
const LIBRARY: MainTab = { key: 'library', label: 'Library', path: '/library' }

export function mainTabs(student: StudentState, route: Pick<RouteState, 'schoolId' | 'classId'>): MainTab[] {
  const schools = student.mode === 'school' ? getJoinedSchools(student) : []
  const schoolTabs = schools.map((school): MainTab => ({
    key: `school:${school.id}`,
    label: school.name,
    path: `/school/${encodeURIComponent(school.id)}`,
    school,
  }))
  return [HOME, ...schoolTabs, LIBRARY]
}

export function useMainTabs(route: Pick<RouteState, 'schoolId' | 'classId'>): MainTab[] {
  return mainTabs(useStudentState(), route)
}

/** The tab an address belongs to, or null when it belongs to none. */
export function tabOfPath(path: string | null | undefined): MainTabKey | null {
  if (!path) return null
  const clean = path.split('?')[0] ?? path
  if (clean === '/' || clean === '/welcome') return 'home'
  if (clean === '/library' || clean === '/installed' || clean === '/others') return 'library'
  const school = /^\/school\/([^/]+)/.exec(clean)
  return school ? `school:${decodeURIComponent(school[1]!)}` : null
}
