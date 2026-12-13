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
