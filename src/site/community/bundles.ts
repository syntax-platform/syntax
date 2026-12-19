import type { CourseCoverCourse } from '../components/CourseCover'
import { DEMO_BUNDLES, type DemoBundle } from '../student/demoData'
import { installOfficialCourseById } from '../courses/installCourse'

export type Bundle = DemoBundle

/** The bundles on Community. They are samples until the community has its own. */
export const COMMUNITY_BUNDLES: readonly Bundle[] = DEMO_BUNDLES

/** A bundle is in the Library once every lesson in it is. */
export function bundlesInLibrary(inLibrary: ReadonlySet<string>): readonly Bundle[] {
  return COMMUNITY_BUNDLES.filter(bundle => bundle.courseIds.every(id => inLibrary.has(id)))
}

export function missingFrom(bundle: Bundle, inLibrary: ReadonlySet<string>): readonly string[] {
  return bundle.courseIds.filter(id => !inLibrary.has(id))
}

/** Adds what is missing. Returns how many could not be added. */
export function addBundle(bundle: Bundle, inLibrary: ReadonlySet<string>): number {
  return missingFrom(bundle, inLibrary).filter(id => !installOfficialCourseById(id)).length
}

/** A bundle wears its first lesson's picture in its own colour. */
export function bundleCover(bundle: Bundle): CourseCoverCourse {
  return {
    id: bundle.courseIds[0] ?? bundle.id,
    name: bundle.name,
    completedLessons: 0,
    totalLessons: 0,
    hasOpenedLesson: false,
    hue: bundle.colour,
    art: 'letter',
  }
}
