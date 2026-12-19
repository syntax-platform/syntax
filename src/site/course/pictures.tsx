// Each course's object for the panel, rendered once and saved under public/course-art/. The pictures
// are see-through: the panel draws the ground, so one file serves every hue and both themes.
// They are placeholders until the pixel art arrives. A course without one shows its Library cover.

const BASE = `${import.meta.env.BASE_URL}course-art/`

/** Courses with an object for the panel, 840 x 440. */
const COURSES_WITH_PICTURES = new Set<string>([
  'sample-boolean-circuits',
  'sample-charts-that-tell-truth',
  'sample-counting-arrangements',
  'sample-modular-clocks',
  'sample-orbits-and-gravity',
  'sample-patterns-in-sound',
  'sample-sorting-and-order',
  'sample-springs-and-pendulums',
])

export function hasCoursePicture(courseId: string): boolean {
  return COURSES_WITH_PICTURES.has(courseId)
}

const file = (name: string) => `${BASE}${encodeURIComponent(name)}.webp`

export function CoursePicture({ courseId }: { courseId: string }) {
  if (!hasCoursePicture(courseId)) return null
  return <img className="sx-art" src={file(`course-${courseId}`)} alt="" width={840} height={440} decoding="async" draggable={false} />
}

/**
 * Each course's object on its own, cropped close and see-through, for a cover that is all course
 * colour: the lead course and the course list on Home. Width and height are each file's own.
 */
const OBJECTS: Record<string, readonly [number, number]> = {
  'sample-boolean-circuits': [841, 423],
  'sample-charts-that-tell-truth': [796, 598],
  'sample-counting-arrangements': [900, 505],
  'sample-modular-clocks': [790, 615],
  'sample-orbits-and-gravity': [900, 493],
  'sample-patterns-in-sound': [832, 511],
  'sample-sorting-and-order': [900, 510],
  'sample-springs-and-pendulums': [900, 608],
}

export function hasCourseObject(courseId: string): boolean {
  return courseId in OBJECTS
}

export function CourseObject({ courseId, className }: { courseId: string; className?: string }) {
  const size = OBJECTS[courseId]
  if (!size) return null
  return (
    <img className={className} src={file(`object-${courseId}`)} alt="" width={size[0]} height={size[1]}
      loading="lazy" decoding="async" draggable={false} />
  )
}
