// What each face of the second tab holds, in order, before anything is placed (piece-1-library.md 5 and 6). Plain
// functions of the library's data, so each is tested with the sample people.
import type { CourseState, LibraryData, ShelfCourse } from './shelfData'
import { courseState } from './shelfData'
import type { PocketGroup } from './layout'
import type { ClassDoc, School } from './shelf/model'
import {
  byRecentlyAdded,
  classesPage,
  dayWords,
  liveLine,
  liveLineWords,
  nextThings,
  otherCourses,
  schoolLibrary,
  standingOf,
  wall,
  workOf,
  type Standing,
  type WallCard,
} from './shelf/rules'

// ---- Classes ----

/** A thing behind a pocket that is not a course on the wall: an assignment, or a course another pocket holds. */
export interface WorkCard {
  key: string
  title: string
  hue: ShelfCourse['hue']
  courseId?: string
  /** The day words, "Tomorrow", for an assignment that is due. */
  due?: string
}

export interface PocketView {
  id: string
  /** The class, or null for Other Courses. */
  doc: ClassDoc | null
  school: School | null
  standing: Standing | null
  line: string
  /** Keys of the cards behind the pocket, the first three fanned. */
  cards: string[]
  past: boolean
  pinned: boolean
}

export interface ClassesView {
  groups: PocketGroup[]
  past: PocketGroup | null
  pockets: Map<string, PocketView>
  /** Where each card of the layer goes: its pocket, its place in it, and the pocket's place on the page. */
  homes: Map<string, { pocket: string; rank: number; order: number }>
  work: Map<string, WorkCard>
  /** Courses in Other Courses, for its count. */
  otherCount: number
}

export const OTHER = 'other'

/**
 * Classes (piece-1-library.md 5.1): pinned, then each school, then Made by You, then Other Courses; Past Classes
 * apart. Every card of the wall goes into exactly one pocket: the first one it stands in front of, else the first
 * class that has it, else Other Courses.
 */
export function classesView(data: LibraryData, wallCards: readonly WallCard[]): ClassesView {
  const { shelf, facts } = data
  const page = classesPage(shelf, facts)
  const pockets = new Map<string, PocketView>()
  const work = new Map<string, WorkCard>()
  const homes = new Map<string, { pocket: string; rank: number; order: number }>()
  const onWall = new Set(wallCards.map(card => card.courseId))
  const pinnedIds = new Set(page.pinned.map(entry => entry.id))

  const groups: PocketGroup[] = []
  if (page.pinned.length > 0) groups.push({ key: 'pinned', heading: 'Pinned', pockets: page.pinned.map(entry => entry.id) })
  for (const group of page.schools) {
    groups.push({ key: `school:${group.school}`, heading: data.schools.get(group.school)?.name ?? 'School', pockets: group.classes.map(entry => entry.id) })
  }
  if (page.madeByYou.length > 0) groups.push({ key: 'made-by-you', heading: 'Made by You', pockets: page.madeByYou.map(entry => entry.id) })
  const past: PocketGroup | null = page.past.length > 0 ? { key: 'past', heading: null, pockets: page.past.map(entry => entry.id) } : null

  const entries = [...page.pinned, ...page.schools.flatMap(group => group.classes), ...page.madeByYou, ...page.past]
  const order = new Map<string, number>()
  groups.flatMap(group => group.pockets).forEach((id, index) => order.set(id, index))

  // First pass: the cards each pocket fans, in page order, so a shared course stands in the first pocket's fan.
  const fans = new Map<string, string[]>()
  for (const entry of entries) {
    const doc = data.classes.get(entry.id)
    if (!doc) continue
    const school = entry.school ? (data.schools.get(entry.school) ?? null) : null
    const isPast = page.past.includes(entry)
    const keys: string[] = []
    for (const view of nextThings(doc, shelf, facts)) {
      const courseId = view.courseId
      if (courseId && onWall.has(courseId) && !homes.has(courseId) && !isPast) {
        homes.set(courseId, { pocket: doc.id, rank: keys.length, order: order.get(doc.id) ?? 0 })
        keys.push(courseId)
        continue
      }
      const key = `work:${doc.id}/${view.work.id}`
      const card = courseId ? data.courses.get(courseId) : undefined
      const due = view.due && (view.due.kind === 'late' ? 'Was Due ' : '') + (view.due ? dayWords(view.due.day, facts.today) : '')
      work.set(key, {
        key,
        title: view.work.title ?? card?.name ?? 'Untitled',
        hue: card?.hue ?? doc.colour ?? 'neutral',
        ...(courseId ? { courseId } : {}),
        ...(due ? { due } : {}),
      })
      homes.set(key, { pocket: doc.id, rank: keys.length, order: order.get(doc.id) ?? 0 })
      keys.push(key)
    }
    fans.set(doc.id, keys)
    pockets.set(doc.id, {
      id: doc.id,
      doc,
      school,
      standing: standingOf(doc, school ?? undefined, facts),
      line: liveLineWords(liveLine(doc, entry, shelf, facts, data.cardOf), facts.today),
      cards: keys,
      past: isPast,
      pinned: pinnedIds.has(doc.id),
    })
  }

  // Second pass: wall cards no pocket fans go inside the first current class that has them.
  const current = [...page.pinned, ...page.schools.flatMap(group => group.classes), ...page.madeByYou]
  for (const card of wallCards) {
    if (homes.has(card.courseId)) continue
    const classId = current.find(entry => card.classes.includes(entry.id))?.id
    if (!classId) continue
    const pocket = pockets.get(classId)!
    homes.set(card.courseId, { pocket: classId, rank: pocket.cards.length, order: order.get(classId) ?? 0 })
    pocket.cards.push(card.courseId)
  }

  // Everything else is in Other Courses, newest first.
  const others = byRecentlyAdded(otherCourses(wallCards).filter(card => !homes.has(card.courseId)), id => data.courses.get(id)?.name ?? id)
  if (others.length > 0) {
    const index = groups.flatMap(group => group.pockets).length
    groups.push({ key: OTHER, heading: null, pockets: [OTHER] })
    order.set(OTHER, index)
    others.forEach((card, rank) => homes.set(card.courseId, { pocket: OTHER, rank, order: index }))
    pockets.set(OTHER, {
      id: OTHER,
      doc: null,
      school: null,
      standing: null,
      line: `${others.length} ${others.length === 1 ? 'Course' : 'Courses'}`,
      cards: others.map(card => card.courseId),
      past: false,
      pinned: false,
    })
  }
  return { groups, past, pockets, homes, work, otherCount: others.length }
}

// ---- Your Library ----

export type LibraryOrder = 'added' | 'in-progress' | 'opened' | 'name'

export const LIBRARY_ORDERS: readonly { id: LibraryOrder; label: string }[] = [
  { id: 'added', label: 'Recently Added' },
  { id: 'in-progress', label: 'In Progress First' },
  { id: 'opened', label: 'Recently Opened' },
  { id: 'name', label: 'Name' },
]

export type StripState = 'all' | CourseState

export const STRIP_LABELS: Record<StripState, string> = {
  all: 'All',
  'in-progress': 'In Progress',
  'not-started': 'Not Started',
  finished: 'Finished',
}

export function normalize(text: string): string {
  return text.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export function matches(course: ShelfCourse, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = normalize(`${course.name} ${course.subject ?? ''}`)
  return words.every(word => text.includes(word))
}

export function orderCourses(list: readonly ShelfCourse[], order: LibraryOrder): ShelfCourse[] {
  const added = (a: ShelfCourse, b: ShelfCourse) => b.addedAt - a.addedAt || a.name.localeCompare(b.name)
  const opened = (a: ShelfCourse, b: ShelfCourse) => (b.lastOpenedAt ?? -1) - (a.lastOpenedAt ?? -1) || added(a, b)
  const sorted = [...list]
  if (order === 'name') return sorted.sort((a, b) => a.name.localeCompare(b.name))
  if (order === 'opened') return sorted.sort(opened)
  if (order === 'in-progress') {
    const rank = (course: ShelfCourse) => ({ 'in-progress': 0, 'not-started': 1, finished: 2 })[courseState(course)]
    return sorted.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? opened(a, b) : added(a, b)))
  }
  return sorted.sort(added)
}

export interface WallView {
  /** The cards spread on the wall, in order. */
  ids: string[]
  /** The finished cards gathered in the pile, when Hide Finished is on under All. */
  pile: string[]
  /** Strip words with something in them, never one that shows everything (piece-1-library.md 6.1). */
  strip: StripState[]
  subjects: string[]
  total: number
}

export interface WallOptions {
  state: StripState
  subject: string | null
  query: string
  order: LibraryOrder
  hideFinished: boolean
}

/** Your Library or a school's, narrowed and ordered. */
export function wallView(courses: readonly ShelfCourse[], options: WallOptions): WallView {
  const counts = { 'in-progress': 0, 'not-started': 0, finished: 0 }
  for (const course of courses) counts[courseState(course)] += 1
  const strip: StripState[] = (['in-progress', 'not-started', 'finished'] as const).filter(
    state => counts[state] > 0 && counts[state] < courses.length,
  )
  const showStrip = strip.length > 0
  const subjects = [...new Set(courses.map(course => course.subject).filter((s): s is string => Boolean(s)))].sort()
  const state = showStrip && (options.state === 'all' || strip.includes(options.state)) ? options.state : 'all'
  const subject = subjects.length >= 2 && options.subject && subjects.includes(options.subject) ? options.subject : null
  const narrowed = orderCourses(
    courses.filter(
      course =>
        (state === 'all' || courseState(course) === state) &&
        (!subject || course.subject === subject) &&
        matches(course, options.query),
    ),
    options.order,
  )
  const pileOn = options.hideFinished && state === 'all'
  return {
    ids: narrowed.filter(course => !pileOn || courseState(course) !== 'finished').map(course => course.id),
    pile: pileOn ? narrowed.filter(course => courseState(course) === 'finished').map(course => course.id) : [],
    strip: showStrip ? ['all', ...strip] : [],
    subjects: subjects.length >= 2 ? subjects : [],
    total: courses.length,
  }
}

/** The courses of your Library, as cards. */
export function libraryCourses(data: LibraryData, wallCards: readonly WallCard[]): ShelfCourse[] {
  return wallCards.map(card => data.courses.get(card.courseId)).filter((course): course is ShelfCourse => Boolean(course))
}

export function wallOf(data: LibraryData): WallCard[] {
  return wall(data.shelf, data.facts)
}

// ---- A school's Library ----

export type SchoolOrder = 'by-class' | 'newest' | 'name'

export const SCHOOL_ORDERS: readonly { id: SchoolOrder; label: string }[] = [
  { id: 'by-class', label: 'By Class' },
  { id: 'newest', label: 'Newest' },
  { id: 'name', label: 'Name' },
]

export interface SchoolView {
  school: School
  /** The grades with classes this year; the strip shows them when there are two or more. */
  grades: string[]
  courses: ShelfCourse[]
  /** For each course, the classes that use it, "Math 9, Teacher A". */
  classNames: Map<string, string>
  /** By Class: one section per class, in order, each with its courses. */
  sections: { key: string; title: string; ids: string[] }[]
}

/** Every course the school's classes use this year, as cards; the person's own progress where they have it. */
export function schoolView(data: LibraryData, schoolId: string, grade: string | null): SchoolView | null {
  const school = data.schools.get(schoolId)
  if (!school) return null
  const all = schoolLibrary(school, data.facts, data.cardOf)
  const thisYear = new Set(all.flatMap(item => item.classes))
  const grades = school.grades.filter(g => [...thisYear].some(id => data.classes.get(id)?.grades.includes(g)))
  const listed = grade ? schoolLibrary(school, data.facts, data.cardOf, grade) : all
  const label = (id: string) => {
    const doc = data.classes.get(id)
    return doc ? (doc.teacher ? `${doc.name}, ${doc.teacher}` : doc.name) : id
  }
  // Yours means on your own Library's wall; the rest of the school's courses are sealed with Add (look-1.md 3).
  const mine = new Set(wallOf(data).map(card => card.courseId))
  const courses: ShelfCourse[] = []
  const classNames = new Map<string, string>()
  const sections = new Map<string, { key: string; title: string; ids: string[] }>()
  for (const item of listed) {
    const id = data.facts.courseOf(item.card.ref) ?? item.card.ref
    const have = data.courses.get(id)
    courses.push(
      have && mine.has(id) ? have : have ? { ...have, notYours: true } : {
        id,
        name: item.card.name,
        subject: item.card.subject,
        about: item.card.about ?? item.card.subject,
        hue: item.card.colour,
        art: 'letter',
        object: false,
        lessons: item.card.lessons,
        finished: 0,
        opened: false,
        addedAt: Date.parse(`${item.card.updated}T09:00:00Z`),
        lastOpenedAt: null,
        notYours: true,
      },
    )
    classNames.set(id, label(item.classes[0]!))
    const first = item.classes[0]!
    const section = sections.get(first) ?? { key: first, title: label(first), ids: [] }
    section.ids.push(id)
    sections.set(first, section)
  }
  return { school, grades, courses, classNames, sections: [...sections.values()] }
}

/** A school's cards in the chosen order; Newest is by when the course was last updated. */
export function orderSchool(view: SchoolView, order: SchoolOrder, ids: readonly string[]): string[] {
  if (order === 'by-class') return view.sections.flatMap(section => section.ids).filter(id => ids.includes(id))
  const byId = new Map(view.courses.map(course => [course.id, course]))
  const list = ids.map(id => byId.get(id)!).filter(Boolean)
  if (order === 'name') return list.sort((a, b) => a.name.localeCompare(b.name)).map(course => course.id)
  return list.sort((a, b) => b.addedAt - a.addedAt || a.name.localeCompare(b.name)).map(course => course.id)
}

// ---- A class, opened ----

export interface ClassFace {
  doc: ClassDoc
  school: School | null
  standing: Standing
  /** Topics in the maker's order, the one holding the next thing first (piece-1-library.md 7). */
  topics: { key: string; title: string; ids: string[] }[]
  work: Map<string, WorkCard>
  /** A card's second line: its day, when it is due. */
  days: Map<string, string>
}

/** The cards of one class by topic. A course on the wall keeps its own card, so it flies from the pocket. */
export function classFace(data: LibraryData, classId: string, onWall: ReadonlySet<string>): ClassFace | null {
  const doc = data.classes.get(classId)
  const entry = data.shelf.classes.find(item => item.id === classId && item.gone === undefined)
  if (!doc || !entry) return null
  const school = entry.school ? (data.schools.get(entry.school) ?? null) : null
  const { facts, shelf } = data
  const work = new Map<string, WorkCard>()
  const days = new Map<string, string>()
  const views = workOf(doc, shelf, facts).filter(view => view.state !== 'missing')
  const keyOf = (view: (typeof views)[number]) =>
    view.courseId && onWall.has(view.courseId) && !view.work.for ? view.courseId : `work:${doc.id}/${view.work.id}`
  for (const view of views) {
    const key = keyOf(view)
    if (view.due) days.set(key, (view.due.kind === 'late' ? 'Was Due ' : '') + dayWords(view.due.day, facts.today))
    if (key === view.courseId) continue
    const card = view.courseId ? data.courses.get(view.courseId) : undefined
    work.set(key, {
      key,
      title: view.work.title ?? card?.name ?? 'Untitled',
      hue: card?.hue ?? doc.colour ?? 'neutral',
      ...(view.courseId ? { courseId: view.courseId } : {}),
    })
  }
  const next = nextThings(doc, shelf, facts, 1)[0]
  const topics = [...doc.topics, { id: '', name: 'Your Own', outdated: false }]
    .map(topic => {
      const items = views.filter(view => view.work.topic === topic.id)
      if (next && next.work.topic === topic.id) items.sort((a, b) => Number(b.work.id === next.work.id) - Number(a.work.id === next.work.id))
      return { key: topic.id || 'own', title: topic.name, ids: items.map(keyOf) }
    })
    .filter(topic => topic.ids.length > 0)
  if (next) topics.sort((a, b) => Number(b.key === (next.work.topic || 'own')) - Number(a.key === (next.work.topic || 'own')))
  return { doc, school, standing: standingOf(doc, school ?? undefined, facts), topics, work, days }
}
