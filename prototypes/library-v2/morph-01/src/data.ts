export type CourseHue =
  | 'blue'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'green'
  | 'teal'
  | 'indigo'
  | 'emerald'
  | 'sky'
  | 'orange'
  | 'coral'
  | 'plum'

export type PixelSceneKind =
  | 'slope'
  | 'parabola'
  | 'triangles'
  | 'matrices'
  | 'wave'
  | 'orbit'
  | 'pendulum'
  | 'prism'
  | 'circuits'
  | 'dice'
  | 'bars'
  | 'stars'

export type EmblemKind = 'school-crest' | 'math-prism' | 'physics-orbit'

export interface ProtoSchool {
  id: string
  name: string
  emblem: EmblemKind
}

export interface ProtoClass {
  id: string
  schoolId: string
  name: string
  teacher: string
  symbol: EmblemKind
  hue: CourseHue
  topics: string[]
}

export interface ProtoCourse {
  id: string
  name: string
  classId: string | null
  schoolId: string
  topic: string
  subject: string
  hue: CourseHue
  scene: PixelSceneKind
  completedLessons: number
  totalLessons: number
  lastOpenedHoursAgo: number | null
  pinned: boolean
  /** Courses tied to one assignment vanish cleanly from active shelves when finished. */
  singleAssignment?: {
    dueLabel: string
    assignmentTitle: string
  }
  earnedDate?: string
}

export type SortOrder = 'active' | 'recent' | 'title' | 'class'
export type ProgressFilter = 'all' | 'in-progress' | 'not-started' | 'finished'

export const EXAMPLE_SCHOOL: ProtoSchool = {
  id: 'example-academy',
  name: 'Example Academy',
  emblem: 'school-crest',
}

export const INITIAL_CLASSES: ProtoClass[] = [
  {
    id: 'grade-10-math',
    schoolId: 'example-academy',
    name: 'Grade 10 Math',
    teacher: 'Teacher A',
    symbol: 'math-prism',
    hue: 'blue',
    topics: ['Analytic Geometry', 'Quadratic Relations'],
  },
  {
    id: 'physics-and-waves',
    schoolId: 'example-academy',
    name: 'Physics and Waves',
    teacher: 'Teacher B',
    symbol: 'physics-orbit',
    hue: 'teal',
    topics: ['Kinematics', 'Waves and Optics'],
  },
]

export const INITIAL_COURSES: ProtoCourse[] = [
  // Grade 10 Math (4 courses: 1 pinned in progress, 1 single-assignment due Friday, 1 finished shiny, 1 not started)
  {
    id: 'lines-and-slope',
    name: 'Lines and Slope',
    classId: 'grade-10-math',
    schoolId: 'example-academy',
    topic: 'Analytic Geometry',
    subject: 'Math',
    hue: 'blue',
    scene: 'slope',
    completedLessons: 4,
    totalLessons: 6,
    lastOpenedHoursAgo: 2,
    pinned: true,
  },
  {
    id: 'slope-practice-set',
    name: 'Perpendicular Lines Check',
    classId: 'grade-10-math',
    schoolId: 'example-academy',
    topic: 'Analytic Geometry',
    subject: 'Math',
    hue: 'sky',
    scene: 'triangles',
    completedLessons: 1,
    totalLessons: 3,
    lastOpenedHoursAgo: 5,
    pinned: false,
    singleAssignment: {
      dueLabel: 'Due Friday',
      assignmentTitle: 'Unit 2 Practice',
    },
  },
  {
    id: 'distance-and-midpoint',
    name: 'Distance and Midpoint',
    classId: 'grade-10-math',
    schoolId: 'example-academy',
    topic: 'Analytic Geometry',
    subject: 'Math',
    hue: 'indigo',
    scene: 'matrices',
    completedLessons: 5,
    totalLessons: 5,
    lastOpenedHoursAgo: 26,
    pinned: false,
    earnedDate: 'Earned Tuesday',
  },
  {
    id: 'parabolas-and-vertex',
    name: 'Parabolas and Vertex Form',
    classId: 'grade-10-math',
    schoolId: 'example-academy',
    topic: 'Quadratic Relations',
    subject: 'Math',
    hue: 'violet',
    scene: 'parabola',
    completedLessons: 0,
    totalLessons: 7,
    lastOpenedHoursAgo: null,
    pinned: false,
  },

  // Physics and Waves (4 courses: 1 pinned in progress, 1 single-assignment due Tuesday, 1 finished shiny, 1 not started)
  {
    id: 'waves-in-motion',
    name: 'Waves in Motion',
    classId: 'physics-and-waves',
    schoolId: 'example-academy',
    topic: 'Waves and Optics',
    subject: 'Physics',
    hue: 'teal',
    scene: 'wave',
    completedLessons: 3,
    totalLessons: 5,
    lastOpenedHoursAgo: 4,
    pinned: true,
  },
  {
    id: 'pendulum-lab',
    name: 'Pendulum Period Lab',
    classId: 'physics-and-waves',
    schoolId: 'example-academy',
    topic: 'Kinematics',
    subject: 'Physics',
    hue: 'orange',
    scene: 'pendulum',
    completedLessons: 1,
    totalLessons: 2,
    lastOpenedHoursAgo: 12,
    pinned: false,
    singleAssignment: {
      dueLabel: 'Due Tuesday',
      assignmentTitle: 'Lab Assignment',
    },
  },
  {
    id: 'orbits-and-gravity',
    name: 'Orbits and Gravity',
    classId: 'physics-and-waves',
    schoolId: 'example-academy',
    topic: 'Kinematics',
    subject: 'Physics',
    hue: 'emerald',
    scene: 'orbit',
    completedLessons: 6,
    totalLessons: 6,
    lastOpenedHoursAgo: 48,
    pinned: false,
    earnedDate: 'Earned Last Week',
  },
  {
    id: 'light-and-prisms',
    name: 'Light and Prisms',
    classId: 'physics-and-waves',
    schoolId: 'example-academy',
    topic: 'Waves and Optics',
    subject: 'Physics',
    hue: 'rose',
    scene: 'prism',
    completedLessons: 0,
    totalLessons: 5,
    lastOpenedHoursAgo: null,
    pinned: false,
  },

  // School-wide Full Library courses (at Example Academy, outside the two joined classes)
  {
    id: 'boolean-circuits',
    name: 'Logic Gates and Circuits',
    classId: null,
    schoolId: 'example-academy',
    topic: 'School Collection',
    subject: 'Computing',
    hue: 'plum',
    scene: 'circuits',
    completedLessons: 2,
    totalLessons: 6,
    lastOpenedHoursAgo: 18,
    pinned: false,
  },
  {
    id: 'probability-and-chance',
    name: 'Probability and Chance',
    classId: null,
    schoolId: 'example-academy',
    topic: 'School Collection',
    subject: 'Data',
    hue: 'amber',
    scene: 'dice',
    completedLessons: 4,
    totalLessons: 4,
    lastOpenedHoursAgo: 72,
    pinned: false,
    earnedDate: 'Earned Last Month',
  },
  {
    id: 'charts-that-tell-truth',
    name: 'Charts and Patterns',
    classId: null,
    schoolId: 'example-academy',
    topic: 'School Collection',
    subject: 'Data',
    hue: 'coral',
    scene: 'bars',
    completedLessons: 0,
    totalLessons: 5,
    lastOpenedHoursAgo: null,
    pinned: false,
  },
  {
    id: 'counting-stars',
    name: 'Counting Arrangements',
    classId: null,
    schoolId: 'example-academy',
    topic: 'School Collection',
    subject: 'Math',
    hue: 'green',
    scene: 'stars',
    completedLessons: 0,
    totalLessons: 4,
    lastOpenedHoursAgo: null,
    pinned: false,
  },
]

export function getCourseProgressState(course: ProtoCourse): 'in-progress' | 'not-started' | 'finished' {
  if (course.totalLessons > 0 && course.completedLessons >= course.totalLessons) return 'finished'
  if (course.completedLessons > 0) return 'in-progress'
  return 'not-started'
}

export function sortCourses(courses: ProtoCourse[], order: SortOrder, classes: ProtoClass[]): ProtoCourse[] {
  const rank = { 'in-progress': 0, 'not-started': 1, finished: 2 } as const
  const className = (id: string | null) =>
    id ? (classes.find(c => c.id === id)?.name ?? 'School Library') : 'School Library'

  return [...courses].sort((a, b) => {
    // Pinned items always come first
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1

    if (order === 'title') {
      return a.name.localeCompare(b.name)
    }
    if (order === 'recent') {
      const aTime = a.lastOpenedHoursAgo ?? 99999
      const bTime = b.lastOpenedHoursAgo ?? 99999
      if (aTime !== bTime) return aTime - bTime
      return a.name.localeCompare(b.name)
    }
    if (order === 'class') {
      const cmp = className(a.classId).localeCompare(className(b.classId))
      if (cmp !== 0) return cmp
      return a.name.localeCompare(b.name)
    }
    // Default: In Progress First
    const sa = getCourseProgressState(a)
    const sb = getCourseProgressState(b)
    if (rank[sa] !== rank[sb]) return rank[sa] - rank[sb]
    const aTime = a.lastOpenedHoursAgo ?? 99999
    const bTime = b.lastOpenedHoursAgo ?? 99999
    if (aTime !== bTime) return aTime - bTime
    return a.name.localeCompare(b.name)
  })
}
