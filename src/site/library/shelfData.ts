// What the second tab shows, in one object (build-1.md, 4): the shelf, the class and school copies, today, and every
// course the person has as a card. On a real device it is this device's; in the Dev demo it is a made-up person from
// sample.ts, kept in memory so nothing the demo does is saved.
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { useAccountMode } from '../account/accountState'
import { hasCourseObject } from '../course/pictures'
import { finishedLessonCount, toLocalDayKey, useSiteCourses, type SiteCourse } from '../courses'
import { logInfo, logWarn } from '../core/log'
import type { CourseArtKind, CourseCoverHue } from './libraryModel'
import type { ClassDoc, CourseCard, School, Shelf } from './shelf/model'
import { hasClasses, type CourseProgressView, type Facts } from './shelf/rules'
import { loadSample, sampleCourseId, type Sample } from './shelf/sample'
import { saveShelf, useDeviceShelf } from './shelf/store'

/** One course as a card anywhere on the second tab. */
export interface ShelfCourse {
  id: string
  name: string
  subject: string | null
  /** The line about it on its card: its own sentence, else its subject (look-1.md 3). */
  about: string | null
  hue: CourseCoverHue
  art: CourseArtKind
  /** Whether the course has its own see-through object picture (course/pictures.tsx). */
  object: boolean
  lessons: number
  finished: number
  opened: boolean
  addedAt: number
  lastOpenedAt: number | null
  /** A made-up course of the demo, with no lessons on this site. */
  placeholder?: boolean
  /** A school's course the person does not have yet: its card is sealed, with Add in place of the lock. */
  notYours?: boolean
  needsConnection?: boolean
}

export type CourseState = 'in-progress' | 'not-started' | 'finished'

export function courseState(course: Pick<ShelfCourse, 'lessons' | 'finished' | 'opened'>): CourseState {
  if (course.lessons > 0 && course.finished >= course.lessons) return 'finished'
  return course.finished > 0 || course.opened ? 'in-progress' : 'not-started'
}

export interface LibraryData {
  today: string
  shelf: Shelf
  classes: ReadonlyMap<string, ClassDoc>
  schools: ReadonlyMap<string, School>
  /** Every course the person has, by course id. */
  courses: ReadonlyMap<string, ShelfCourse>
  /** A school course's card, for one the person does not have. */
  cardOf: (ref: string) => CourseCard | undefined
  facts: Facts
  /** Saves the shelf. False when the browser refused; the caller tells the person. */
  save: (next: Shelf) => boolean
  /** False only while the demo's made-up people are still loading; nothing is decided from the data until then. */
  ready: boolean
  /** In the demo: who is shown, and who else can be. */
  demo: { person: string; people: { id: string; who: string }[] } | null
}

// ---- The demo's made-up people, in memory ----

const DEMO_PERSON_KEY = 'syntax-demo-person'

interface DemoState {
  sample: Sample | null
  person: string
  /** Each person's shelf as changed in this visit. */
  shelves: Map<string, Shelf>
  failed: boolean
}

function firstPerson(): string {
  try {
    return sessionStorage.getItem(DEMO_PERSON_KEY) ?? 'ana'
  } catch {
    return 'ana'
  }
}

let demo: DemoState = { sample: null, person: 'ana', shelves: new Map(), failed: false }
let demoLoading = false
const demoListeners = new Set<() => void>()

function setDemo(next: DemoState): void {
  demo = next
  for (const listener of demoListeners) listener()
}

function startDemoSample(): void {
  if (demo.sample || demoLoading || demo.failed) return
  demoLoading = true
  loadSample()
    .then(sample => setDemo({ ...demo, sample, person: sample.people.has(firstPerson()) ? firstPerson() : 'ana' }))
    .catch(error => {
      logWarn('library', 'library.demo_sample_failed', 'The demo classes did not load. The demo shows its courses only.', {
        reason: error instanceof Error ? error.message : String(error),
      })
      setDemo({ ...demo, failed: true })
    })
    .finally(() => {
      demoLoading = false
    })
}

/** Shows another made-up person in the demo (Ana, Ben, Cleo), starting from their sample shelf. */
export function chooseDemoPerson(person: string): void {
  if (!demo.sample?.people.has(person) || person === demo.person) return
  try {
    sessionStorage.setItem(DEMO_PERSON_KEY, person)
  } catch {
    // The choice then lasts only until reload.
  }
  logInfo('library', 'library.demo_person', `The demo now shows ${person}.`, { person })
  setDemo({ ...demo, person })
}

function subscribeDemo(listener: () => void): () => void {
  demoListeners.add(listener)
  return () => demoListeners.delete(listener)
}

const getDemo = () => demo

// ---- Courses as cards ----

function fromSiteCourse(course: SiteCourse): ShelfCourse {
  const finished = finishedLessonCount(course)
  return {
    id: course.id,
    name: course.name,
    subject: course.subject,
    about: course.doc.description?.trim() || course.subject,
    hue: course.cover.hue,
    art: course.cover.art,
    object: hasCourseObject(course.id),
    lessons: course.lessons.length,
    finished,
    opened: finished > 0 || course.progress.lastOpenedLessonId !== null || course.progress.lastOpenedAt !== null,
    addedAt: course.addedAt,
    lastOpenedAt: course.progress.lastOpenedAt,
    ...(course.needsConnection ? { needsConnection: true } : {}),
  }
}

const ARTS = new Set<string>(['slope', 'path', 'wave', 'dice', 'dots', 'gate', 'bars', 'tree', 'orbit', 'angle', 'arc', 'sort', 'pen', 'formula', 'letter'])

function demoCourses(sample: Sample, person: string, site: readonly SiteCourse[]): Map<string, ShelfCourse> {
  const who = sample.people.get(person)!
  const siteById = new Map(site.map(course => [course.id, course]))
  const added = new Map(who.own.map(item => [item.id, item.addedAt]))
  const out = new Map<string, ShelfCourse>()
  for (const card of sample.cards.values()) {
    const id = sampleCourseId(card.ref)
    const seen = who.progress.get(id)
    const real = siteById.get(id)
    out.set(id, {
      id,
      name: card.name,
      subject: card.subject,
      about: card.about ?? card.subject,
      hue: card.colour,
      art: (ARTS.has(card.picture) ? card.picture : 'letter') as CourseArtKind,
      object: hasCourseObject(id),
      lessons: card.lessons,
      finished: Math.min(seen?.finished ?? 0, card.lessons),
      opened: seen !== undefined,
      addedAt: added.get(id) ?? Date.parse(`${card.updated}T09:00:00Z`),
      lastOpenedAt: seen?.openedAt ?? null,
      ...(real ? {} : { placeholder: true }),
    })
  }
  return out
}

function factsFrom(
  today: string,
  classes: ReadonlyMap<string, ClassDoc>,
  schools: ReadonlyMap<string, School>,
  courses: ReadonlyMap<string, ShelfCourse>,
  own: Facts['own'],
): Facts {
  const progress = (id: string): CourseProgressView | undefined => {
    const course = courses.get(id)
    return course && { lessons: course.lessons, finished: course.finished, opened: course.opened }
  }
  return {
    today,
    classes,
    schools,
    own,
    known: [...courses.keys()],
    progress,
    // Published courses (`course:<server id>@n`) reach a device with Piece 2; until then only Syntax's own resolve.
    courseOf: ref => {
      const id = ref.startsWith('syntax:') ? ref.slice('syntax:'.length) : undefined
      return id && courses.has(id) ? id : undefined
    },
  }
}

type DataBase = Pick<LibraryData, 'today' | 'classes' | 'schools' | 'courses' | 'facts' | 'cardOf'>

/** What the demo shows for one made-up person, without their shelf. Pure, so the faces are tested on it. */
export function sampleBase(sample: Sample, person: string, site: readonly SiteCourse[]): DataBase {
  const courses = demoCourses(sample, person, site)
  const own = sample.people.get(person)!.own
  const facts = factsFrom(sample.today, sample.classes, sample.schools, courses, own)
  // In the demo a reference resolves when the sample knows it.
  facts.courseOf = ref => (sample.cards.has(ref) ? sampleCourseId(ref) : undefined)
  return { today: sample.today, classes: sample.classes, schools: sample.schools, courses, facts, cardOf: ref => sample.cards.get(ref) }
}

/** Everything the second tab shows. */
export function useLibraryData(options?: { samples?: boolean }): LibraryData {
  const mode = useAccountMode()
  const inDemo = mode === 'demo'
  const device = useDeviceShelf()
  const demoNow = useSyncExternalStore(subscribeDemo, getDemo, getDemo)
  const { courses: siteCourses } = useSiteCourses({ samples: options?.samples })

  useEffect(() => {
    if (inDemo) startDemoSample()
  }, [inDemo])

  const sample = inDemo ? demoNow.sample : null
  const person = demoNow.person
  const demoShelf = sample ? (demoNow.shelves.get(person) ?? sample.people.get(person)!.shelf) : null

  const base = useMemo((): DataBase => {
    if (sample) return sampleBase(sample, person, siteCourses)
    const courses = new Map(siteCourses.map(course => [course.id, fromSiteCourse(course)]))
    const own = siteCourses.map(course => ({ id: course.id, addedAt: course.addedAt }))
    const today = toLocalDayKey()
    return {
      today,
      classes: device.classes,
      schools: device.schools,
      courses,
      facts: factsFrom(today, device.classes, device.schools, courses, own),
      cardOf: () => undefined,
    }
  }, [sample, person, siteCourses, device.classes, device.schools])

  const save = useCallback(
    (next: Shelf) => {
      if (!sample) return saveShelf(next)
      const shelves = new Map(demo.shelves)
      shelves.set(demo.person, next)
      setDemo({ ...demo, shelves })
      return true
    },
    [sample],
  )

  return useMemo(
    () => ({
      ...base,
      shelf: demoShelf ?? device.shelf,
      ready: !inDemo || sample !== null || demoNow.failed,
      save,
      demo: sample
        ? { person, people: [...sample.people].map(([id, value]) => ({ id, who: value.who })) }
        : null,
    }),
    [base, demoShelf, device.shelf, save, sample, person, inDemo, demoNow.failed],
  )
}

/** The second tab's word: Classes once there is any class (piece-1-library.md, 3). Cheap enough for the bar. */
export function useHasClasses(): boolean {
  const inDemo = useAccountMode() === 'demo'
  const device = useDeviceShelf()
  const demoNow = useSyncExternalStore(subscribeDemo, getDemo, getDemo)
  useEffect(() => {
    if (inDemo) startDemoSample()
  }, [inDemo])
  if (inDemo && demoNow.sample) {
    return hasClasses(demoNow.shelves.get(demoNow.person) ?? demoNow.sample.people.get(demoNow.person)!.shelf)
  }
  return hasClasses(inDemo ? { ...device.shelf, classes: [] } : device.shelf)
}

