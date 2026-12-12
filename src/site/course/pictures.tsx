// Each lesson's object, and each course's, rendered once in the course art house style and saved
// under public/course-art/ (plan/design/in-course.md 3.2). The pictures are see-through: the page
// draws the ground, so one file serves every hue and both themes. Lessons have no `picture` field
// yet (the course document is strict), so they are keyed by id here until the data layer adds one.
// A lesson missing from the table shows its number: a designed state, and how every course an AI
// makes looks on its first day.

const BASE = `${import.meta.env.BASE_URL}course-art/`

/** Lessons of the eight real courses, each with its own object. */
const LESSONS_WITH_PICTURES = new Set<string>([
  'both-have-to-be-on',
  'can-a-last-digit-catch-it',
  'did-one-cause-the-other',
  'does-the-lineup-change',
  'faster-sounds-higher',
  'flip-the-wire',
  'gravity-with-distance',
  'how-far-does-it-stretch',
  'how-many-lunches',
  'how-many-teams',
  'how-two-lines-merge',
  'is-one-enough',
  'keplers-patterns',
  'paths-across-the-grid',
  'what-changes-a-swing',
  'what-day-is-it-then',
  'what-is-left-over',
  'what-makes-it-louder',
  'what-moves',
  'what-sets-the-bounce',
  'what-the-average-hides',
  'what-time-is-it-after',
  'when-a-picture-swells',
  'when-is-a-wire-on',
  'when-two-sounds-meet',
  'where-does-the-axis-start',
  'where-does-the-energy-go',
  'where-smallest-goes',
  'which-neighbours-swap',
  'why-fall-together',
  'why-split-in-half',
  'why-the-moon-stays-up',
])

/** Courses with an object for the panel (840 x 440) and a front for their card (300 x 380). */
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

export function hasLessonPicture(lessonId: string): boolean {
  return LESSONS_WITH_PICTURES.has(lessonId)
}

export function hasCoursePicture(courseId: string): boolean {
  return COURSES_WITH_PICTURES.has(courseId)
}

const file = (name: string) => `${BASE}${encodeURIComponent(name)}.webp`

export function LessonPicture({ lessonId }: { lessonId: string }) {
  if (!hasLessonPicture(lessonId)) return null
  return <img className="sx-art" src={file(lessonId)} alt="" width={320} height={320} decoding="async" draggable={false} />
}

export function CoursePicture({ courseId }: { courseId: string }) {
  if (!hasCoursePicture(courseId)) return null
  return <img className="sx-art" src={file(`course-${courseId}`)} alt="" width={840} height={440} decoding="async" draggable={false} />
}

export function CourseCardFront({ courseId }: { courseId: string }) {
  if (!hasCoursePicture(courseId)) return null
  return <img className="sx-art" src={file(`card-${courseId}`)} alt="" width={300} height={380} decoding="async" draggable={false} />
}
