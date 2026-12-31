import { installOfficialCourseById } from './installCourse'

/** A few of Syntax's own lessons, put together to add at once. A link to one is `/get/bundle/<id>`. */
export interface Bundle {
  id: string
  name: string
  courseIds: readonly string[]
}

export const BUNDLES: readonly Bundle[] = [
  { id: 'bundle-math-friday', name: 'Counting, Clocks and Charts', courseIds: ['sample-counting-arrangements', 'sample-modular-clocks', 'sample-charts-that-tell-truth'] },
  { id: 'bundle-waves-motion', name: 'Waves and Motion', courseIds: ['sample-springs-and-pendulums', 'sample-orbits-and-gravity', 'sample-patterns-in-sound'] },
]

/** A bundle is in the Library once every course in it is. */
export function bundlesInLibrary(inLibrary: ReadonlySet<string>): readonly Bundle[] {
  return BUNDLES.filter(bundle => bundle.courseIds.every(id => inLibrary.has(id)))
}

export function missingFrom(bundle: Bundle, inLibrary: ReadonlySet<string>): readonly string[] {
  return bundle.courseIds.filter(id => !inLibrary.has(id))
}

/** Adds what is missing. Returns how many could not be added. */
export function addBundle(bundle: Bundle, inLibrary: ReadonlySet<string>): number {
  return missingFrom(bundle, inLibrary).filter(id => !installOfficialCourseById(id)).length
}
