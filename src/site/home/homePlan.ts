import { isCourseFinished, isCourseInProgress, type HomeCourseItem } from './homeData'
import { dueSoonList, isDayOne, pickNextUp, type HomeAssignment } from './homeSchool'

/*
 * What Home shows, decided once and away from how it is drawn: the one lesson to do now, the class work due after
 * it, and the courses you can switch Home to.
 */

export interface HomeLeadPlan {
  course: HomeCourseItem
  /** The class work this lesson belongs to, if a class set it. */
  assignment: HomeAssignment | null
  /** Offline, and no lesson on this device opens without a connection. */
  unavailable: boolean
}

export interface HomePlan {
  state: 'ready' | 'finished' | 'empty'
  lead: HomeLeadPlan | null
  due: HomeAssignment[]
  /** Everything you have going, in the order the course picker lists it. */
  courses: HomeCourseItem[]
  /** Nothing has been done yet, so Home says Welcome and not Welcome Back. */
  firstVisit: boolean
}

/** As many rows as stand beside the lead without making it taller. */
export const DUE_ROWS = 4

export function planHome(input: {
  installed: readonly HomeCourseItem[]
  /** The work your classes set; empty when you are on your own. */
  assignments: readonly HomeAssignment[]
  offline: boolean
  /** The course picked from the course picker, if any. */
  chosenId?: string | null
}): HomePlan {
  const { installed, assignments, offline, chosenId } = input
  const usable = (course: HomeCourseItem) => !(offline && course.needsConnection)
  // Right after joining a class. On your own, lessons that were never opened may be a second device.
  const firstVisit = assignments.length > 0 && isDayOne(assignments, installed)

  if (installed.length === 0 && assignments.length === 0) {
    return { state: 'empty', lead: null, due: [], courses: [], firstVisit: true }
  }

  // The lesson you were in first, then class work, then your own from the newest.
  const courses = [
    ...new Map(
      [
        ...[...assignments.map(a => a.course), ...installed].filter(isCourseInProgress).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt),
        ...assignments.map(a => a.course),
        ...[...installed].sort((a, b) => b.installedAt - a.installedAt),
      ].map(course => [course.id, course]),
    ).values(),
  ]

  const chosen = courses.find(course => course.id === chosenId && !isCourseFinished(course))
  const ready = chosen ? null : pickNextUp({ assignments, installed, usable })
  const pick = chosen
    ? { course: chosen, assignment: assignments.find(a => a.course.id === chosen.id) ?? null }
    : (ready ?? pickNextUp({ assignments, installed }))
  const lead = pick && { course: pick.course, assignment: pick.assignment, unavailable: chosen ? !usable(chosen) : !ready }

  const due = dueSoonList(assignments, pick?.course.id ?? null).slice(0, DUE_ROWS)

  return { state: lead ? 'ready' : 'finished', lead, due, courses, firstVisit }
}
