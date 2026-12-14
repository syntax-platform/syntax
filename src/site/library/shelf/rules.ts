// Every rule of Piece 1 that depends on data, as plain functions with a fixed "today" (plan/library-v2/piece-1-library.md
// and data-today-and-needed.md section 3.3). Nothing here reads storage, the clock or the screen.
import { markKey, type ClassDoc, type CourseCard, type School, type Shelf, type Work } from './model'

/** What one course looks like to these rules: its lessons and how far the person is. */
export interface CourseProgressView {
  lessons: number
  finished: number
  opened: boolean
}

export interface Facts {
  today: string
  /** Every class document the person has, by id. */
  classes: ReadonlyMap<string, ClassDoc>
  schools: ReadonlyMap<string, School>
  /** The device's course id for a reference, or undefined when it cannot be found. */
  courseOf: (ref: string) => string | undefined
  progress: (courseId: string) => CourseProgressView | undefined
  /** The courses the person added or made themselves, with when. */
  own: readonly { id: string; addedAt: number }[]
  /** Every course id this device knows, so a course started anywhere is found. */
  known: readonly string[]
  /** The maker name of the signed-in person, for "Made by You". */
  me?: string
}

const DAY = 86_400_000
const toUtc = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))
export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY)

export const LATE_DAYS = 14
export const SOON_DAYS = 14

// ---- Classes on the shelf ----

type ShelfClass = Shelf['classes'][number]

const live = <T extends { gone?: number }>(list: readonly T[]) => list.filter(item => item.gone === undefined)

/** The tab says Classes once there is a class, past ones included (draft 3, section 3). */
export function hasClasses(shelf: Shelf): boolean {
  return live(shelf.classes).length > 0
}

/** Whether the school year a class was placed in is over. A class with no school never ends by itself. */
export function yearIsOver(entry: ShelfClass, facts: Facts): boolean {
  if (!entry.school) return false
  const school = facts.schools.get(entry.school)
  const placed = school?.classes.find(item => item.class === entry.id)
  const year = placed && school?.years.find(item => item.id === placed.year)
  return Boolean(year && daysBetween(year.ends, facts.today) > 0)
}

export function isPast(entry: ShelfClass, facts: Facts): boolean {
  return entry.past !== undefined || yearIsOver(entry, facts)
}

export function currentClasses(shelf: Shelf, facts: Facts): ShelfClass[] {
  return live(shelf.classes).filter(entry => !isPast(entry, facts))
}

export function pastClasses(shelf: Shelf, facts: Facts): ShelfClass[] {
  return live(shelf.classes).filter(entry => isPast(entry, facts))
}

export type Standing = { kind: 'official'; by: string } | { kind: 'community'; maker?: string } | { kind: 'yours' }

/** Who stands behind a class. Never read from the class document: only the school's entry can say official. */
export function standingOf(doc: ClassDoc, school: School | undefined, facts: Pick<Facts, 'me'>): Standing {
  const official = school?.classes.find(item => item.class === doc.id)?.official
  if (official) return { kind: 'official', by: official.by }
  if (facts.me && doc.maker === facts.me) return { kind: 'yours' }
  return { kind: 'community', ...(doc.maker ? { maker: doc.maker } : {}) }
}

// ---- One piece of work ----

export type Due =
  | { kind: 'today'; day: string }
  | { kind: 'late'; day: string; days: number }
  | { kind: 'soon'; day: string; days: number }

export interface WorkView {
  work: Work
  state: 'done' | 'started' | 'not-started' | 'missing'
  due?: Due
  courseId?: string
}

function courseState(courseId: string | undefined, facts: Facts): WorkView['state'] {
  if (!courseId) return 'missing'
  const seen = facts.progress(courseId)
  if (!seen) return 'not-started'
  if (seen.lessons > 0 && seen.finished >= seen.lessons) return 'done'
  return seen.finished > 0 || seen.opened ? 'started' : 'not-started'
}

/**
 * Where one piece of work stands. A course is done when every lesson is; an assignment when the person marked it.
 * A course made for an assignment is done with it. Something late more than LATE_DAYS ago is no longer due.
 */
export function workView(doc: ClassDoc, work: Work, shelf: Shelf, facts: Facts): WorkView {
  const courseId = work.ref ? facts.courseOf(work.ref) : undefined
  let state: WorkView['state']
  if (work.kind === 'assignment') state = shelf.marks[markKey(doc.id, work.id)]?.done ? 'done' : 'not-started'
  else state = courseState(courseId, facts)
  if (work.for && state !== 'done' && shelf.marks[markKey(doc.id, work.for)]?.done) state = 'done'
  const view: WorkView = { work, state, ...(courseId ? { courseId } : {}) }
  if (!work.due || state === 'done' || state === 'missing' || work.outdated) return view
  const days = daysBetween(facts.today, work.due)
  if (days === 0) view.due = { kind: 'today', day: work.due }
  else if (days < 0 && -days <= LATE_DAYS) view.due = { kind: 'late', day: work.due, days: -days }
  else if (days > 0 && days <= SOON_DAYS) view.due = { kind: 'soon', day: work.due, days }
  return view
}

/** The class's work as the person sees it: outdated topics and work last, never dropped. */
export function workOf(doc: ClassDoc, shelf: Shelf, facts: Facts): WorkView[] {
  const outdatedTopic = new Set(doc.topics.filter(topic => topic.outdated).map(topic => topic.id))
  const own = live(shelf.own)
    .filter(item => item.class === doc.id)
    .map(item => ({ id: `own-${item.id}`, topic: '', kind: 'assignment' as const, title: item.title, ...(item.due ? { due: item.due } : {}) }))
  return [...doc.work, ...own].map(work => {
    const view = workView(doc, work, shelf, facts)
    if (outdatedTopic.has(work.topic) && view.due) delete view.due
    return view
  })
}


/**
 * The three cards behind a pocket (draft 3, 5.2): due soonest, then started, then not started, in the class's order.
 * Finished ones only when nothing else is left.
 */
export function nextThings(doc: ClassDoc, shelf: Shelf, facts: Facts, count = 3): WorkView[] {
  const all = workOf(doc, shelf, facts).filter(view => view.state !== 'missing' && !view.work.outdated)
  const due = all.filter(view => view.due).sort((a, b) => a.due!.day.localeCompare(b.due!.day))
  const started = all.filter(view => !view.due && view.state === 'started')
  const waiting = all.filter(view => !view.due && view.state === 'not-started')
  const done = all.filter(view => view.state === 'done')
  const open = [...due, ...started, ...waiting]
  return (open.length > 0 ? open : done).slice(0, count)
}

export type LiveLine =
  | { kind: 'due'; title: string; due: Due }
  | { kind: 'started'; topic: string; finished: number; lessons: number }
  | { kind: 'nothing-due' }
  | { kind: 'all-caught-up' }
  | { kind: 'nothing-here' }
  | { kind: 'no-longer-updated' }

function titleOf(view: WorkView, cards: (ref: string) => CourseCard | undefined): string {
  if (view.work.title) return view.work.title
  return (view.work.ref && cards(view.work.ref)?.name) || 'Untitled'
}

/** The pocket's one line (draft 3, 5.3). Something due always wins, even in a class nobody updates any more. */
export function liveLine(doc: ClassDoc, entry: ShelfClass, shelf: Shelf, facts: Facts, cards: (ref: string) => CourseCard | undefined): LiveLine {
  const all = workOf(doc, shelf, facts).filter(view => view.state !== 'missing' && !view.work.outdated)
  const today = all.find(view => view.due?.kind === 'today')
  if (today) return { kind: 'due', title: titleOf(today, cards), due: today.due! }
  const late = all.filter(view => view.due?.kind === 'late').sort((a, b) => a.due!.day.localeCompare(b.due!.day))[0]
  if (late) return { kind: 'due', title: titleOf(late, cards), due: late.due! }
  const soon = all.filter(view => view.due?.kind === 'soon').sort((a, b) => a.due!.day.localeCompare(b.due!.day))[0]
  if (soon) return { kind: 'due', title: titleOf(soon, cards), due: soon.due! }
  if (entry.state === 'no-longer-updated' || entry.state === 'removed') return { kind: 'no-longer-updated' }
  if (all.length === 0) return { kind: 'nothing-here' }
  const started = all.find(view => view.state === 'started')
  if (started) {
    const topic = doc.topics.find(item => item.id === started.work.topic)
    let finished = 0
    let lessons = 0
    for (const view of all) {
      if (view.work.topic !== started.work.topic || !view.courseId) continue
      const seen = facts.progress(view.courseId)
      lessons += seen?.lessons ?? 0
      finished += Math.min(seen?.finished ?? 0, seen?.lessons ?? 0)
    }
    return { kind: 'started', topic: topic?.name ?? doc.name, finished, lessons }
  }
  if (all.some(view => view.state !== 'done')) return { kind: 'nothing-due' }
  return { kind: 'all-caught-up' }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** "Today", "Tomorrow", a weekday within the week, else "November 3". */
export function dayWords(day: string, today: string): string {
  const days = daysBetween(today, day)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  const date = new Date(toUtc(day))
  if (Math.abs(days) < 7) return WEEKDAYS[date.getUTCDay()]!
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`
}

/** The line in words, exactly as draft 3, 5.3 writes it. */
export function liveLineWords(line: LiveLine, today: string): string {
  switch (line.kind) {
    case 'due':
      return line.due.kind === 'late'
        ? `${line.title}, Was Due ${dayWords(line.due.day, today)}`
        : `${line.title}, ${dayWords(line.due.day, today)}`
    case 'started':
      return `${line.topic}, ${line.finished} of ${line.lessons} ${line.lessons === 1 ? 'Lesson' : 'Lessons'}`
    case 'nothing-due':
      return 'Nothing Due'
    case 'all-caught-up':
      return 'All Caught Up'
    case 'nothing-here':
      return 'Nothing Here Yet'
    case 'no-longer-updated':
      return 'No Longer Updated'
  }
}

// ---- Your Library ----

export interface WallCard {
  courseId: string
  /** The current classes it is in, in the order the person added them. */
  classes: string[]
  addedAt: number
}

/**
 * Your Library's wall (draft 3, 6.1): every course of the classes you are in now, anything you ever started or
 * finished, and anything you added or made. Never a course made for one assignment, never a past class's course
 * you did not open.
 */
export function wall(shelf: Shelf, facts: Facts): WallCard[] {
  const out = new Map<string, WallCard>()
  const put = (courseId: string, addedAt: number, classId?: string) => {
    const card = out.get(courseId) ?? { courseId, classes: [], addedAt }
    card.addedAt = Math.min(card.addedAt, addedAt)
    if (classId && !card.classes.includes(classId)) card.classes.push(classId)
    out.set(courseId, card)
  }
  const current = currentClasses(shelf, facts).sort((a, b) => a.addedAt - b.addedAt)
  for (const entry of current) {
    const doc = facts.classes.get(entry.id)
    for (const work of doc?.work ?? []) {
      if (work.kind !== 'course' || work.for || !work.ref) continue
      const courseId = facts.courseOf(work.ref)
      if (courseId) put(courseId, entry.addedAt, entry.id)
    }
  }
  for (const item of facts.own) put(item.id, item.addedAt)
  // A course made for one assignment stays beside it in its class, even once started (draft 3, 6.1).
  const helpers = new Set<string>()
  for (const doc of facts.classes.values()) {
    for (const work of doc.work) {
      const id = work.for && work.ref ? facts.courseOf(work.ref) : undefined
      if (id) helpers.add(id)
    }
  }
  for (const courseId of facts.known) {
    if (out.has(courseId) || helpers.has(courseId)) continue
    const seen = facts.progress(courseId)
    if (seen && (seen.finished > 0 || seen.opened)) put(courseId, Number.MAX_SAFE_INTEGER)
  }
  return [...out.values()]
}

/** The cards that go into the Other Courses pocket: on the wall, in no class you are in now. */
export function otherCourses(cards: readonly WallCard[]): WallCard[] {
  return cards.filter(card => card.classes.length === 0)
}

/** Recently Added (the default, newest first, never moves by itself), then the name as a tie-break. */
export function byRecentlyAdded(cards: readonly WallCard[], nameOf: (courseId: string) => string): WallCard[] {
  return [...cards].sort((a, b) => b.addedAt - a.addedAt || nameOf(a.courseId).localeCompare(nameOf(b.courseId)))
}

// ---- Classes page ----

export interface ClassesPage {
  pinned: ShelfClass[]
  schools: { school: string; classes: ShelfClass[] }[]
  madeByYou: ShelfClass[]
  past: ShelfClass[]
}

/** Classes in their fixed order (draft 3, 5.1 and 5.5): pins in the order pinned, then each school as added. */
export function classesPage(shelf: Shelf, facts: Facts): ClassesPage {
  const pins = live(shelf.pins).sort((a, b) => a.at - b.at)
  const current = currentClasses(shelf, facts).sort((a, b) => a.addedAt - b.addedAt)
  const pinnedIds = new Set(pins.map(pin => pin.id))
  const pinned = pins.map(pin => current.find(entry => entry.id === pin.id)).filter((entry): entry is ShelfClass => Boolean(entry))
  const rest = current.filter(entry => !pinnedIds.has(entry.id))
  // Schools in the order they were added; a class whose school is no longer on the shelf still shows under it.
  const order = live(shelf.schools).sort((x, y) => x.addedAt - y.addedAt).map(school => school.id)
  for (const entry of rest) if (entry.school && !order.includes(entry.school)) order.push(entry.school)
  const schools = order
    .map(school => ({ school, classes: rest.filter(entry => entry.school === school) }))
    .filter(group => group.classes.length > 0)
  return {
    pinned,
    schools,
    madeByYou: rest.filter(entry => entry.school === null),
    past: pastClasses(shelf, facts).sort((a, b) => a.addedAt - b.addedAt),
  }
}

// ---- Leaving a class ----

export interface Leaving {
  shelf: Shelf
  /** Courses that leave with it: never opened, in no other class you are in, not added by you. */
  leaving: string[]
  /** Courses you started or finished in it. They stay, in Other Courses unless another class has them. */
  staying: string[]
}

export function leaveClass(shelf: Shelf, classId: string, facts: Facts, now: number): Leaving {
  const doc = facts.classes.get(classId)
  const elsewhere = new Set<string>()
  for (const entry of currentClasses(shelf, facts)) {
    if (entry.id === classId) continue
    for (const work of facts.classes.get(entry.id)?.work ?? []) {
      const id = work.ref && facts.courseOf(work.ref)
      if (id) elsewhere.add(id)
    }
  }
  const mine = new Set(facts.own.map(item => item.id))
  const leaving: string[] = []
  const staying: string[] = []
  for (const work of doc?.work ?? []) {
    const id = work.ref && facts.courseOf(work.ref)
    if (!id || elsewhere.has(id) || mine.has(id) || leaving.includes(id) || staying.includes(id)) continue
    const seen = facts.progress(id)
    if (seen && (seen.finished > 0 || seen.opened)) staying.push(id)
    else leaving.push(id)
  }
  return {
    shelf: {
      ...shelf,
      classes: shelf.classes.map(entry => (entry.id === classId && entry.gone === undefined ? { ...entry, gone: now } : entry)),
      pins: shelf.pins.map(pin => (pin.id === classId && pin.gone === undefined ? { ...pin, gone: now } : pin)),
    },
    leaving,
    staying,
  }
}

// ---- A school's library ----

export interface SchoolCard {
  card: CourseCard
  /** The classes this year that use it, in the school's order. */
  classes: string[]
}

/** The grade a school's library opens on: the one remembered, else the one grade of your classes there, else none. */
export function openingGrade(shelf: Shelf, schoolId: string, facts: Facts): string | undefined {
  const remembered = shelf.views[`school:${schoolId}`]?.grade
  if (remembered) return remembered
  const grades = new Set<string>()
  for (const entry of live(shelf.classes)) {
    if (entry.school !== schoolId || isPast(entry, facts)) continue
    for (const grade of facts.classes.get(entry.id)?.grades ?? []) grades.add(grade)
  }
  return grades.size === 1 ? [...grades][0] : undefined
}

/** Every course this school's classes use this year (draft 3, 6.2), By Class: your grade first, then subject, class, the class's order. */
export function schoolLibrary(school: School, facts: Facts, cards: (ref: string) => CourseCard | undefined, grade?: string): SchoolCard[] {
  const thisYear = school.years.find(year => daysBetween(year.starts, facts.today) >= 0 && daysBetween(facts.today, year.ends) >= 0)
  const docs = school.classes
    .filter(item => item.year === thisYear?.id)
    .map(item => facts.classes.get(item.class))
    .filter((doc): doc is ClassDoc => Boolean(doc))
    .filter(doc => !grade || doc.grades.includes(grade))
    .sort((a, b) => {
      const mineA = grade && a.grades.includes(grade) ? 0 : 1
      const mineB = grade && b.grades.includes(grade) ? 0 : 1
      return mineA - mineB || a.subject.localeCompare(b.subject) || a.name.localeCompare(b.name)
    })
  const out = new Map<string, SchoolCard>()
  for (const doc of docs) {
    for (const work of doc.work) {
      if (work.kind !== 'course' || !work.ref || work.for) continue
      const card = cards(work.ref)
      if (!card) continue
      const key = card.ref.replace(/@\d+$/, '')
      const seen = out.get(key)
      if (seen) {
        if (!seen.classes.includes(doc.id)) seen.classes.push(doc.id)
      } else out.set(key, { card, classes: [doc.id] })
    }
  }
  return [...out.values()]
}

// ---- Two devices ----

function joinList<T extends { id: string; gone?: number }>(a: readonly T[], b: readonly T[], at: (item: T) => number): T[] {
  const out = new Map<string, T>()
  for (const item of [...a, ...b]) {
    const seen = out.get(item.id)
    if (!seen) {
      out.set(item.id, item)
      continue
    }
    const stamp = (x: T) => Math.max(at(x), x.gone ?? 0)
    out.set(item.id, stamp(item) > stamp(seen) ? item : seen)
  }
  return [...out.values()]
}

/** Joins two shelves entry by entry, so nothing either device did is dropped and nothing removed comes back. */
export function joinShelves(a: Shelf, b: Shelf): Shelf {
  const marks = { ...a.marks }
  for (const [key, mark] of Object.entries(b.marks)) if (!marks[key] || mark.at > marks[key]!.at) marks[key] = mark
  const views = { ...a.views }
  for (const [key, view] of Object.entries(b.views)) if (!views[key] || view.at > views[key]!.at) views[key] = view
  return {
    v: 1,
    schools: joinList(a.schools, b.schools, item => item.addedAt),
    classes: joinList(a.classes, b.classes, item => Math.max(item.addedAt, item.past?.at ?? 0)),
    pins: joinList(a.pins, b.pins, item => item.at),
    own: joinList(a.own, b.own, item => item.at),
    marks,
    views,
    seen: firstSeen(a.seen.classesArrived, b.seen.classesArrived),
  }
}

const firstSeen = (x?: number, y?: number): Shelf['seen'] =>
  x === undefined && y === undefined ? {} : { classesArrived: Math.min(x ?? Infinity, y ?? Infinity) }
