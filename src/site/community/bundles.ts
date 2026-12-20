import type { CourseCoverHue } from '../components/CourseCover'
import { installOfficialCourseById } from '../courses/installCourse'

/** A few of Syntax's own lessons, put together to add at once. */
export interface Bundle {
  id: string
  name: string
  description: string
  maker: 'Syntax'
  colour: CourseCoverHue
  courseIds: readonly string[]
}

/** The bundles on Community. Syntax made them, from its own lessons, until people can make their own. */
export const COMMUNITY_BUNDLES: readonly Bundle[] = [
  {
    id: 'bundle-math-friday',
    name: 'Counting, Clocks and Charts',
    description: 'Counting, clocks and reading charts, in one review.',
    maker: 'Syntax',
    colour: 'blue',
    courseIds: ['sample-counting-arrangements', 'sample-modular-clocks', 'sample-charts-that-tell-truth'],
  },
  {
    id: 'bundle-waves-motion',
    name: 'Waves and Motion',
    description: 'Springs, orbits and sound, collected together.',
    maker: 'Syntax',
    colour: 'orange',
    courseIds: ['sample-springs-and-pendulums', 'sample-orbits-and-gravity', 'sample-patterns-in-sound'],
  },
]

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
