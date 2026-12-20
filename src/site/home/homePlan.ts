import { isCourseFinished, isCourseInProgress, type HomeCourseItem } from './homeData'

/* What Home shows, decided once and away from how it is drawn: the one lesson to do now, and your other lessons. */

export interface HomeLeadPlan {
  course: HomeCourseItem
  /** Offline, and no lesson on this device opens without a connection. */
  unavailable: boolean
}

export interface HomePlan {
  state: 'ready' | 'finished' | 'empty'
  lead: HomeLeadPlan | null
  /** Everything you have going: the lessons you were in, newest first, then the rest from the newest added. */
  courses: HomeCourseItem[]
  /** Nothing has been added yet, so Home says Welcome and not Welcome Back. */
  firstVisit: boolean
}

/**
 * The one thing to do now: the lesson you last opened and did not finish, otherwise the newest one you added and
 * have not started.
 */
export function pickNextUp(installed: readonly HomeCourseItem[], usable: (course: HomeCourseItem) => boolean = () => true): HomeCourseItem | null {
  const open = installed.filter(course => !isCourseFinished(course) && usable(course))
  const opened = open.filter(isCourseInProgress).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt || b.installedAt - a.installedAt)[0]
  return opened ?? open.sort((a, b) => b.installedAt - a.installedAt)[0] ?? null
}

export function planHome(input: { installed: readonly HomeCourseItem[]; offline: boolean }): HomePlan {
  const { installed, offline } = input
  if (installed.length === 0) return { state: 'empty', lead: null, courses: [], firstVisit: true }

  const courses = [
    ...new Map(
      [
        ...installed.filter(isCourseInProgress).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt),
        ...[...installed].sort((a, b) => b.installedAt - a.installedAt),
      ].map(course => [course.id, course]),
    ).values(),
  ]
  const ready = pickNextUp(installed, course => !(offline && course.needsConnection))
  const pick = ready ?? pickNextUp(installed)
  const lead = pick && { course: pick, unavailable: !ready }
  return { state: lead ? 'ready' : 'finished', lead, courses, firstVisit: false }
}
