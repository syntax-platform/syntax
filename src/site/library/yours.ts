import type { SiteCourse, SiteExtensionRecord } from '../courses'
import { isMadeWithAi } from './aiLessons'
import { bundlesInLibrary } from '../community/bundles'
import type { ChoiceGroup } from './choices'
import { ORIGIN_LABELS, originOf, type LessonOrigin } from './lessonOrigin'
import { siteCourseToLibraryCourse } from './libraryData'
import {
  getAvailableSubjects,
  getCourseState,
  getVisibleStripStates,
  matchesSearch,
  sortLibraryCourses,
  STRIP_STATE_LABELS,
  type LibraryCourse,
  type LibraryOrder,
} from './libraryModel'
import type { LibraryFilters } from './useLibraryVisit'

export interface YourLesson {
  site: SiteCourse
  course: LibraryCourse
  origin: LessonOrigin
  madeWithAi: boolean
}

/**
 * Up to this many courses, one look takes them all in without needing search, filter or sort tools.
 * Sections still stack vertically so primary sections stay clearly above Not Started and Finished.
 */
export const FEW_COURSES = 6

/** From this many, a lesson added this week would be lost among the rest without a shelf of its own. */
const WORTH_A_SHELF = 10
const SHELF_LENGTH = 4
const NEW_FOR_MS = 7 * 86_400_000

/** The Library's sections when nothing is narrowed, in order. The first is drawn large. */
const GROUPS = [
  { state: 'in-progress', title: 'Continue' },
  { state: 'not-started', title: 'Not Started' },
  { state: 'finished', title: 'Finished' },
] as const

export function readYourLessons(
  courses: readonly SiteCourse[],
  records: readonly SiteExtensionRecord[],
): YourLesson[] {
  const recordById = new Map(records.map(record => [record.id, record]))
  return courses.map(site => ({
    site,
    course: siteCourseToLibraryCourse(site),
    origin: originOf(site, recordById.get(site.id)),
    madeWithAi: site.origin === 'madeWithAi' || isMadeWithAi(site.author),
  }))
}

function passes(lesson: YourLesson, filters: LibraryFilters, bundleIds: readonly string[] | null): boolean {
  if (filters.progress !== 'all' && getCourseState(lesson.course) !== filters.progress) return false
  if (filters.subject && lesson.course.subject !== filters.subject) return false
  if (filters.origin && lesson.origin !== filters.origin) return false
  return !bundleIds || bundleIds.includes(lesson.course.id)
}

export function arrangeYours(input: {
  lessons: readonly YourLesson[]
  filters: LibraryFilters
  query: string
  order: LibraryOrder
  now: number
  onChoose: (patch: Partial<LibraryFilters>) => void
}) {
  const { lessons, query, order, now, onChoose } = input
  const courses = lessons.map(lesson => lesson.course)
  const states = getVisibleStripStates(courses)
  const subjects = getAvailableSubjects(courses)
  const origins = ORIGIN_LABELS.filter(([origin]) => lessons.some(lesson => lesson.origin === origin))
  const bundles = bundlesInLibrary(new Set(courses.map(course => course.id)))

  // A filter whose choice is gone, such as the last Science lesson, no longer holds anything back.
  const chosen = input.filters
  const filters: LibraryFilters = {
    progress: states.includes(chosen.progress) ? chosen.progress : 'all',
    subject: chosen.subject && subjects.includes(chosen.subject) ? chosen.subject : null,
    // Kept while such lessons exist, even when they are all there is: Official Only is a switch, and a switch stays where it was put.
    origin: origins.some(([origin]) => origin === chosen.origin) ? chosen.origin : null,
    bundle: bundles.some(bundle => bundle.id === chosen.bundle) ? chosen.bundle : null,
  }
  const bundle = bundles.find(item => item.id === filters.bundle) ?? null
  const filterCount = [filters.progress !== 'all', filters.subject, filters.origin, filters.bundle].filter(Boolean).length

  const found = lessons.filter(lesson => matchesSearch(lesson.course, query))
  const countWith = (patch: Partial<LibraryFilters>, bundleIds = bundle?.courseIds ?? null) =>
    found.filter(lesson => passes(lesson, { ...filters, ...patch }, bundleIds)).length

  const toggle = <K extends 'subject' | 'origin' | 'bundle'>(key: K, value: LibraryFilters[K]) =>
    onChoose({ [key]: filters[key] === value ? null : value })

  // How far along is one more question in the Filter menu: the sections below already show it at a glance.
  const stages = states.filter(state => state !== 'all')
  const narrowings: ChoiceGroup[] = []
  if (stages.length > 1) {
    narrowings.push({
      key: 'progress',
      heading: 'Progress',
      active: filters.progress === 'all' ? null : filters.progress,
      items: stages.map(state => ({ key: state, label: STRIP_STATE_LABELS[state], count: countWith({ progress: state }) })),
      onPick: key => onChoose({ progress: filters.progress === key ? 'all' : (key as LibraryFilters['progress']) }),
    })
  }
  if (subjects.length > 1) {
    narrowings.push({
      key: 'subject',
      heading: 'Subject',
      active: filters.subject,
      items: subjects.map(subject => ({ key: subject, label: subject, count: countWith({ subject }) })),
      onPick: key => toggle('subject', key),
    })
  }
  if (origins.length > 1) {
    narrowings.push({
      key: 'origin',
      heading: 'From',
      active: filters.origin,
      items: origins.map(([origin, label]) => ({ key: origin, label, count: countWith({ origin }) })),
      onPick: key => toggle('origin', key as LessonOrigin),
    })
  }
  if (bundles.length > 0) {
    narrowings.push({
      key: 'bundle',
      heading: 'Bundles',
      active: filters.bundle,
      items: bundles.map(item => ({ key: item.id, label: item.name, count: countWith({}, item.courseIds) })),
      onPick: key => toggle('bundle', key),
    })
  }

  const kept = found.filter(lesson => passes(lesson, filters, bundle?.courseIds ?? null))
  const byId = new Map(kept.map(lesson => [lesson.course.id, lesson]))
  // A bundle is put in order by whoever made it.
  const ids = bundle ? bundle.courseIds : sortLibraryCourses(kept.map(lesson => lesson.course), order).map(course => course.id)
  const shown = ids.flatMap(id => byId.get(id) ?? [])

  // Looking at everything in the usual order, AI-made courses not yet opened sit first in Just Made, then Continue
  // (large, with Last Played marked), then Not Started and Finished. No course is duplicated across sections.
  const grouped = filterCount === 0 && !query.trim() && order === 'active'
  // Just Made holds only what has never been opened: the first open, anywhere, moves a course on at once.
  const isJustMadeAi = (lesson: YourLesson) =>
    lesson.madeWithAi && !lesson.course.hasOpenedLesson && now - lesson.course.addedAt < NEW_FOR_MS

  const justMade = grouped
    ? [...shown.filter(isJustMadeAi)].sort((a, b) => b.course.addedAt - a.course.addedAt)
    : []
  const justMadeIds = new Set(justMade.map(lesson => lesson.course.id))

  const groups: Array<{ state: 'just-made' | 'in-progress' | 'not-started' | 'finished'; title: string; lessons: YourLesson[] }> = grouped
    ? [
        ...(justMade.length > 0 ? [{ state: 'just-made' as const, title: 'Just Made', lessons: justMade }] : []),
        ...GROUPS.map(({ state, title }) => ({
          state,
          title,
          lessons: shown.filter(lesson => !justMadeIds.has(lesson.course.id) && getCourseState(lesson.course) === state),
        })).filter(group => group.lessons.length > 0),
      ]
    : []

  const activeLessons = grouped
    ? shown.filter(lesson => getCourseState(lesson.course) === 'in-progress')
    : []
  const lastPlayed = activeLessons.reduce<YourLesson | null>((best, current) => {
    if (!best) return current
    const currentAt = current.course.lastOpenedAt ?? 0
    const bestAt = best.course.lastOpenedAt ?? 0
    return currentAt > bestAt ? current : best
  }, null)
  const lastPlayedId = lastPlayed?.course.id ?? null

  const showShelf = !grouped && lessons.length >= WORTH_A_SHELF && filterCount === 0 && !query.trim() && order !== 'added'
  const recent = showShelf
    ? sortLibraryCourses(courses, 'added')
        .filter(course => now - course.addedAt < NEW_FOR_MS)
        .slice(0, SHELF_LENGTH)
        .flatMap(course => byId.get(course.id) ?? [])
    : []

  return { states, subjects, filters, narrowings, filterCount, bundle, shown, recent, groups, lastPlayedId }
}

export type LibraryGroup = ReturnType<typeof arrangeYours>['groups'][number]

/**
 * The sections laid into shelves, in order: neighbours share a shelf while their covers fit one row of `columns`, so a
 * short Not Started and Finished sit side by side instead of each taking the window's whole width. Of the ways to cut
 * the sections into shelves, the one with the fewest rows of covers wins, then the fewest shelves, then the most even.
 * The counts returned are what library.css needs to size every cover so the whole Library fits the window's height.
 */
/** Whether `a` comes before `b`, comparing in order. */
function before(a: readonly number[], b: readonly number[]): boolean {
  const at = a.findIndex((value, index) => value !== b[index])
  return at >= 0 && a[at]! < b[at]!
}

export function packShelves(groups: readonly LibraryGroup[], columns: number) {
  const size = (shelf: readonly LibraryGroup[]) => shelf.reduce((sum, group) => sum + group.lessons.length, 0)
  const rowsOf = (shelf: readonly LibraryGroup[]) =>
    shelf.length === 1 ? Math.ceil(shelf[0]!.lessons.length / columns) : 1
  let best: { shelves: LibraryGroup[][]; score: number[] } | null = null
  // At most four sections, so every way to cut them (eight) is tried.
  for (let cuts = 0; cuts < 2 ** Math.max(0, groups.length - 1); cuts++) {
    const shelves: LibraryGroup[][] = []
    groups.forEach((group, index) => {
      if (index === 0 || cuts & (1 << (index - 1))) shelves.push([group])
      else shelves.at(-1)!.push(group)
    })
    if (shelves.some(shelf => shelf.length > 1 && size(shelf) > columns)) continue
    const rows = shelves.reduce((sum, shelf) => sum + rowsOf(shelf), 0)
    const uneven = shelves.reduce((sum, shelf) => sum + (columns - Math.min(columns, size(shelf))) ** 2, 0)
    const score = [rows, shelves.length, uneven]
    if (!best || before(score, best.score)) {
      best = { shelves, score }
    }
  }
  const shelves = best?.shelves ?? []
  const coverRows = shelves.reduce((sum, shelf) => sum + rowsOf(shelf), 0)
  const widest = Math.max(1, ...shelves.map(shelf => shelf.length))
  return { shelves, coverRows, widest }
}
