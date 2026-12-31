import { typeOf } from '@syntax-platform/course'
import { lessonToFinishFirst } from '../course/courseReading'
import type { SiteCourse, SiteCourseLesson } from '../courses'
import { normalizeSearchText } from '../library/libraryModel'

/**
 * What Search finds and in which order. Every word typed has to be in it somewhere: in its name first, then in what it is
 * about, then in the words on its pages.
 */
export type Find =
  | { kind: 'lesson'; id: string; title: string; line: string; path: string; course: SiteCourse; added: boolean }
  | { kind: 'course'; id: string; title: string; line: string; path: string; course: SiteCourse; added: boolean }
  | { kind: 'place'; id: string; title: string; path: string }
  | { kind: 'do'; id: string; title: string; also: string }

export interface FindGroup {
  id: 'lessons' | 'courses' | 'to-add' | 'places'
  title: string
  finds: Find[]
}

/** The words typed, without the commas and quotes around them. */
const wordsOf = (query: string) => normalizeSearchText(query).split(/\s+/).map(word => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean)

/** Everything a lesson says: any text of more than one word in it, so no id or setting of a component is found. */
const said = new WeakMap<SiteCourseLesson, string>()
function wordsIn(lesson: SiteCourseLesson): string {
  let text = said.get(lesson)
  if (text === undefined) {
    const found: string[] = []
    const read = (value: unknown) => {
      if (typeof value === 'string') {
        if (value.includes(' ')) found.push(value)
      } else if (value && typeof value === 'object') Object.values(value).forEach(read)
    }
    read(lesson.pages)
    text = normalizeSearchText(found.join(' '))
    said.set(lesson, text)
  }
  return text
}

const aboutCourse = (course: SiteCourse) => normalizeSearchText([course.subject, typeOf(course.subject), course.author, course.quietLine, course.cover.description].filter(Boolean).join(' '))

/** Whether a word starts with it. In the middle of a word it only counts in a name, where it is what someone half remembers. */
function starts(text: string, word: string): boolean {
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1]!)) return true
  }
  return false
}

/** How far off it is: 0 is its name, and null is not at all. */
function distance(words: readonly string[], name: string, about: () => string, inside: () => string): number | null {
  const title = normalizeSearchText(name)
  let sum = 0
  let own = false
  for (const word of words) {
    if (starts(title, word)) own = true
    else if (title.includes(word)) [own, sum] = [true, sum + 1]
    else if (starts(inside(), word)) [own, sum] = [true, sum + 4]
    else if (starts(about(), word)) sum += 3
    else return null
  }
  return own ? sum : null
}

const lessonLine = (course: SiteCourse, index: number) => `Lesson ${index + 1} of ${course.name}`

function lessonFind(course: SiteCourse, index: number, added: boolean): Find {
  const lesson = course.lessons[index]!
  const own = `/course/${encodeURIComponent(course.id)}`
  // A lesson that is still locked, or in a course that is not yours yet, opens its course.
  const opens = added && course.enabled && !lessonToFinishFirst(course, lesson.id)
  return {
    kind: 'lesson',
    id: `lesson:${course.id}:${lesson.id}`,
    title: lesson.name,
    line: lessonLine(course, index),
    path: opens ? `${own}/lesson/${encodeURIComponent(lesson.id)}` : courseFind(course, added).path,
    course,
    added,
  }
}

function courseFind(course: SiteCourse, added: boolean): Extract<Find, { kind: 'course' }> {
  const id = encodeURIComponent(course.id)
  return {
    kind: 'course',
    id: `course:${course.id}`,
    title: course.name,
    line: `${course.lessons.length} ${course.lessons.length === 1 ? 'Lesson' : 'Lessons'}${course.subject ? `, ${course.subject}` : ''}`,
    path: added ? `/library?course=${id}` : `/get/course/${id}`,
    course,
    added,
  }
}

const MOST = { lessons: 7, courses: 6, 'to-add': 6, places: 5 }

export interface Searchable {
  /** In your Library. */
  courses: readonly SiteCourse[]
  /** Not in it, and can be added. */
  available: readonly SiteCourse[]
  /** Published by someone and not in it. Only their names and what they are about are known. */
  published?: readonly SiteCourse[]
  /** Places to go and things to do. `also` holds other words for them. */
  others: ReadonlyArray<Extract<Find, { kind: 'place' | 'do' }> & { also?: string }>
}

export function find(query: string, { courses, available, published = [], others }: Searchable): FindGroup[] {
  const words = wordsOf(query)
  if (words.length === 0) return []
  const near: Record<FindGroup['id'], Array<{ off: number; find: Find }>> = { lessons: [], courses: [], 'to-add': [], places: [] }
  const mine = new Set(courses.map(course => course.id))
  const look = (course: SiteCourse, added: boolean, lessons = true) => {
    const about = () => aboutCourse(course)
    const off = distance(words, course.name, about, about)
    if (off !== null) near[added ? 'courses' : 'to-add'].push({ off, find: courseFind(course, added) })
    if (lessons) course.lessons.forEach((lesson, index) => {
      const off = distance(words, lesson.name, () => normalizeSearchText(course.name), () => wordsIn(lesson))
      // Your own lessons come before those of a course you would have to add.
      if (off !== null) near.lessons.push({ off: off + (added ? 0 : 2), find: lessonFind(course, index, added) })
    })
  }
  for (const course of courses) look(course, true)
  for (const course of available) if (!mine.has(course.id)) look(course, false)
  const known = new Set(available.map(course => course.id))
  // A published course is kept under its own id, not the server's, so one you have is also known by its name and maker.
  const named = (course: SiteCourse) => `${course.name}\n${course.author}`
  const owned = new Set(courses.map(named))
  for (const course of published) if (!mine.has(course.id) && !known.has(course.id) && !owned.has(named(course))) look(course, false, false)
  for (const other of others) {
    const also = () => normalizeSearchText(other.also ?? '')
    const off = distance(words, other.title, also, also)
    if (off !== null) near.places.push({ off, find: other })
  }
  const titles: Record<FindGroup['id'], string> = { lessons: 'Lessons', courses: 'Your Courses', 'to-add': 'Courses You Can Add', places: 'Places and Settings' }
  const order = (id: FindGroup['id']) => Math.min(...near[id].map(item => item.off))
  return (Object.keys(near) as Array<FindGroup['id']>)
    .filter(id => near[id].length > 0)
    .map(id => ({ id, title: titles[id], best: order(id), finds: near[id].sort((a, b) => a.off - b.off).slice(0, MOST[id]).map(item => item.find) }))
    // A thing by its very name stands over lessons that only speak of it.
    .sort((a, b) => a.best - b.best)
    .map(({ id, title, finds }) => ({ id, title, finds }))
}

/** Whether a course has these words in it, anywhere. */
export function courseHas(course: SiteCourse, query: string): boolean {
  const words = wordsOf(query)
  if (words.length === 0) return true
  const about = () => aboutCourse(course)
  return distance(words, course.name, about, about) !== null || course.lessons.some(lesson => distance(words, lesson.name, () => normalizeSearchText(course.name), () => wordsIn(lesson)) !== null)
}

/** Before anything is typed: the lesson to go on with, and the courses you had open last. */
export function atHand(courses: readonly SiteCourse[], next: (course: SiteCourse) => { lessonId: string; lessonNumber: number }): { goOn: Find | null; recent: Find[] } {
  const played = (course: SiteCourse) => course.progress.lastPlayedAt ?? course.progress.lastOpenedAt ?? 0
  const done = (course: SiteCourse) => course.lessons.every(lesson => course.progress.completedLessonIds.includes(lesson.id))
  const on = courses.filter(course => course.enabled && course.lessons.length > 0).sort((a, b) => played(b) - played(a) || b.addedAt - a.addedAt)
  const current = on.find(course => !done(course)) ?? null
  return {
    goOn: current && lessonFind(current, next(current).lessonNumber - 1, true),
    recent: on.filter(course => course !== current).slice(0, 4).map(course => courseFind(course, true)),
  }
}
