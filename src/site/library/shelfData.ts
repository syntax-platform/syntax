// What the Library tab shows, in one object: the shelf, the class and school copies, today,
// and every course the person has. On a real device it reads this device's shelf; in the Dev
// demo it loads the made-up people from sample.ts in memory so nothing the demo does is saved.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useAccountMode } from '../account/accountState'
import { hasCourseObject } from '../course/pictures'
import { finishedLessonCount, toLocalDayKey, useSiteCourses, type SiteCourse } from '../courses'
import { logInfo, logWarn } from '../core/log'
import type { CourseArtKind, CourseCoverHue } from './libraryModel'
import { emptyShelf, type ClassDoc, type CourseCard, type School, type Shelf } from './shelf/model'
import { hasClasses, type CourseProgressView, type Facts } from './shelf/rules'
import { loadSample, sampleCourseId, type Sample } from './shelf/sample'
import { saveClassCopies, saveSchoolCopies, saveShelf, useDeviceShelf } from './shelf/store'

/** One course as a tile anywhere in Library and Classes. */
export interface ShelfCourse {
  id: string
  name: string
  subject: string | null
  hue: CourseCoverHue
  art: CourseArtKind
  object: boolean
  lessons: number
  finished: number
  opened: boolean
  addedAt: number
  lastOpenedAt: number | null
  placeholder?: boolean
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
  /** Directory of schools and classes available to join in Add a Class. */
  directorySchools: ReadonlyMap<string, School>
  directoryClasses: ReadonlyMap<string, ClassDoc>
  courses: ReadonlyMap<string, ShelfCourse>
  cardOf: (ref: string) => CourseCard | undefined
  facts: Facts
  save: (next: Shelf) => boolean
  saveSchoolSelection: (school: School, selectedClassIds: readonly string[]) => boolean
  ready: boolean
  demo: { person: string; people: { id: string; who: string }[] } | null
}

// ---- The demo's made-up people, in memory ----

const DEMO_PERSON_KEY = 'syntax-demo-person'

interface DemoState {
  sample: Sample | null
  person: string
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

export function ensureSampleLoaded(): void {
  if (demo.sample || demoLoading || demo.failed) return
  demoLoading = true
  loadSample()
    .then(sample => {
      const requested = firstPerson()
      const person =
        requested === 'empty' || sample.people.has(requested) ? requested : 'ana'
      setDemo({ ...demo, sample, person })
    })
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

/** Shows another made-up person in the demo (ana, cleo, empty). */
export function chooseDemoPerson(person: string): void {
  if (person !== 'empty' && !demo.sample?.people.has(person)) return
  if (person === demo.person) return
  try {
    sessionStorage.setItem(DEMO_PERSON_KEY, person)
  } catch {
    // Lasts only until reload if sessionStorage is unavailable.
  }
  logInfo('library', 'library.demo_person', `The demo now shows ${person}.`, { person })
  setDemo({ ...demo, person })
}

/** Test helper to reset in-memory demo shelf state cleanly between tests. */
export function resetLibraryDemoForTest(): void {
  demo = { sample: null, person: 'ana', shelves: new Map(), failed: false }
  demoLoading = false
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
  if (person === 'empty') return new Map()
  const who = sample.people.get(person)
  if (!who) return new Map()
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
    courseOf: ref => {
      const id = ref.startsWith('syntax:') ? ref.slice('syntax:'.length) : undefined
      return id && courses.has(id) ? id : undefined
    },
  }
}

type DataBase = Pick<LibraryData, 'today' | 'classes' | 'schools' | 'courses' | 'facts' | 'cardOf'>

export function sampleBase(sample: Sample, person: string, site: readonly SiteCourse[]): DataBase {
  const courses = demoCourses(sample, person, site)
  const own = person === 'empty' ? [] : (sample.people.get(person)?.own ?? [])
  const facts = factsFrom(sample.today, sample.classes, sample.schools, courses, own)
  facts.courseOf = ref => (sample.cards.has(ref) ? sampleCourseId(ref) : undefined)
  return {
    today: sample.today,
    classes: sample.classes,
    schools: sample.schools,
    courses,
    facts,
    cardOf: ref => sample.cards.get(ref),
  }
}

export function useLibraryData(options?: { samples?: boolean; loadDirectory?: boolean }): LibraryData {
  const mode = useAccountMode()
  const inDemo = mode === 'demo'
  const device = useDeviceShelf()
  const demoNow = useSyncExternalStore(subscribeDemo, getDemo, getDemo)
  const { courses: siteCourses } = useSiteCourses({ samples: options?.samples })
  const [directoryRequested, setDirectoryRequested] = useState(Boolean(options?.loadDirectory))

  useEffect(() => {
    if (options?.loadDirectory) setDirectoryRequested(true)
  }, [options?.loadDirectory])

  useEffect(() => {
    if (inDemo || directoryRequested) ensureSampleLoaded()
  }, [inDemo, directoryRequested])

  const sample = inDemo ? demoNow.sample : null
  const person = demoNow.person
  const demoShelf = sample
    ? (demoNow.shelves.get(person) ??
      (person === 'empty' ? emptyShelf() : sample.people.get(person)?.shelf ?? emptyShelf()))
    : null

  const base = useMemo((): DataBase => {
    if (sample) return sampleBase(sample, person, siteCourses)
    const courses = new Map(siteCourses.map(course => [course.id, fromSiteCourse(course)]))
    const own = siteCourses.map(course => ({ id: course.id, addedAt: course.addedAt }))
    const today = toLocalDayKey()
    const mergedSchools = new Map(device.schools)
    const mergedClasses = new Map(device.classes)
    if (demoNow.sample) {
      for (const [id, school] of demoNow.sample.schools) {
        if (!mergedSchools.has(id)) mergedSchools.set(id, school)
      }
      for (const [id, doc] of demoNow.sample.classes) {
        if (!mergedClasses.has(id)) mergedClasses.set(id, doc)
      }
      for (const card of demoNow.sample.cards.values()) {
        const id = sampleCourseId(card.ref)
        if (!courses.has(id)) {
          courses.set(id, {
            id,
            name: card.name,
            subject: card.subject,
            hue: card.colour,
            art: (ARTS.has(card.picture) ? card.picture : 'letter') as CourseArtKind,
            object: hasCourseObject(id),
            lessons: card.lessons,
            finished: 0,
            opened: false,
            addedAt: Date.parse(`${card.updated}T09:00:00Z`),
            lastOpenedAt: null,
            placeholder: card.placeholder,
          })
        }
      }
    }
    const facts = factsFrom(today, mergedClasses, mergedSchools, courses, own)
    if (demoNow.sample) {
      const sampleCards = demoNow.sample.cards
      facts.courseOf = ref => {
        if (ref.startsWith('syntax:')) return ref.slice('syntax:'.length)
        return sampleCards.has(ref) ? sampleCourseId(ref) : undefined
      }
    }
    return {
      today,
      classes: mergedClasses,
      schools: mergedSchools,
      courses,
      facts,
      cardOf: ref => demoNow.sample?.cards.get(ref),
    }
  }, [sample, person, siteCourses, device.classes, device.schools, demoNow.sample])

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

  const currentShelf = demoShelf ?? device.shelf

  const saveSchoolSelection = useCallback(
    (school: School, selectedClassIds: readonly string[]) => {
      const now = Date.now()
      const selectedSet = new Set(selectedClassIds)
      const schoolClassIds = new Set(school.classes.map(c => c.class))

      // Ensure school is on shelf (unless every class of this school was unticked and none existed)
      const existingSchoolIdx = currentShelf.schools.findIndex(s => s.id === school.id)
      const nextSchools = [...currentShelf.schools]
      if (selectedSet.size > 0) {
        if (existingSchoolIdx >= 0) {
          nextSchools[existingSchoolIdx] = {
            ...nextSchools[existingSchoolIdx]!,
            gone: undefined,
          }
        } else {
          nextSchools.push({ id: school.id, addedAt: now })
        }
      }

      // Update classes for this school: add newly ticked, revive gone ones, mark unticked as gone
      const nextClasses = currentShelf.classes.map(entry => {
        if (entry.school !== school.id || !schoolClassIds.has(entry.id)) return entry
        if (selectedSet.has(entry.id)) {
          return { ...entry, gone: undefined, past: undefined }
        }
        return entry.gone === undefined ? { ...entry, gone: now } : entry
      })

      const presentIds = new Set(nextClasses.map(entry => entry.id))
      for (const id of selectedSet) {
        if (!presentIds.has(id)) {
          nextClasses.push({
            id,
            school: school.id,
            release: 1,
            addedAt: now,
          })
        }
      }

      if (!sample) {
        saveSchoolCopies([school])
        const docsToSave: ClassDoc[] = []
        for (const id of selectedSet) {
          const doc = base.classes.get(id)
          if (doc) docsToSave.push(doc)
        }
        if (docsToSave.length > 0) saveClassCopies(docsToSave)
      }

      return save({
        ...currentShelf,
        schools: nextSchools,
        classes: nextClasses,
      })
    },
    [currentShelf, sample, base.classes, save],
  )

  const directorySchools = demoNow.sample?.schools ?? base.schools
  const directoryClasses = demoNow.sample?.classes ?? base.classes

  return useMemo(
    () => ({
      ...base,
      directorySchools,
      directoryClasses,
      shelf: currentShelf,
      ready: !inDemo || sample !== null || demoNow.failed,
      save,
      saveSchoolSelection,
      demo: sample
        ? {
            person,
            people: [
              { id: 'ana', who: 'Ana (3 Schools)' },
              { id: 'cleo', who: 'Cleo (Courses Only)' },
              { id: 'empty', who: 'New Account (Empty)' },
            ],
          }
        : null,
    }),
    [
      base,
      directorySchools,
      directoryClasses,
      currentShelf,
      save,
      saveSchoolSelection,
      sample,
      person,
      inDemo,
      demoNow.failed,
    ],
  )
}

export function useHasClasses(): boolean {
  const inDemo = useAccountMode() === 'demo'
  const device = useDeviceShelf()
  const demoNow = useSyncExternalStore(subscribeDemo, getDemo, getDemo)
  useEffect(() => {
    if (inDemo) ensureSampleLoaded()
  }, [inDemo])
  if (inDemo && demoNow.sample) {
    if (demoNow.person === 'empty') return false
    const shelf = demoNow.shelves.get(demoNow.person) ?? demoNow.sample.people.get(demoNow.person)?.shelf
    return shelf ? hasClasses(shelf) : false
  }
  return hasClasses(inDemo ? { ...device.shelf, classes: [] } : device.shelf)
}
