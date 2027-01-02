// Saved work, for States and tests: Syntax's own courses, at chosen places, written to this browser's storage
// exactly as using the app would write it. So what they show is what a person would see, and the app needs no pretend
// mode.
import {
  COURSE_STATE_STORAGE_KEY,
  SAVED_COURSES_KEY,
  finishedLessonRecords,
  formatUtcDayKey,
  saveCourse,
  setCourseEnabled,
  parseLocalDayKey,
  readUnifiedCourseState,
  siteCourseFromDoc,
  toLocalDayKey,
  type LessonFinishRecord,
  type SiteCourse,
} from '../../courses'
import { installOfficialCourseById } from '../../courses/installCourse'
import { SYNTAX_MAKER } from '../../courses/maker'
import { docFromLegacy } from '../../courses/fromDoc'
import { realCourses } from '../../courses/realCourses'
import { isLevel } from '@syntax-platform/course'

const BASE = 1_765_000_000_000
const HOUR = 3_600_000
const DAY = 86_400_000

export interface Place {
  finished: number | 'all'
  openedHoursAgo?: number
  addedDaysAgo?: number
}

/** Three in progress, two not started, two finished; every other course is still to add. */
export const FULL_LIBRARY: Readonly<Record<string, Place>> = {
  'sample-boolean-circuits': { finished: 2, openedHoursAgo: 2, addedDaysAgo: 6 },
  'sample-patterns-in-sound': { finished: 2, openedHoursAgo: 26, addedDaysAgo: 4 },
  'sample-springs-and-pendulums': { finished: 1, openedHoursAgo: 50, addedDaysAgo: 5 },
  'sample-orbits-and-gravity': { finished: 0, addedDaysAgo: 1 },
  'sample-sorting-and-order': { finished: 0, addedDaysAgo: 2 },
  'sample-counting-arrangements': { finished: 'all', openedHoursAgo: 75, addedDaysAgo: 12 },
  'sample-modular-clocks': { finished: 'all', openedHoursAgo: 150, addedDaysAgo: 20 },
}

/** The three that tests of one screen use most: five lessons finished between them. */
export const THREE_COURSES: Readonly<Record<string, Place>> = {
  'sample-boolean-circuits': { finished: 2, openedHoursAgo: 1 },
  'sample-patterns-in-sound': { finished: 2, openedHoursAgo: 2 },
  'sample-orbits-and-gravity': { finished: 1, openedHoursAgo: 3 },
}

/** A day to stand still on, for a test of dates. */
export const TODAY = '2026-12-07'

/** Syntax's own courses with someone's place in each, without saving anything. */
export function placedCourses(places: Readonly<Record<string, Place>> = FULL_LIBRARY, now = BASE): SiteCourse[] {
  return Object.entries(places).map(([id, place]) => {
    const doc = realCourses().get(id)
    if (!doc) throw new Error(`There is no course ${id}.`)
    const finished = place.finished === 'all' ? doc.lessons.length : place.finished
    const lastOpenedAt = place.openedHoursAgo === undefined ? null : now - place.openedHoursAgo * HOUR
    return siteCourseFromDoc(doc, {
      progress: {
        completedLessonIds: doc.lessons.slice(0, finished).map(lesson => lesson.id),
        lastOpenedLessonId: finished > 0 ? (doc.lessons[finished] ?? doc.lessons[0]!).id : null,
        lastOpenedAt,
        finishedAt: finished >= doc.lessons.length ? lastOpenedAt : null,
      },
      addedAt: now - (place.addedDaysAgo ?? 1) * DAY,
      isSample: true,
      maker: SYNTAX_MAKER,
    })
  })
}

/** One finish per finished lesson, two a day, walking back from a day. */
export function finishLog(courses: readonly SiteCourse[], todayKey = toLocalDayKey()): LessonFinishRecord[] {
  const today = parseLocalDayKey(todayKey)!.utcMs
  return finishedLessonRecords({ courses, records: [] }).map((record, index) => ({
    ...record,
    localDay: formatUtcDayKey(today - Math.floor(index / 2) * DAY),
  }))
}

/** Puts places, and finishes when given, into the one saved record. */
export function saveProgress(progress: Record<string, unknown>, activity?: LessonFinishRecord[]): void {
  const state = readUnifiedCourseState()
  localStorage.setItem(COURSE_STATE_STORAGE_KEY, JSON.stringify({ ...state, progress, activity: activity ?? state.activity }))
}

/** Adds each course and saves its place and its finishes. */
export function saveCourses(places: Readonly<Record<string, Place>> = FULL_LIBRARY): SiteCourse[] {
  const courses = placedCourses(places, Date.now())
  for (const course of courses) if (!installOfficialCourseById(course.id)) throw new Error(`${course.id} was not added.`)
  const records = JSON.parse(localStorage.getItem(SAVED_COURSES_KEY)!) as { id: string; installedAt: number }[]
  for (const course of courses) records.find(record => record.id === course.id)!.installedAt = course.addedAt
  localStorage.setItem(SAVED_COURSES_KEY, JSON.stringify(records))
  saveProgress(Object.fromEntries(courses.map(course => [course.id, course.progress])), finishLog(courses))
  return courses
}

/** A course an AI made a moment ago and nobody has opened yet: what the Library shows first, in Just Made. */
export function saveJustMadeCourse(): void {
  const samplePages = realCourses().get('sample-orbits-and-gravity')?.lessons[0]?.pages?.slice(0, 2) ?? []
  saveCourse({
    id: 'just-made-tides',
    name: 'Why the Tides Turn',
    subject: 'Science',
    author: 'Made with AI',
    origin: 'madeWithAi',
    lessons: [
      { id: 'just-made-tides-1', name: 'What Pulls the Sea?', pages: samplePages },
      { id: 'just-made-tides-2', name: 'Two Bulges, Not One', pages: samplePages },
      { id: 'just-made-tides-3', name: 'Spring and Neap', pages: samplePages },
    ],
    cover: { hue: 'teal', art: 'arc', description: 'Why the Tides Turn' },
    source: 'device',
  })
}

const LONG_LIBRARY_EXTRAS: readonly { id: string; name: string; subject: string; hue: 'blue' | 'teal' | 'violet' | 'amber' | 'rose' | 'emerald'; art: 'slope' | 'wave' | 'dice' | 'gate' | 'bars' | 'orbit' | 'angle' | 'arc' | 'sort' | 'formula' | 'pen'; lessons: number; finished: number; openedHoursAgo?: number }[] = [
  { id: 'long-linear-maps', name: 'Matrices as Motions', subject: 'Math', hue: 'blue', art: 'slope', lessons: 4, finished: 2, openedHoursAgo: 4 },
  { id: 'long-optics-glass', name: 'Light Through Glass', subject: 'Science', hue: 'teal', art: 'angle', lessons: 3, finished: 1, openedHoursAgo: 8 },
  { id: 'long-bayes-odds', name: 'Updating Your Odds', subject: 'Math', hue: 'violet', art: 'dice', lessons: 4, finished: 2, openedHoursAgo: 12 },
  { id: 'long-graph-paths', name: 'Shortest Paths on Maps', subject: 'Computing', hue: 'emerald', art: 'sort', lessons: 5, finished: 1, openedHoursAgo: 18 },
  { id: 'long-heat-flow', name: 'How Heat Spreads', subject: 'Science', hue: 'amber', art: 'wave', lessons: 3, finished: 1, openedHoursAgo: 30 },
  { id: 'long-hash-tables', name: 'Finding Things in One Step', subject: 'Computing', hue: 'rose', art: 'gate', lessons: 4, finished: 3, openedHoursAgo: 36 },
  { id: 'long-color-mixing', name: 'How Screens Make Colour', subject: 'Science', hue: 'violet', art: 'bars', lessons: 3, finished: 0 },
  { id: 'long-fourier-shapes', name: 'Drawing With Circles', subject: 'Math', hue: 'blue', art: 'angle', lessons: 5, finished: 0 },
  { id: 'long-memory-bits', name: 'How Computers Remember', subject: 'Computing', hue: 'teal', art: 'gate', lessons: 4, finished: 0 },
  { id: 'long-game-trees', name: 'Thinking Two Moves Ahead', subject: 'Computing', hue: 'amber', art: 'sort', lessons: 4, finished: 0 },
  { id: 'long-fluid-pressure', name: 'Why Boats Float', subject: 'Science', hue: 'emerald', art: 'arc', lessons: 3, finished: 0 },
  { id: 'long-prime-sieves', name: 'Hunting Prime Numbers', subject: 'Math', hue: 'rose', art: 'formula', lessons: 4, finished: 0 },
  { id: 'long-state-machines', name: 'Traffic Lights and States', subject: 'Computing', hue: 'blue', art: 'gate', lessons: 3, finished: 0 },
  { id: 'long-supply-curves', name: 'Prices That Balance', subject: 'Economics', hue: 'amber', art: 'slope', lessons: 4, finished: 0 },
  { id: 'long-vector-fields', name: 'Wind Maps and Flow', subject: 'Science', hue: 'teal', art: 'wave', lessons: 4, finished: 0 },
  { id: 'long-compression', name: 'Shrinking Files Without Loss', subject: 'Computing', hue: 'violet', art: 'bars', lessons: 3, finished: 3, openedHoursAgo: 90 },
  { id: 'long-symmetry-groups', name: 'Patterns That Repeat', subject: 'Math', hue: 'emerald', art: 'angle', lessons: 4, finished: 4, openedHoursAgo: 110 },
  { id: 'long-radio-signals', name: 'Sending Voices Over Air', subject: 'Science', hue: 'rose', art: 'wave', lessons: 3, finished: 3, openedHoursAgo: 130 },
  { id: 'long-recursion', name: 'Problems Inside Problems', subject: 'Computing', hue: 'blue', art: 'sort', lessons: 4, finished: 4, openedHoursAgo: 160 },
  { id: 'long-interest-growth', name: 'How Compounding Accelerates', subject: 'Math', hue: 'amber', art: 'arc', lessons: 3, finished: 3, openedHoursAgo: 200 },
]

/** More of somebody's own: name, subject, level, lessons, finished. */
const MORE: readonly (readonly [string, string, string, number, number])[] = [
  ['Lines and Their Slopes', 'Algebra', 'high-school', 5, 1], ['Adding Unlike Fractions', 'Fractions', 'middle-school', 4, 4],
  ['Angles in a Triangle', 'Geometry', 'middle-school', 3, 0], ['The Area Under a Curve', 'Calculus', 'university', 6, 2],
  ['Cells and What Is in Them', 'Biology', 'high-school', 5, 0], ['Balancing an Equation', 'Chemistry', 'high-school', 4, 1],
  ['Why Things Fall', 'Physics', 'high-school', 4, 4], ['Repeating Code', 'Python', 'beginner', 5, 2],
  ['Asking a Database', 'SQL', 'intermediate', 4, 0], ['Boxes on a Web Page', 'CSS', 'beginner', 3, 0],
  ['How a Poem Moves', 'Literature', 'high-school', 3, 1], ['Commas That Matter', 'Grammar', 'middle-school', 4, 0],
  ['Writing an Opening', 'Writing', 'high-school', 3, 0], ['The Road to Confederation', 'History', 'high-school', 4, 0],
  ['How a Bill Becomes Law', 'Civics', 'high-school', 3, 3], ['Ordering Food in French', 'French', 'beginner', 5, 1],
  ['Past Tense in Spanish', 'Spanish', 'intermediate', 4, 0], ['Why Rivers Bend', 'Geography', 'middle-school', 3, 0],
  ['Chords You Already Know', 'Music', 'beginner', 4, 0], ['Reading a Pay Slip', 'Finance', 'beginner', 3, 0],
  ['Supply and Demand', 'Economics', 'high-school', 4, 2], ['Quadratics by Factoring', 'Quadratics', 'high-school', 5, 0],
  ['Sine and Cosine', 'Trigonometry', 'high-school', 4, 0], ['The Mean and the Median', 'Statistics', 'middle-school', 3, 0],
  ['Chance With Two Dice', 'Probability', 'middle-school', 3, 3], ['Stars and How They End', 'Astronomy', 'beginner', 4, 0],
  ['Functions That Call Themselves', 'Recursion', 'advanced', 4, 0], ['Lists and Loops', 'Python', 'beginner', 4, 0],
  ['Acids and Bases', 'Chemistry', 'high-school', 4, 0], ['Reading a Map', 'Geography', 'middle-school', 3, 0],
  ['Forces in Balance', 'Physics', 'high-school', 4, 0], ['Vectors in the Plane', 'Vectors', 'university', 5, 0],
]

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** As many of your own courses as asked for, up to 32, with every subject and level, and the first made just now. */
export function saveOwnCourses(count: number, justMade = true): void {
  const progress: Record<string, unknown> = { ...readUnifiedCourseState().progress }
  MORE.slice(0, count).forEach(([name, subject, level, size, finished], index) => {
    const id = `own-${slug(name)}`
    const lessons = Array.from({ length: size }, (_, at) => ({ id: `${id}-${at + 1}`, name: `Part ${at + 1}` }))
    const doc = docFromLegacy({ id, name, subject, lessons, author: 'You', quietLine: `Work out ${name.toLowerCase()} by trying it, and see why it holds.` })
    saveCourse({ id, name, doc: { ...doc, ...(isLevel(level) ? { level } : {}) }, source: index % 9 === 4 ? 'link' : 'device' })
    const openedAt = finished > 0 ? Date.now() - (index + 1) * 5 * HOUR : null
    progress[id] = {
      completedLessonIds: lessons.slice(0, finished).map(lesson => lesson.id),
      lastOpenedLessonId: finished > 0 ? (lessons[finished] ?? lessons[0]!).id : null,
      lastOpenedAt: openedAt,
      finishedAt: finished >= size ? openedAt : null,
    }
  })
  const records = JSON.parse(localStorage.getItem(SAVED_COURSES_KEY)!) as { id: string; installedAt: number }[]
  records.filter(record => record.id.startsWith('own-')).forEach((record, index) => { record.installedAt = Date.now() - (index + 9) * DAY })
  localStorage.setItem(SAVED_COURSES_KEY, JSON.stringify(records))
  saveProgress(progress)
  if (justMade) saveJustMadeCourse()
}

/** One course for every place in the Library and every line a row can have: name, subject, lessons, finished, and when. */
const STAGES: readonly { name: string; subject: string; lessons: number; finished?: number; added: number; opened?: number; finishedAt?: number; link?: true; off?: true }[] = [
  { name: 'Reading a Distance Graph', subject: 'Physics', lessons: 4, added: 12 / 60 },
  { name: 'Lines and Their Slopes', subject: 'Algebra', lessons: 5, finished: 2, added: 9 * 24, opened: 3 },
  { name: 'Repeating Code', subject: 'Python', lessons: 5, finished: 4, added: 12 * 24, opened: 27 },
  { name: 'Balancing an Equation', subject: 'Chemistry', lessons: 4, finished: 1, added: 15 * 24, opened: 4 * 24 },
  { name: 'Chance With Two Dice', subject: 'Probability', lessons: 5, finished: 3, added: 50 * 24, opened: 30 * 24, finishedAt: 30 * 24 },
  { name: 'Writing an Opening', subject: 'Writing', lessons: 3, added: 2 },
  { name: 'Sine and Cosine', subject: 'Trigonometry', lessons: 4, added: 25 },
  { name: 'Why Rivers Bend', subject: 'Geography', lessons: 3, added: 3 * 24, link: true },
  { name: 'Ordering Food in French', subject: 'French', lessons: 5, finished: 1, added: 40 * 24, opened: 21 * 24 },
  { name: 'Cells and What Is in Them', subject: 'Biology', lessons: 5, added: 18 * 24 },
  { name: 'Angles in a Triangle', subject: 'Geometry', lessons: 3, added: 26 * 24 },
  { name: 'Adding Unlike Fractions', subject: 'Fractions', lessons: 4, finished: 4, added: 8 * 24, opened: 1, finishedAt: 1 },
  { name: 'How a Bill Becomes Law', subject: 'Civics', lessons: 3, finished: 3, added: 16 * 24, opened: 25, finishedAt: 25 },
  { name: 'Why Things Fall', subject: 'Physics', lessons: 4, finished: 4, added: 35 * 24, opened: 12 * 24, finishedAt: 12 * 24 },
  { name: 'Reading a Pay Slip', subject: 'Finance', lessons: 3, finished: 1, added: 30 * 24, opened: 20 * 24, off: true },
]

/** Every section of the Library at once. Times are in hours before now. */
export function saveEveryStage(): void {
  const progress: Record<string, unknown> = { ...readUnifiedCourseState().progress }
  const ago = (hours: number | undefined) => (hours === undefined ? null : Date.now() - hours * HOUR)
  for (const { name, subject, lessons: size, finished = 0, added, opened, finishedAt, link, off } of STAGES) {
    const id = `stage-${slug(name)}`
    const lessons = Array.from({ length: size }, (_, at) => ({ id: `${id}-${at + 1}`, name: `Part ${at + 1}` }))
    saveCourse({ id, name, doc: docFromLegacy({ id, name, subject, lessons, author: 'You' }), source: link ? 'link' : 'device', addedAt: ago(added)! })
    if (opened !== undefined) {
      progress[id] = { completedLessonIds: lessons.slice(0, finished).map(lesson => lesson.id), lastOpenedLessonId: lessons[Math.min(finished, size - 1)]!.id, lastOpenedAt: ago(opened), lastPlayedAt: ago(opened), finishedAt: ago(finishedAt) }
    }
    if (off) setCourseEnabled(id, false)
  }
  saveProgress(progress)
  saveJustMadeCourse()
}

/** A 28-course library (7 official + 1 Just Made + 20 extra) for testing curved carousel scroll at scale. */
export function saveLongLibrary(): void {
  saveCourses(FULL_LIBRARY)
  saveJustMadeCourse()
  const progress: Record<string, unknown> = { ...readUnifiedCourseState().progress }
  for (const item of LONG_LIBRARY_EXTRAS) {
    const lessons = Array.from({ length: item.lessons }, (_, index) => ({
      id: `${item.id}-${index + 1}`,
      name: `Part ${index + 1}: ${item.name}`,
    }))
    saveCourse({
      id: item.id,
      name: item.name,
      subject: item.subject,
      author: 'You',
      lessons,
      cover: { hue: item.hue, art: item.art, description: item.name },
      source: 'device',
    })
    const openedAt = item.openedHoursAgo === undefined ? null : Date.now() - item.openedHoursAgo * HOUR
    const finishedAll = item.finished >= item.lessons
    progress[item.id] = {
      completedLessonIds: lessons.slice(0, item.finished).map(lesson => lesson.id),
      lastOpenedLessonId: item.finished > 0 ? (lessons[item.finished] ?? lessons[0]!).id : null,
      lastOpenedAt: openedAt,
      finishedAt: finishedAll ? openedAt : null,
    }
  }
  const records = JSON.parse(localStorage.getItem(SAVED_COURSES_KEY)!) as { id: string; installedAt: number }[]
  records.filter(record => record.id.startsWith('long-')).forEach((record, index) => { record.installedAt = Date.now() - (index + 20) * DAY })
  localStorage.setItem(SAVED_COURSES_KEY, JSON.stringify(records))
  saveProgress(progress)
}
