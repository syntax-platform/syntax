import rawSample from '../../../../plan/library-v2/sample-data.json'
import objCircuits from '../../../../public/course-art/object-sample-boolean-circuits.webp'
import objCharts from '../../../../public/course-art/object-sample-charts-that-tell-truth.webp'
import objCounting from '../../../../public/course-art/object-sample-counting-arrangements.webp'
import objClocks from '../../../../public/course-art/object-sample-modular-clocks.webp'
import objOrbits from '../../../../public/course-art/object-sample-orbits-and-gravity.webp'
import objSound from '../../../../public/course-art/object-sample-patterns-in-sound.webp'
import objSorting from '../../../../public/course-art/object-sample-sorting-and-order.webp'
import objSprings from '../../../../public/course-art/object-sample-springs-and-pendulums.webp'

export type HueName =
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
  | 'neutral'

export type SchoolMarkKind = 'shield' | 'spark' | 'brackets'

export interface SchoolDef {
  id: string
  name: string
  mark: SchoolMarkKind
  hue: HueName
  grades: string[]
}

export interface ClassDef {
  id: string
  schoolId: string
  name: string
  subject: string
  grade: string
  teacher: string
  maker: string
  official: boolean
  hue: HueName
  liveLine: string
  liveKind: 'due' | 'progress' | 'calm' | 'done'
  pinned?: boolean
  hasUpdate?: boolean
  topics: { id: string; name: string }[]
}

export interface CourseItem {
  id: string
  ref: string
  name: string
  subject: string
  hue: HueName
  objectImg: string
  lessons: number
  finishedLessons: number
  openedOrder: number | null
  finishedLabel?: string
  /** Primary class pocket this course belongs to in the user's Classes view, or null for Other Courses. */
  pocketId: string | null
  /** School IDs that include this course in their full library. */
  schoolIds: string[]
  /** Class name & teacher for school library display. */
  schoolClassLabel: string
  schoolGrade: string
  topicId: string
  topicName: string
  dueLabel?: string
  isRealArt: boolean
}

export const HUE_HEX: Record<HueName, { light: string; dark: string }> = {
  blue:    { light: '#2656e8', dark: '#7fa6ff' },
  violet:  { light: '#6c3ce5', dark: '#b799ff' },
  amber:   { light: '#9c6b09', dark: '#e8c35b' },
  rose:    { light: '#ca2a56', dark: '#ff8aa8' },
  green:   { light: '#177f46', dark: '#63d799' },
  teal:    { light: '#0c7e7a', dark: '#54d4cc' },
  indigo:  { light: '#4348d6', dark: '#9197ff' },
  emerald: { light: '#117c5b', dark: '#5cd6b1' },
  sky:     { light: '#146ec2', dark: '#6dc0ff' },
  orange:  { light: '#be5b08', dark: '#f4a85d' },
  coral:   { light: '#c84426', dark: '#ff947a' },
  plum:    { light: '#8632ae', dark: '#d694f5' },
  neutral: { light: '#4a5160', dark: '#a4acb9' },
}

const REAL_OBJECTS: Record<string, string> = {
  'syntax:sample-boolean-circuits': objCircuits,
  'syntax:sample-charts-that-tell-truth': objCharts,
  'syntax:sample-counting-arrangements': objCounting,
  'syntax:sample-modular-clocks': objClocks,
  'syntax:sample-orbits-and-gravity': objOrbits,
  'syntax:sample-patterns-in-sound': objSound,
  'syntax:sample-sorting-and-order': objSorting,
  'syntax:sample-springs-and-pendulums': objSprings,
}

const OBJECT_CYCLE = [
  objClocks,
  objCounting,
  objSound,
  objSprings,
  objOrbits,
  objCircuits,
  objCharts,
  objSorting,
]

function hashStr(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

function resolveObjectImg(ref: string, artHint?: string): { img: string; isReal: boolean } {
  if (REAL_OBJECTS[ref]) return { img: REAL_OBJECTS[ref]!, isReal: true }
  switch (artHint) {
    case 'orbit':
      return { img: objOrbits, isReal: false }
    case 'wave':
      return { img: objSound, isReal: false }
    case 'gate':
      return { img: objCircuits, isReal: false }
    case 'sort':
      return { img: objSorting, isReal: false }
    case 'bars':
      return { img: objCharts, isReal: false }
    case 'dots':
      return { img: objCounting, isReal: false }
    case 'angle':
    case 'arc':
      return { img: objClocks, isReal: false }
    default:
      return { img: OBJECT_CYCLE[hashStr(ref) % OBJECT_CYCLE.length]!, isReal: false }
  }
}

export const SCHOOLS: SchoolDef[] = [
  {
    id: 'example-academy',
    name: 'Example Academy',
    mark: 'shield',
    hue: 'blue',
    grades: ['9', '10', '11', '12'],
  },
  {
    id: 'example-tutoring',
    name: 'Example Tutoring',
    mark: 'spark',
    hue: 'amber',
    grades: ['7', '8', '9', '10'],
  },
]

// Exact 6 classes requested by Planner A & Planner B:
// 5 at Example Academy + 1 at Example Tutoring (+ Other Courses pocket)
export const USER_CLASSES: ClassDef[] = [
  {
    id: 'math-9',
    schoolId: 'example-academy',
    name: 'Math 9',
    subject: 'Math',
    grade: '9',
    teacher: 'Teacher A',
    maker: 'Maker One',
    official: true,
    hue: 'blue',
    liveLine: 'Circle Worksheet, Tomorrow',
    liveKind: 'due',
    pinned: false,
    topics: [
      { id: 'circles', name: 'Circles' },
      { id: 'clocks-and-remainders', name: 'Clocks and Remainders' },
      { id: 'lines', name: 'Lines' },
    ],
  },
  {
    id: 'science-9',
    schoolId: 'example-academy',
    name: 'Science 9',
    subject: 'Science',
    grade: '9',
    teacher: 'Teacher B',
    maker: 'Maker Two',
    official: false,
    hue: 'teal',
    liveLine: 'Patterns in Sound, Wednesday',
    liveKind: 'due',
    hasUpdate: true,
    topics: [
      { id: 'waves', name: 'Waves' },
      { id: 'forces', name: 'Forces' },
      { id: 'space', name: 'Space' },
    ],
  },
  {
    id: 'english-9',
    schoolId: 'example-academy',
    name: 'English 9',
    subject: 'English',
    grade: '9',
    teacher: 'Teacher C',
    maker: 'Maker One',
    official: false,
    hue: 'coral',
    liveLine: 'Story Draft, Wednesday',
    liveKind: 'due',
    topics: [
      { id: 'short-stories', name: 'Short Stories' },
      { id: 'sentences', name: 'Sentences' },
    ],
  },
  {
    id: 'history-9',
    schoolId: 'example-academy',
    name: 'History 9',
    subject: 'History',
    grade: '9',
    teacher: 'Teacher D',
    maker: 'Maker Three',
    official: false,
    hue: 'plum',
    liveLine: 'Nothing Due',
    liveKind: 'calm',
    topics: [{ id: 'rivers-and-cities', name: 'Rivers and Cities' }],
  },
  {
    id: 'french-9',
    schoolId: 'example-academy',
    name: 'French 9',
    subject: 'Languages',
    grade: '9',
    teacher: 'Teacher E',
    maker: 'Maker Two',
    official: false,
    hue: 'green',
    liveLine: 'Numbers and Prices, Thursday',
    liveKind: 'due',
    topics: [{ id: 'at-the-market', name: 'At the Market' }],
  },
  {
    id: 'math-booster',
    schoolId: 'example-tutoring',
    name: 'Math Booster',
    subject: 'Math',
    grade: '9',
    teacher: 'Teacher A',
    maker: 'Maker One',
    official: true,
    hue: 'amber',
    liveLine: 'Mental Math Tricks, Tuesday',
    liveKind: 'due',
    topics: [
      { id: 'saturday-practice', name: 'Saturday Practice' },
      { id: 'test-prep', name: 'Test Prep' },
    ],
  },
]

interface RawCourseEntry {
  ref: string
  name: string
  subject: string
  lessons: number
  colour: string
  picture: string
}

interface RawClassEntry {
  id: string
  name: string
  subject: string
  grades: string[]
  teacher: string
  topics: { id: string; name: string }[]
  work: { id: string; topic: string; kind: string; ref?: string; title?: string; due?: string; for?: string }[]
}

const rawCoursesByRef = new Map<string, RawCourseEntry>(
  (rawSample.courses as RawCourseEntry[]).map(c => [c.ref, c]),
)

const rawClassesById = new Map<string, RawClassEntry>(
  (rawSample.classes as RawClassEntry[]).map(c => [c.id, c]),
)

const anaProgress = rawSample.people.ana.progress as Record<
  string,
  { finished: number; of: number; openedAt: number; finishedAt?: number }
>

function courseKeyFromRef(ref: string): string {
  if (ref.startsWith('syntax:')) return ref.slice('syntax:'.length)
  const stripped = ref.replace(/^course:/, '')
  return stripped.split('@')[0] ?? stripped
}

function dueText(due?: string): string | undefined {
  if (!due) return undefined
  if (due === '2026-12-14') return 'Today'
  if (due === '2026-12-15') return 'Tomorrow'
  if (due === '2026-12-16') return 'Wednesday'
  if (due === '2026-12-17') return 'Thursday'
  if (due === '2026-12-18') return 'Friday'
  if (due === '2026-12-22') return 'December 22'
  return undefined
}

/**
 * Builds the 24-course set (19 courses across the 6 classes + 5 in Other Courses)
 * matching Planner B's exact brief, plus the full Example Academy / Example Tutoring libraries.
 */
export function buildDataset(): {
  userCourses24: CourseItem[]
  userCourses60: CourseItem[]
  schoolLibraries: Record<string, CourseItem[]>
} {
  const userCourses24: CourseItem[] = []
  const seenRefs = new Set<string>()
  let openedCounter = 1

  // 1. Gather courses from the 6 user classes (excluding single-assignment helpers)
  for (const uClass of USER_CLASSES) {
    const rawCls = rawClassesById.get(uClass.id)
    if (!rawCls) continue
    for (const item of rawCls.work) {
      if (item.kind !== 'course' || !item.ref) continue
      if (item.for) continue // assignment-only helper stays inside class, never on wall
      if (seenRefs.has(item.ref)) continue
      const rc = rawCoursesByRef.get(item.ref)
      if (!rc) continue
      seenRefs.add(item.ref)

      const key = courseKeyFromRef(rc.ref)
      const prog = anaProgress[key]
      const { img, isReal } = resolveObjectImg(rc.ref, rc.picture)
      const topicObj = rawCls.topics.find(t => t.id === item.topic)

      const finishedLessons = prog ? prog.finished : 0
      const totalLessons = prog ? prog.of : rc.lessons

      userCourses24.push({
        id: key,
        ref: rc.ref,
        name: rc.name,
        subject: rc.subject,
        hue: (rc.colour as HueName) || uClass.hue,
        objectImg: img,
        lessons: totalLessons,
        finishedLessons,
        openedOrder: prog ? openedCounter++ : null,
        finishedLabel: finishedLessons >= totalLessons ? 'Earned November' : undefined,
        pocketId: uClass.id,
        schoolIds: [uClass.schoolId],
        schoolClassLabel: `${uClass.name}, ${uClass.teacher}`,
        schoolGrade: uClass.grade,
        topicId: item.topic,
        topicName: topicObj?.name ?? 'General',
        dueLabel: dueText(item.due),
        isRealArt: isReal,
      })
    }
  }

  // 2. Add 5 courses in Other Courses (no class) so the plain pocket has 5 real cards
  const otherRefs = [
    'syntax:sample-boolean-circuits',
    'syntax:sample-charts-that-tell-truth',
    'syntax:sample-sorting-and-order',
    'course:ph-reading-the-night-sky@2',
    'course:ph-knots-and-loops@3',
  ]

  // Match refs cleanly from rawSample.courses
  const otherSpecs: { match: string; finished: number; total: number; hue: HueName }[] = [
    { match: 'Circuits That Decide', finished: 2, total: 4, hue: 'indigo' },
    { match: 'Charts That Fool You', finished: 4, total: 4, hue: 'orange' },
    { match: 'Sorting and Order', finished: 0, total: 4, hue: 'violet' },
    { match: 'Reading the Night Sky', finished: 1, total: 4, hue: 'sky' },
    { match: 'Knots and Loops', finished: 4, total: 4, hue: 'emerald' },
  ]

  for (const spec of otherSpecs) {
    const rc = (rawSample.courses as RawCourseEntry[]).find(c => c.name === spec.match)
    if (!rc || seenRefs.has(rc.ref)) continue
    seenRefs.add(rc.ref)
    const key = courseKeyFromRef(rc.ref)
    const { img, isReal } = resolveObjectImg(rc.ref, rc.picture)
    userCourses24.push({
      id: key,
      ref: rc.ref,
      name: rc.name,
      subject: rc.subject,
      hue: spec.hue,
      objectImg: img,
      lessons: spec.total,
      finishedLessons: spec.finished,
      openedOrder: spec.finished > 0 ? openedCounter++ : null,
      finishedLabel: spec.finished >= spec.total ? 'Earned December' : undefined,
      pocketId: null,
      schoolIds: [],
      schoolClassLabel: 'Other Courses',
      schoolGrade: '9',
      topicId: 'other',
      topicName: 'Other Courses',
      isRealArt: isReal,
    })
  }
  void otherRefs

  // Ensure exact 19 class courses + 5 Other Courses = 24 courses total (Planner B's exact brief)
  const classCourses19 = userCourses24.filter(c => c.pocketId !== null).slice(0, 19)
  const otherCourses5 = userCourses24.filter(c => c.pocketId === null).slice(0, 5)
  const trimmed24 = [...classCourses19, ...otherCourses5]

  // 3. Build 60-course stress test set (for Builder L's 4x/6x CPU Chromebook benchmark!)
  const userCourses60: CourseItem[] = [...trimmed24]
  const extraCourses = (rawSample.courses as RawCourseEntry[]).filter(c => !seenRefs.has(c.ref))
  const pocketPool: (string | null)[] = [
    'math-9',
    'science-9',
    'english-9',
    'history-9',
    'french-9',
    'math-booster',
    null,
  ]
  extraCourses.forEach((rc, idx) => {
    if (userCourses60.length >= 60) return
    const key = courseKeyFromRef(rc.ref)
    const { img, isReal } = resolveObjectImg(rc.ref, rc.picture)
    const pocketId = pocketPool[idx % pocketPool.length]!
    const cls = USER_CLASSES.find(c => c.id === pocketId)
    const finished = idx % 4 === 0 ? rc.lessons : idx % 3 === 0 ? Math.max(1, rc.lessons - 2) : 0
    userCourses60.push({
      id: key,
      ref: rc.ref,
      name: rc.name,
      subject: rc.subject,
      hue: (rc.colour as HueName) || 'blue',
      objectImg: img,
      lessons: rc.lessons,
      finishedLessons: finished,
      openedOrder: finished > 0 ? 40 + idx : null,
      finishedLabel: finished >= rc.lessons ? 'Earned Autumn' : undefined,
      pocketId,
      schoolIds: cls ? [cls.schoolId] : [],
      schoolClassLabel: cls ? `${cls.name}, ${cls.teacher}` : 'Other Courses',
      schoolGrade: cls?.grade ?? '10',
      topicId: cls?.topics[0]?.id ?? 'other',
      topicName: cls?.topics[0]?.name ?? 'Other Courses',
      isRealArt: isReal,
    })
  })

  // 4. Build full School Libraries (Example Academy + Example Tutoring)
  const schoolLibraries: Record<string, CourseItem[]> = {
    'example-academy': [],
    'example-tutoring': [],
  }

  const userCourseByRef = new Map(userCourses60.map(c => [c.ref, c]))

  for (const rawSchool of rawSample.schools) {
    if (!(rawSchool.id in schoolLibraries)) continue
    const added = new Set<string>()
    for (const sc of rawSchool.classes) {
      if (sc.year !== '2026-27') continue
      const rawCls = rawClassesById.get(sc.class)
      if (!rawCls) continue
      for (const w of rawCls.work) {
        if (w.kind !== 'course' || !w.ref || w.for) continue
        if (added.has(w.ref)) continue
        added.add(w.ref)
        const existing = userCourseByRef.get(w.ref)
        if (existing) {
          schoolLibraries[rawSchool.id]!.push({
            ...existing,
            schoolClassLabel: `${rawCls.name}, ${rawCls.teacher}`,
            schoolGrade: rawCls.grades[0] ?? '9',
          })
          continue
        }
        const rc = rawCoursesByRef.get(w.ref)
        if (!rc) continue
        const key = courseKeyFromRef(rc.ref)
        const { img, isReal } = resolveObjectImg(rc.ref, rc.picture)
        schoolLibraries[rawSchool.id]!.push({
          id: key,
          ref: rc.ref,
          name: rc.name,
          subject: rc.subject,
          hue: (rc.colour as HueName) || 'blue',
          objectImg: img,
          lessons: rc.lessons,
          finishedLessons: 0,
          openedOrder: null,
          pocketId: null,
          schoolIds: [rawSchool.id],
          schoolClassLabel: `${rawCls.name}, ${rawCls.teacher}`,
          schoolGrade: rawCls.grades[0] ?? '10',
          topicId: w.topic,
          topicName: rawCls.topics.find(t => t.id === w.topic)?.name ?? 'General',
          isRealArt: isReal,
        })
      }
    }
  }

  return {
    userCourses24: trimmed24,
    userCourses60,
    schoolLibraries,
  }
}

export function getCourseState(c: CourseItem): 'in-progress' | 'not-started' | 'finished' {
  if (c.lessons > 0 && c.finishedLessons >= c.lessons) return 'finished'
  if (c.finishedLessons > 0) return 'in-progress'
  return 'not-started'
}
