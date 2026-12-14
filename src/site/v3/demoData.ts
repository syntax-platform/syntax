import type { CourseCoverHue } from '../library/libraryModel'

export interface DemoSchool {
  id: string
  name: string
  /** Optional school-set short name used when two or more schools share a phone bar. */
  shortName?: string
  town: string
  /** The letters on the school's mark. */
  mark: string
  colour: CourseCoverHue
  official?: boolean
  grades: readonly string[]
  /** The short name the school sets for a phone tab bar shared with other schools. */
  shortName?: string
}

export interface DemoTeacher {
  id: string
  name: string
  avatar: 'teacher-a' | 'teacher-b' | 'teacher-c' | 'student-a' | 'friend-a'
  role: 'teacher' | 'student' | 'friend'
}

export interface ClassWorkItem {
  id: string
  courseId: string
  lessonId?: string
  due?: string
  posted: string
  archived?: boolean
}

export interface ClassTopic {
  id: string
  title: string
  courseIds: readonly string[]
  /** Structured work entries with dates and optional archive state. */
  items?: readonly ClassWorkItem[]
  /** When true, every item in this topic sits inside Archived Work at the bottom. */
  archived?: boolean
}

export interface ClassStreamAttachment {
  courseId: string
  lessonId?: string
  label?: string
}

export interface ClassStreamItem {
  id: string
  /** Author id in DEMO_TEACHERS (defaults to the class teacher or creator). */
  authorId?: string
  /** The teacher's announcement or assignment note shown on the Stream post. */
  text: string
  when: string
  /** Optional due label shown beside the timestamp in amber (e.g. Due Friday). */
  due?: string
  courseId: string
  lessonId?: string
  /** One or more lessons attached to the post as raised 3D buttons. */
  attachments?: readonly ClassStreamAttachment[]
}

export interface DemoClass {
  id: string
  schoolId: string
  grade: string
  /** Short class code shown on the Google Classroom-style tile, e.g. MTH-10A. */
  code: string
  name: string
  /** Short join code teachers share (like Google Classroom). */
  joinCode: string
  teacherId: string
  colour: CourseCoverHue
  standing: 'official' | 'community'
  /** Name of the lesson creator when different from the teacher. */
  creatorName?: string
  /** Whether the maker changed this class since the student last opened it. */
  hasUpdate?: boolean
  /** Ended-year or retired classes shown in the Past Classes dropdown. */
  past?: boolean
  noLongerUsed?: boolean
  pastTerm?: string
  topics: readonly ClassTopic[]
  stream: readonly ClassStreamItem[]
}

export type BundleStanding = 'official' | 'community' | 'ai'

export interface DemoBundle {
  id: string
  name: string
  description: string
  makerId: string
  standing: BundleStanding
  colour: CourseCoverHue
  courseIds: readonly string[]
}

export interface DemoFriendInvite {
  id: string
  friendId: string
  courseId: string
  note: string
  /** Trust standing shown in words on the shared lesson tile (never a sparkle icon). */
  trust?: 'official' | 'ai'
}

export const DEMO_SCHOOLS: readonly DemoSchool[] = [
  {
    id: 'study-academy',
    name: 'Study Academy',
    shortName: 'Study Acad.',
    town: 'Riverside',
    mark: 'SA',
    shortName: 'Study',
    colour: 'blue',
    official: true,
    grades: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
  },
  {
    id: 'example-tutoring',
    name: 'Example Tutoring',
    shortName: 'Example',
    town: 'Oakwood',
    mark: 'ET',
    shortName: 'Tutoring',
    colour: 'violet',
    official: false,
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

export const DEMO_BUNDLES: readonly DemoBundle[] = [
  {
    id: 'bundle-math-friday',
    name: "Study Kit for Friday's Math Test",
    description: 'Counting, clocks, and reading charts in one focused review pack.',
    makerId: 'teacher-a',
    standing: 'official',
    colour: 'blue',
    courseIds: [
      'sample-counting-arrangements',
      'sample-modular-clocks',
      'sample-charts-that-tell-truth',
    ],
  },
  {
    id: 'bundle-waves-motion',
    name: 'Waves and Motion Lab Pack',
    description: 'Springs, orbits, and sound patterns collected together for lab week.',
    makerId: 'student-a',
    standing: 'community',
    colour: 'orange',
    courseIds: [
      'sample-springs-and-pendulums',
      'sample-orbits-and-gravity',
      'sample-patterns-in-sound',
    ],
  },
  {
    id: 'bundle-ai-practice',
    name: 'Quick Practice Draft',
    description: 'Extra review lessons drafted with AI for quick warm-up practice.',
    makerId: 'friend-a',
    standing: 'ai',
    colour: 'violet',
    courseIds: [
      'sample-sorting-and-order',
      'sample-modular-clocks',
    ],
  },
]

export const DEMO_CLASSES: readonly DemoClass[] = [
  {
    id: 'ea-math-10',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    code: 'MTH-10A',
    joinCode: 'MATH-10A',
    name: 'Math',
    teacherId: 'teacher-a',
    colour: 'blue',
    standing: 'official',
    hasUpdate: true,
    topics: [
      {
        id: 'counting-patterns',
        title: 'Counting and Patterns',
        courseIds: ['sample-counting-arrangements', 'sample-modular-clocks'],
        items: [
          {
            id: 'wk-math-1',
            courseId: 'sample-counting-arrangements',
            due: 'Due Friday',
            posted: 'Posted Today',
          },
          {
            id: 'wk-math-2',
            courseId: 'sample-modular-clocks',
            due: 'Due Next Tuesday',
            posted: 'Posted Yesterday',
          },
        ],
      },
      {
        id: 'reading-data',
        title: 'Reading Data',
        courseIds: ['sample-charts-that-tell-truth'],
        items: [
          {
            id: 'wk-math-3',
            courseId: 'sample-charts-that-tell-truth',
            due: 'No Due Date',
            posted: 'Posted Monday',
          },
        ],
      },
      {
        id: 'math-september-review',
        title: 'September Warm-Up',
        courseIds: ['sample-sorting-and-order'],
        archived: true,
        items: [
          {
            id: 'wk-math-arch-1',
            courseId: 'sample-sorting-and-order',
            posted: 'Archived September',
            archived: true,
          },
        ],
      },
    ],
    stream: [
      {
        id: 'st-1',
        authorId: 'teacher-a',
        text: "This assignment lets you practise for Friday's test. Work through both lessons before class and note any step that trips you up.",
        when: 'Today, 9:15 AM',
        due: 'Due Friday',
        courseId: 'sample-counting-arrangements',
        lessonId: 'does-the-lineup-change',
        attachments: [
          {
            courseId: 'sample-counting-arrangements',
            lessonId: 'does-the-lineup-change',
            label: 'Counting Arrangements',
          },
          {
            courseId: 'sample-modular-clocks',
            lessonId: 'what-time-is-it-after',
            label: 'Clocks and Leftovers',
          },
        ],
      },
      {
        id: 'st-2',
        authorId: 'teacher-a',
        text: 'Before we start our chart critique tomorrow, try spotting which graphs stretch the scale in this lesson.',
        when: 'Monday, 2:40 PM',
        courseId: 'sample-charts-that-tell-truth',
        attachments: [
          {
            courseId: 'sample-charts-that-tell-truth',
            label: 'Charts That Fool You',
          },
        ],
      },
      {
        id: 'st-3',
        authorId: 'teacher-a',
        text: 'Welcome to Grade 10 Math. All class assignments and test study kits will appear here first.',
        when: 'Sep 8',
        courseId: 'sample-modular-clocks',
        attachments: [
          {
            courseId: 'sample-modular-clocks',
            label: 'Clocks and Leftovers',
          },
        ],
      },
    ],
  },
  {
    id: 'ea-science-10',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    code: 'SCI-10B',
    joinCode: 'WAVE-10B',
    name: 'Science',
    teacherId: 'teacher-b',
    colour: 'orange',
    standing: 'official',
    topics: [
      {
        id: 'forces-motion',
        title: 'Forces and Motion',
        courseIds: ['sample-springs-and-pendulums', 'sample-orbits-and-gravity'],
        items: [
          {
            id: 'wk-sci-1',
            courseId: 'sample-springs-and-pendulums',
            due: 'Due Thursday',
            posted: 'Posted Today',
          },
          {
            id: 'wk-sci-2',
            courseId: 'sample-orbits-and-gravity',
            due: 'Due Next Week',
            posted: 'Posted Tuesday',
          },
        ],
      },
      {
        id: 'waves-sound',
        title: 'Waves and Sound',
        courseIds: ['sample-patterns-in-sound'],
        items: [
          {
            id: 'wk-sci-3',
            courseId: 'sample-patterns-in-sound',
            due: 'No Due Date',
            posted: 'Posted Last Week',
          },
        ],
      },
      {
        id: 'science-lab-intro',
        title: 'Unit 1 Measurements',
        courseIds: ['sample-charts-that-tell-truth'],
        archived: true,
        items: [
          {
            id: 'wk-sci-arch-1',
            courseId: 'sample-charts-that-tell-truth',
            posted: 'Archived September',
            archived: true,
          },
        ],
      },
    ],
    stream: [
      {
        id: 'st-4',
        authorId: 'teacher-b',
        text: 'Use this simulation lesson before Thursday lab so you know how spring stretch changes with weight.',
        when: 'Today, 11:05 AM',
        due: 'Due Thursday',
        courseId: 'sample-springs-and-pendulums',
        lessonId: 'how-far-does-it-stretch',
        attachments: [
          {
            courseId: 'sample-springs-and-pendulums',
            lessonId: 'how-far-does-it-stretch',
            label: 'Springs and Pendulums',
          },
        ],
      },
      {
        id: 'st-5',
        authorId: 'teacher-b',
        text: 'Here are both lessons for our gravity and sound wave unit. Finish Orbits first if you have not started it yet.',
        when: 'Tuesday, 3:20 PM',
        courseId: 'sample-orbits-and-gravity',
        lessonId: 'gravity-with-distance',
        attachments: [
          {
            courseId: 'sample-orbits-and-gravity',
            lessonId: 'gravity-with-distance',
            label: 'Orbits and Gravity',
          },
          {
            courseId: 'sample-patterns-in-sound',
            label: 'Patterns in Sound',
          },
        ],
      },
    ],
  },
  {
    id: 'ea-english-10',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    code: 'ENG-10A',
    joinCode: 'ENG-10A',
    name: 'English',
    teacherId: 'teacher-c',
    colour: 'rose',
    standing: 'official',
    topics: [
      {
        id: 'evidence-arguments',
        title: 'Evidence and Arguments',
        courseIds: ['sample-charts-that-tell-truth'],
        items: [
          {
            id: 'wk-eng-1',
            courseId: 'sample-charts-that-tell-truth',
            due: 'Due Monday',
            posted: 'Posted Yesterday',
          },
        ],
      },
      {
        id: 'rhythm-voice',
        title: 'Rhythm and Pattern',
        courseIds: ['sample-patterns-in-sound'],
        items: [
          {
            id: 'wk-eng-2',
            courseId: 'sample-patterns-in-sound',
            due: 'No Due Date',
            posted: 'Posted Last Week',
          },
        ],
      },
    ],
    stream: [
      {
        id: 'st-eng-1',
        authorId: 'teacher-c',
        text: 'For our media literacy essay, practise checking how visual evidence can persuade or mislead a reader.',
        when: 'Yesterday, 1:45 PM',
        due: 'Due Monday',
        courseId: 'sample-charts-that-tell-truth',
        attachments: [
          {
            courseId: 'sample-charts-that-tell-truth',
            label: 'Charts That Fool You',
          },
        ],
      },
    ],
  },
  {
    id: 'ea-computing-club',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    code: 'CS-10C',
    joinCode: 'CLUB-10C',
    name: 'Computing Club',
    teacherId: 'teacher-a',
    colour: 'emerald',
    standing: 'community',
    creatorName: 'Student A',
    topics: [
      {
        id: 'logic-core',
        title: 'Digital Logic',
        courseIds: ['sample-boolean-circuits', 'sample-sorting-and-order'],
        items: [
          {
            id: 'wk-cs-1',
            courseId: 'sample-boolean-circuits',
            due: 'Due Friday',
            posted: 'Posted Yesterday',
          },
          {
            id: 'wk-cs-2',
            courseId: 'sample-sorting-and-order',
            due: 'No Due Date',
            posted: 'Posted Last Week',
          },
        ],
      },
      {
        id: 'logic-archive',
        title: 'Kickoff Puzzles',
        courseIds: ['sample-counting-arrangements'],
        archived: true,
        items: [
          {
            id: 'wk-cs-arch-1',
            courseId: 'sample-counting-arrangements',
            posted: 'Archived September',
            archived: true,
          },
        ],
      },
    ],
    stream: [
      {
        id: 'st-6',
        authorId: 'student-a',
        text: 'Try building the two-input gate challenge before club meetup on Wednesday.',
        when: 'Yesterday, 4:10 PM',
        due: 'Due Friday',
        courseId: 'sample-boolean-circuits',
        lessonId: 'is-one-enough',
        attachments: [
          {
            courseId: 'sample-boolean-circuits',
            lessonId: 'is-one-enough',
            label: 'Circuits That Decide',
          },
        ],
      },
      {
        id: 'st-7',
        authorId: 'student-a',
        text: 'Added our sorting challenge lesson for anyone preparing for the regional contest.',
        when: 'Last Week',
        courseId: 'sample-sorting-and-order',
        attachments: [
          {
            courseId: 'sample-sorting-and-order',
            label: 'Sorting and Order',
          },
        ],
      },
    ],
  },
  // Past classes for Study Academy
  {
    id: 'ea-past-math-9',
    schoolId: 'study-academy',
    grade: 'Grade 9',
    code: 'MTH-9A',
    joinCode: 'NUM-09A',
    name: 'Grade 9 Math',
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
        authorId: 'teacher-a',
        text: 'Great work this year. All Grade 9 review lessons stay open here whenever you need a refresher.',
        when: 'June',
        courseId: 'sample-modular-clocks',
        attachments: [
          {
            courseId: 'sample-modular-clocks',
            label: 'Clocks and Leftovers',
          },
        ],
      },
    ],
  },
  {
    id: 'ea-past-retired',
    schoolId: 'study-academy',
    grade: 'Grade 10',
    code: 'SND-10R',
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
        authorId: 'student-a',
        text: 'This workshop has wrapped up and is kept here for reference.',
        when: 'Last Term',
        courseId: 'sample-patterns-in-sound',
        attachments: [
          {
            courseId: 'sample-patterns-in-sound',
            label: 'Patterns in Sound',
          },
        ],
      },
    ],
  },
  // Example Tutoring classes (second school so multi-school works cleanly)
  {
    id: 'et-stem-prep',
    schoolId: 'example-tutoring',
    grade: 'Grade 10',
    code: 'STM-10E',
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
        authorId: 'teacher-c',
        text: 'Bring any questions from this sorting lesson to our evening session.',
        when: 'Today, 5:00 PM',
        courseId: 'sample-sorting-and-order',
        lessonId: 'which-neighbours-swap',
        attachments: [
          {
            courseId: 'sample-sorting-and-order',
            lessonId: 'which-neighbours-swap',
            label: 'Sorting and Order',
          },
        ],
      },
    ],
  },
  {
    id: 'et-physics-clinic',
    schoolId: 'example-tutoring',
    grade: 'Grade 10',
    code: 'PHY-10C',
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
        authorId: 'teacher-b',
        text: 'Try the gravity drop interactive before Wednesday clinic.',
        when: 'Wednesday',
        courseId: 'sample-orbits-and-gravity',
        attachments: [
          {
            courseId: 'sample-orbits-and-gravity',
            label: 'Orbits and Gravity',
          },
        ],
      },
    ],
  },
]

export const DEMO_FRIEND_INVITES: Readonly<Record<string, DemoFriendInvite>> = {
  'friend-a': {
    id: 'friend-a',
    friendId: 'friend-a',
    courseId: 'sample-unit-circle',
    note: "This helped me with Friday's trig test.",
    trust: 'official',
  },
  'friend-ai': {
    id: 'friend-ai',
    friendId: 'friend-a',
    courseId: 'sample-counting-arrangements',
    note: 'I put together a quick counting review.',
    trust: 'ai',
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
      c =>
        !c.past &&
        (c.joinCode.replace(/[^a-z0-9]/gi, '').toUpperCase() === normalized ||
          c.code.replace(/[^a-z0-9]/gi, '').toUpperCase() === normalized),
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
    if (topic.archived) continue
    for (const id of topic.courseIds) {
      if (!ids.includes(id)) ids.push(id)
    }
  }
  return ids
}

const DUE_URGENCY_RANK: Readonly<Record<string, number>> = {
  'Due Today': 0,
  'Due Tomorrow': 1,
  'Due Thursday': 2,
  'Due Friday': 3,
  'Due Monday': 4,
  'Due Next Tuesday': 5,
  'Due Next Week': 6,
}

/** Numeric sort rank for Classwork due dates (soonest first, no due date last). */
export function duePriorityRank(due?: string): number {
  if (!due || due === 'No Due Date') return 99
  return DUE_URGENCY_RANK[due] ?? 50
}

/** True when a due label falls within the upcoming week and merits the warm amber chip. */
export function isDueSoon(due?: string): boolean {
  if (!due || due === 'No Due Date') return false
  return duePriorityRank(due) <= 4
}

/** Returns the soonest due label for an unfinished item in a class, or null if none is due this week. */
export function getClassUpcomingDue(
  cls: DemoClass,
  isCourseFinished?: (courseId: string) => boolean,
): string | null {
  let best: { label: string; rank: number } | null = null
  for (const topic of cls.topics) {
    if (topic.archived || !topic.items) continue
    for (const item of topic.items) {
      if (item.archived || !item.due || !isDueSoon(item.due)) continue
      if (isCourseFinished?.(item.courseId)) continue
      const rank = duePriorityRank(item.due)
      if (!best || rank < best.rank) {
        best = { label: item.due, rank }
      }
    }
  }
  return best?.label ?? null
}

/** Plain words label for bundle standing (R14: never uses sparkle glyphs). */
export function bundleStandingLabel(standing: BundleStanding): string {
  if (standing === 'official') return 'Official'
  if (standing === 'ai') return 'Made With AI'
  return 'Community'
}
