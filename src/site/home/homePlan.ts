import { isCourseFinished, isCourseInProgress, type HomeCourseItem } from './homeData'

/* What Home shows, decided once and away from how it is drawn: the one lesson to do now, and your other lessons. */

export interface HomeLeadPlan {
  course: HomeCourseItem
}

export interface HomePlan {
  state: 'ready' | 'finished' | 'empty'
  lead: HomeLeadPlan | null
  /** Everything you have going: the lessons you were in, newest first, then the rest from the newest added. */
  courses: HomeCourseItem[]
  /** The course you were in last, once all of them are finished. */
  lastFinished?: HomeCourseItem
  /** Nothing has been added yet, so Home says Welcome and not Welcome Back. */
  firstVisit: boolean
}

/**
 * The one thing to do now: the lesson you last opened and did not finish, otherwise the newest one you added and
 * have not started.
 */
export function pickNextUp(installed: readonly HomeCourseItem[]): HomeCourseItem | null {
  const open = installed.filter(course => !isCourseFinished(course))
  const opened = open.filter(isCourseInProgress).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt || b.installedAt - a.installedAt)[0]
  return opened ?? open.sort((a, b) => b.installedAt - a.installedAt)[0] ?? null
}

export function planHome(installed: readonly HomeCourseItem[]): HomePlan {
  if (installed.length === 0) return { state: 'empty', lead: null, courses: [], firstVisit: true }

  const courses = [
    ...new Map(
      [
        ...installed.filter(isCourseInProgress).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt),
        ...[...installed].sort((a, b) => b.installedAt - a.installedAt),
      ].map(course => [course.id, course]),
    ).values(),
  ]
  const pick = pickNextUp(installed)
  const lead = pick && { course: pick }
  if (lead) return { state: 'ready', lead, courses, firstVisit: false }
  const lastFinished = installed.reduce((last, course) => (course.lastOpenedAt > last.lastOpenedAt ? course : last))
  return { state: 'finished', lead, lastFinished, courses, firstVisit: false }
}
