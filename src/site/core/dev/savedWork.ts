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
  installSiteExtension({
    id: 'just-made-tides',
    kind: 'course',
    name: 'Why the Tides Turn',
    subject: 'Science',
    author: 'Made with AI',
    origin: 'madeWithAi',
    lessons: [
      { id: 'just-made-tides-1', name: 'What Pulls the Sea?' },
      { id: 'just-made-tides-2', name: 'Two Bulges, Not One' },
      { id: 'just-made-tides-3', name: 'Spring and Neap' },
    ],
    cover: { hue: 'teal', art: 'orbit', description: 'Why the Tides Turn' },
    source: 'device',
  })
}
