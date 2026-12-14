import { SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { installSiteExtension, officialCourses, readInstalledExtensions, siteCourseFromDoc, type SiteCourse } from '../courses'
import { logInfo } from '../core/log'
import { markHasHadCourse } from '../welcome/hadCourse'

/**
 * Playable trigonometry starter course ("The Unit Circle") for On My Own onboarding (AGREED.md R13)
 * and Friend A's shared link, installed onto the device without changing the 8 bundled .syntax files.
 */
export const UNIT_CIRCLE_STARTER_DOC: CourseDoc = {
  schemaVersion: SCHEMA_VERSION,
  kind: 'course',
  id: 'sample-unit-circle',
  name: 'The Unit Circle',
  description: 'Read sine and cosine directly off a circle of radius 1, spot exact special angles, and find twin solutions.',
  facts: [
    'Sine is the height of the point on the circle.',
    'At 30° and 150°, sine is exactly 1/2.',
    'Every point on the circle obeys sin²θ + cos²θ = 1.',
  ],
  subject: 'Math',
  colour: 'blue',
  picture: 'angle',
  author: 'Syntax',
  levelSize: 4,
  lessons: [
    {
      id: 'height-and-width',
      name: 'Sine Is Height, Cosine Is Width',
      pages: [
        {
          id: 'uc-height',
          kind: 'choose-one',
          input: {
            prompt: 'A point sits on a circle of radius 1 centred at (0, 0). Which value measures how high the point is above the horizontal axis?',
            choices: [
              { id: 'sin', label: 'Sine (sin θ)' },
              { id: 'cos', label: 'Cosine (cos θ)' },
              { id: 'rad', label: 'The radius' },
            ],
            answer: 'sin',
            why: 'On the unit circle, every point has coordinates (cos θ, sin θ). The vertical height is sin θ.',
          },
        },
        {
          id: 'uc-30-deg',
          kind: 'choose-one',
          input: {
            prompt: 'At 30°, the point reaches exactly halfway up the circle. What is sin 30°?',
            choices: [
              { id: 'half', label: '1/2' },
              { id: 'root3', label: '√3/2' },
              { id: 'one', label: '1' },
            ],
            answer: 'half',
            why: 'Halfway up a circle of radius 1 gives a height of exactly 1/2.',
          },
        },
      ],
    },
    {
      id: 'twin-angles',
      name: 'Two Angles, Same Height',
      pages: [
        {
          id: 'uc-150-deg',
          kind: 'choose-one',
          input: {
            prompt: 'Sine is 1/2 at 30°. Moving across to the left half of the circle, which other angle has the exact same height?',
            choices: [
              { id: '120', label: '120°' },
              { id: '150', label: '150°' },
              { id: '210', label: '210°' },
            ],
            answer: '150',
            why: '180° − 30° = 150° sits at the mirror height across the vertical axis, so sin 150° = 1/2 too.',
          },
        },
      ],
    },
    {
      id: 'special-angles',
      name: 'Exact Values Around the Rim',
      pages: [
        {
          id: 'uc-45-deg',
          kind: 'choose-one',
          input: {
            prompt: 'At 45°, the right triangle inside the unit circle has equal horizontal and vertical legs. How do sin 45° and cos 45° compare?',
            choices: [
              { id: 'equal', label: 'They are equal (both √2/2)' },
              { id: 'sin-bigger', label: 'sin 45° is larger' },
              { id: 'cos-bigger', label: 'cos 45° is larger' },
            ],
            answer: 'equal',
            why: 'At 45°, height and width match symmetrically, so sin 45° = cos 45° = √2/2.',
          },
        },
      ],
    },
    {
      id: 'circle-identity',
      name: 'Why sin²θ + cos²θ Always Equals 1',
      pages: [
        {
          id: 'uc-pythag',
          kind: 'choose-one',
          input: {
            prompt: 'The cosine leg, the sine leg, and the radius 1 form a right triangle. What does the Pythagorean theorem tell us?',
            choices: [
              { id: 'sq-one', label: 'cos²θ + sin²θ = 1' },
              { id: 'sum-one', label: 'cos θ + sin θ = 1' },
              { id: 'prod-one', label: 'cos θ · sin θ = 1' },
            ],
            answer: 'sq-one',
            why: 'Squaring the two legs and adding them gives the squared hypotenuse: cos²θ + sin²θ = 1² = 1.',
          },
        },
      ],
    },
  ],
}

export function getUnitCircleStarterCourse(): SiteCourse {
  return siteCourseFromDoc(UNIT_CIRCLE_STARTER_DOC, { author: 'Syntax', isSample: false })
}

/** Installs one of Syntax's official courses onto this device by id. */
export function installOfficialCourseById(courseId: string): boolean {
  const course =
    courseId === UNIT_CIRCLE_STARTER_DOC.id
      ? getUnitCircleStarterCourse()
      : officialCourses().find(c => c.id === courseId)
  if (!course) return false
  const result = installSiteExtension({
    id: course.id,
    kind: 'course',
    name: course.name,
    subject: course.subject,
    author: course.author,
    quietLine: course.quietLine,
    cover: course.cover,
    lessons: course.lessons,
    doc: course.doc,
    source: 'device',
    isSample: false,
  })
  if (result.ok) {
    markHasHadCourse()
  }
  return result.ok
}

/** Legacy starter courses used by Settings empty state. */
export const STARTER_COURSE_IDS = [
  'sample-counting-arrangements',
  'sample-orbits-and-gravity',
  'sample-boolean-circuits',
] as const

/** On My Own onboarding starters (AGREED.md R13): three lessons, Unit Circle first, no circuits. */
export const ONBOARDING_STARTER_IDS = [
  'sample-unit-circle',
  'sample-orbits-and-gravity',
  'sample-counting-arrangements',
] as const

export function getOnboardingStarterCourses(): SiteCourse[] {
  const official = officialCourses()
  const out: SiteCourse[] = []
  for (const id of ONBOARDING_STARTER_IDS) {
    if (id === UNIT_CIRCLE_STARTER_DOC.id) {
      out.push(getUnitCircleStarterCourse())
      continue
    }
    const found = official.find(c => c.id === id)
    if (found) out.push(found)
  }
  return out
}

/** Installs every starter course not already here. Returns how many were added. */
export function installStarterCourses(): number {
  const here = new Set(readInstalledExtensions().map(record => record.id))
  let added = 0
  for (const id of STARTER_COURSE_IDS) {
    if (!here.has(id) && installOfficialCourseById(id)) added += 1
  }
  logInfo('courses', 'courses.starters_installed', `Added ${added} starter courses.`, { added })
  return added
}

/** Installs chosen onboarding starter lessons by id. Returns how many were added. */
export function installOnboardingStarters(courseIds: readonly string[]): number {
  const here = new Set(readInstalledExtensions().map(record => record.id))
  let added = 0
  for (const id of courseIds) {
    if (!here.has(id) && installOfficialCourseById(id)) added += 1
  }
  logInfo('courses', 'courses.onboarding_starters_installed', `Added ${added} onboarding starter lessons.`, {
    added,
    courseIds,
  })
  return added
}
