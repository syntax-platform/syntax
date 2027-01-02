import type { MadeCourse } from '../create/space/createClient'
import type { StudiedCategoryPlanet } from '../profile/ProfileOrbit'
import { resolveCategory } from '../ui/planet'

export const subjectOf = (course: MadeCourse) => resolveCategory(course.subject?.trim() || 'General')

/** A planet for each subject someone made a course about, larger for more lessons. */
export function planetsOf(courses: readonly MadeCourse[]): StudiedCategoryPlanet[] {
  const planets = new Map<string, StudiedCategoryPlanet>()
  for (const course of courses) {
    const { id, name } = subjectOf(course)
    planets.set(id, { categoryId: id, name, lessons: course.lessons + (planets.get(id)?.lessons ?? 0) })
  }
  return [...planets.values()]
}
