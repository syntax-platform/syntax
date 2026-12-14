import type { CourseCoverHue } from '../library/libraryModel'


export interface DemoSchool {
  id: string
  name: string
  town: string
  /** The letters on the school's mark. */
  mark: string
  colour: CourseCoverHue
  grades: readonly string[]
}

export interface DemoTeacher {
  id: string
  name: string
  avatar: 'teacher-a' | 'teacher-b' | 'teacher-c' | 'student-a' | 'friend-a'
  role: 'teacher' | 'student' | 'friend'
}

export interface ClassTopic {
  id: string
  title: string
  courseIds: readonly string[]
}

export interface ClassStreamItem {
  id: string
  text: string
  when: string
  courseId: string
  lessonId?: string
}

export interface DemoClass {
  id: string
  schoolId: string
  grade: string
  name: string
  /** Short join code teachers share (like Google Classroom). */
  joinCode: string
  teacherId: string
  colour: CourseCoverHue
  standing: 'official' | 'community'
  /** Name of the course creator when different from the teacher. */
  creatorName?: string
  /** Whether the maker changed this class since the student last opened it. */
  hasUpdate?: boolean
  /** Ended-year or retired classes shown in the Past Classes folder. */
  past?: boolean
  noLongerUsed?: boolean
  pastTerm?: string
  topics: readonly ClassTopic[]
  stream: readonly ClassStreamItem[]
}

export interface DemoFriendInvite {
  id: string
  friendId: string
  courseId: string
  note: string
}

export const DEMO_SCHOOLS: readonly DemoSchool[] = [
  {
    id: 'study-academy',
    name: 'Study Academy',
    town: 'Riverside',
    mark: 'SA',
    colour: 'blue',
    grades: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
  },
  {
    id: 'example-tutoring',
    name: 'Example Tutoring',
    town: 'Oakwood',
    mark: 'ET',
    colour: 'violet',
    grades: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
  },
]

export const DEMO_TEACHERS: Readonly<Record<string, DemoTeacher>> = {
  'teacher-a': {
    id: 'teacher-a',
    name: 'Teacher A',
    avatar: 'teacher-a',
    role: 'teacher',
  },
  'teacher-b': {
    id: 'teacher-b',
    name: 'Teacher B',
    avatar: 'teacher-b',
    role: 'teacher',
  },
  'teacher-c': {
    id: 'teacher-c',
    name: 'Teacher C',
    avatar: 'teacher-c',
    role: 'teacher',
  },
  'student-a': {
    id: 'student-a',
    name: 'Student A',
    avatar: 'student-a',
    role: 'student',
  },
  'friend-a': {
    id: 'friend-a',
    name: 'Friend A',
    avatar: 'friend-a',
    role: 'friend',
  },
}

export const DEMO_CLASSES: readonly DemoClass[] = [
  {
    id: 'ea-math-10',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    name: 'Foundations of Math',
    joinCode: 'MATH-10A',
    teacherId: 'teacher-a',
    colour: 'blue',
    standing: 'official',
    hasUpdate: true,
    topics: [
      {
        id: 'counting-patterns',
        title: 'Counting and Patterns',
        courseIds: ['sample-counting-arrangements', 'sample-modular-clocks'],
      },
      {
        id: 'reading-data',
        title: 'Reading Charts',
        courseIds: ['sample-charts-that-tell-truth'],
      },
    ],
    stream: [
      {
        id: 'st-1',
        text: 'Teacher A added Counting Arrangements, Lesson 2',
        when: 'Today',
        courseId: 'sample-counting-arrangements',
        lessonId: 'does-the-lineup-change',
      },
      {
        id: 'st-2',
        text: 'Teacher A added Clocks and Leftovers, Lesson 1',
        when: 'Yesterday',
        courseId: 'sample-modular-clocks',
        lessonId: 'what-time-is-it-after',
      },
      {
        id: 'st-3',
        text: 'Teacher A shared Charts That Fool You',
        when: 'Monday',
        courseId: 'sample-charts-that-tell-truth',
      },
    ],
  },
  {
    id: 'ea-science-10',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    name: 'Motion and Waves',
    joinCode: 'WAVE-10B',
    teacherId: 'teacher-b',
    colour: 'orange',
    standing: 'official',
    topics: [
      {
        id: 'forces-motion',
        title: 'Forces and Motion',
        courseIds: ['sample-springs-and-pendulums', 'sample-orbits-and-gravity'],
      },
      {
        id: 'waves-sound',
        title: 'Waves and Sound',
        courseIds: ['sample-patterns-in-sound'],
      },
    ],
    stream: [
      {
        id: 'st-4',
        text: 'Teacher B added Springs and Pendulums, Lesson 1',
        when: 'Today',
        courseId: 'sample-springs-and-pendulums',
        lessonId: 'how-far-does-it-stretch',
      },
      {
        id: 'st-5',
        text: 'Teacher B added Orbits and Gravity, Lesson 2',
        when: 'Tuesday',
        courseId: 'sample-orbits-and-gravity',
        lessonId: 'gravity-with-distance',
      },
    ],
  },
  {
    id: 'ea-computing-club',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    name: 'Logic and Circuits Club',
    joinCode: 'CLUB-10C',
    teacherId: 'teacher-a',
    colour: 'emerald',
    standing: 'community',
    creatorName: 'Student A',
    topics: [
      {
        id: 'logic-core',
        title: 'Digital Logic',
        courseIds: ['sample-boolean-circuits', 'sample-sorting-and-order'],
      },
    ],
    stream: [
      {
        id: 'st-6',
        text: 'Student A added Circuits That Decide, Lesson 3',
        when: 'Yesterday',
        courseId: 'sample-boolean-circuits',
        lessonId: 'is-one-enough',
      },
      {
        id: 'st-7',
        text: 'Student A added Sorting and Order',
        when: 'Last Week',
        courseId: 'sample-sorting-and-order',
      },
    ],
  },
  // Past classes for Study Academy
  {
    id: 'ea-past-math-9',
    schoolId: 'study-academy',
    grade: 'Grade 9',
    name: 'Grade 9 Number Lab',
    joinCode: 'NUM-09A',
    teacherId: 'teacher-a',
    colour: 'sky',
    standing: 'official',
    past: true,
    pastTerm: 'Last Year',
    topics: [
      {
        id: 'past-clocks',
        title: 'Remainders and Clocks',
        courseIds: ['sample-modular-clocks'],
      },
    ],
    stream: [
      {
        id: 'st-p1',
        text: 'Teacher A wrapped up Grade 9 Number Lab',
        when: 'June',
        courseId: 'sample-modular-clocks',
      },
    ],
  },
  {
    id: 'ea-past-retired',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    name: 'Sound Workshop',
    joinCode: 'SND-10R',
    teacherId: 'teacher-b',
    colour: 'teal',
    standing: 'community',
    creatorName: 'Student A',
    past: true,
    noLongerUsed: true,
    pastTerm: 'No Longer Used',
    topics: [
      {
        id: 'past-sound',
        title: 'Sound Basics',
        courseIds: ['sample-patterns-in-sound'],
      },
    ],
    stream: [
      {
        id: 'st-p2',
        text: 'Student A marked this class as no longer used',
        when: 'Last Term',
        courseId: 'sample-patterns-in-sound',
      },
    ],
  },
  // Example Tutoring classes (second school so multi-school works cleanly)
  {
    id: 'et-stem-prep',
    schoolId: 'example-tutoring',
    grade: 'Grade 10',
    name: 'Evening Problem Lab',
    joinCode: 'LAB-204',
    teacherId: 'teacher-c',
    colour: 'violet',
    standing: 'official',
    topics: [
      {
        id: 'et-alg',
        title: 'Sorting and Logic',
        courseIds: ['sample-sorting-and-order', 'sample-boolean-circuits'],
      },
    ],
    stream: [
      {
        id: 'st-et1',
        text: 'Teacher C added Sorting and Order, Lesson 1',
        when: 'Today',
        courseId: 'sample-sorting-and-order',
        lessonId: 'which-neighbours-swap',
      },
    ],
  },
  {
    id: 'et-physics-clinic',
    schoolId: 'example-tutoring',
    grade: 'Grade 10',
    name: 'Gravity and Sound Clinic',
    joinCode: 'GRAV-205',
    teacherId: 'teacher-b',
    colour: 'indigo',
    standing: 'community',
    creatorName: 'Student A',
    topics: [
      {
        id: 'et-phys',
        title: 'Space and Waves',
        courseIds: ['sample-orbits-and-gravity', 'sample-patterns-in-sound'],
      },
    ],
    stream: [
      {
        id: 'st-et2',
        text: 'Teacher B added Orbits and Gravity',
        when: 'Wednesday',
        courseId: 'sample-orbits-and-gravity',
      },
    ],
  },
]

export const DEMO_FRIEND_INVITES: Readonly<Record<string, DemoFriendInvite>> = {
  'friend-a': {
    id: 'friend-a',
    friendId: 'friend-a',
    courseId: 'sample-boolean-circuits',
    note: 'I just tried this one and thought you would like it.',
  },
}

/** Old addresses of renamed schools, so links made before still open them. */
export const RENAMED_SCHOOL_IDS: Readonly<Record<string, string>> = { 'example-academy': 'study-academy' }

export function getDemoSchool(id: string): DemoSchool | null {
  const current = RENAMED_SCHOOL_IDS[id] ?? id
  return DEMO_SCHOOLS.find(s => s.id === current) ?? null
}

export function getDemoTeacher(id: string): DemoTeacher {
  return DEMO_TEACHERS[id] ?? DEMO_TEACHERS['teacher-a']!
}

export function getDemoClass(id: string): DemoClass | null {
  return DEMO_CLASSES.find(c => c.id === id) ?? null
}

/** Normalizes a teacher's class code (case, spaces, hyphens) and finds the matching active class. */
export function findDemoClassByCode(rawCode: string): DemoClass | null {
  const normalized = rawCode.replace(/[^a-z0-9]/gi, '').toUpperCase()
  if (normalized.length < 4) return null
  return (
    DEMO_CLASSES.find(
      c => !c.past && c.joinCode.replace(/[^a-z0-9]/gi, '').toUpperCase() === normalized,
    ) ?? null
  )
}

/**
 * Classes offered by a school for a grade: official classes first, then
 * community (student-made) classes, excluding past classes.
 */
export function classesForSchoolAndGrade(schoolId: string, _grade?: string): DemoClass[] {
  const active = DEMO_CLASSES.filter(c => c.schoolId === schoolId && !c.past)
  return [...active].sort((a, b) => {
    if (a.standing === b.standing) return 0
    return a.standing === 'official' ? -1 : 1
  })
}

export function pastClassesForSchool(schoolId: string): DemoClass[] {
  return DEMO_CLASSES.filter(c => c.schoolId === schoolId && Boolean(c.past))
}

export function allCourseIdsOfClass(cls: DemoClass): string[] {
  const ids: string[] = []
  for (const topic of cls.topics) {
    for (const id of topic.courseIds) {
      if (!ids.includes(id)) ids.push(id)
    }
  }
  return ids
}
