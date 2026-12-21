// Saved work, for States, tests and checks: Syntax's own courses, at chosen places, written to this browser's storage
// exactly as using the app would write it. So what they show is what a person would see, and the app needs no pretend
// mode. The checks in scripts/ load this file into the page from the dev server.
import {
  LESSON_ACTIVITY_STORAGE_KEY,
  SITE_PROGRESS_STORAGE_KEY,
  SITE_EXTENSIONS_STORAGE_KEY,
  finishedLessonRecords,
  formatUtcDayKey,
  installSiteExtension,
  parseLocalDayKey,
  siteCourseFromDoc,
  toLocalDayKey,
  type LessonFinishRecord,
  type SiteCourse,
} from '../../courses'
import { installOfficialCourseById } from '../../courses/installCourse'
import { SYNTAX_MAKER } from '../../courses/maker'
import { realCourses } from '../../courses/realCourses'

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
export function placedCourses(places: Readonly<Record<string, Place>> = FULL_LIBRARY): SiteCourse[] {
  return Object.entries(places).map(([id, place]) => {
    const doc = realCourses().get(id)
    if (!doc) throw new Error(`There is no course ${id}.`)
    const finished = place.finished === 'all' ? doc.lessons.length : place.finished
    const lastOpenedAt = place.openedHoursAgo === undefined ? null : BASE - place.openedHoursAgo * HOUR
    return siteCourseFromDoc(doc, {
      progress: {
        completedLessonIds: doc.lessons.slice(0, finished).map(lesson => lesson.id),
        lastOpenedLessonId: finished > 0 ? (doc.lessons[finished] ?? doc.lessons[0]!).id : null,
        lastOpenedAt,
        finishedAt: finished >= doc.lessons.length ? lastOpenedAt : null,
      },
      addedAt: BASE - (place.addedDaysAgo ?? 1) * DAY,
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

/** Adds each course and saves its place and its finishes. */
export function saveCourses(places: Readonly<Record<string, Place>> = FULL_LIBRARY): SiteCourse[] {
  const courses = placedCourses(places)
  for (const course of courses) if (!installOfficialCourseById(course.id)) throw new Error(`${course.id} was not added.`)
  const records = JSON.parse(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY)!) as { id: string; installedAt: number }[]
  for (const course of courses) records.find(record => record.id === course.id)!.installedAt = course.addedAt
  localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, JSON.stringify(records))
  localStorage.setItem(SITE_PROGRESS_STORAGE_KEY, JSON.stringify(Object.fromEntries(courses.map(course => [course.id, course.progress]))))
  localStorage.setItem(LESSON_ACTIVITY_STORAGE_KEY, JSON.stringify({ version: 1, records: finishLog(courses) }))
  return courses
}

/** Saves a course of someone's own, with plain lessons named "Lesson 1" and on. */
export function saveOwnCourse(id: string, name: string, at: { finished?: number; lessons?: number; openedAt?: number; lessonNames?: string[] } = {}): void {
  const names = at.lessonNames ?? Array.from({ length: at.lessons ?? 4 }, (_, index) => `Lesson ${index + 1}`)
  const lessons = names.map((lesson, index) => ({ id: `${id}-${index + 1}`, name: lesson }))
  installSiteExtension({ id, kind: 'course', name, subject: 'Math', author: 'You', lessons, cover: { hue: 'blue', art: 'slope', description: name }, source: 'device' })
  const progress = JSON.parse(localStorage.getItem(SITE_PROGRESS_STORAGE_KEY) ?? '{}') as Record<string, unknown>
  progress[id] = { completedLessonIds: lessons.slice(0, at.finished ?? 0).map(lesson => lesson.id), lastOpenedLessonId: null, lastOpenedAt: at.openedAt ?? null, finishedAt: null }
  localStorage.setItem(SITE_PROGRESS_STORAGE_KEY, JSON.stringify(progress))
}

/** A course an AI made a moment ago and nobody has opened yet: what the Library shows first, in Just Made. */
export function saveJustMadeCourse(): void {
  const samplePages = realCourses().get('sample-orbits-and-gravity')?.lessons[0]?.pages?.slice(0, 2) ?? []
  installSiteExtension({
    id: 'just-made-tides',
    kind: 'course',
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

/** A 28-course library (7 official + 1 Just Made + 20 extra) for testing curved carousel scroll at scale. */
export function saveLongLibrary(): void {
  saveCourses(FULL_LIBRARY)
  saveJustMadeCourse()
  const progress = JSON.parse(localStorage.getItem(SITE_PROGRESS_STORAGE_KEY) ?? '{}') as Record<string, unknown>
  for (const item of LONG_LIBRARY_EXTRAS) {
    const lessons = Array.from({ length: item.lessons }, (_, index) => ({
      id: `${item.id}-${index + 1}`,
      name: `Part ${index + 1}: ${item.name}`,
    }))
    installSiteExtension({
      id: item.id,
      kind: 'course',
      name: item.name,
      subject: item.subject,
      author: 'You',
      lessons,
      cover: { hue: item.hue, art: item.art, description: item.name },
      source: 'device',
    })
    const openedAt = item.openedHoursAgo === undefined ? null : BASE - item.openedHoursAgo * HOUR
    const finishedAll = item.finished >= item.lessons
    progress[item.id] = {
      completedLessonIds: lessons.slice(0, item.finished).map(lesson => lesson.id),
      lastOpenedLessonId: item.finished > 0 ? (lessons[item.finished] ?? lessons[0]!).id : null,
      lastOpenedAt: openedAt,
      finishedAt: finishedAll ? openedAt : null,
    }
  }
  localStorage.setItem(SITE_PROGRESS_STORAGE_KEY, JSON.stringify(progress))
}
