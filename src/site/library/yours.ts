import { LEVEL_NAMES, SUBJECT_SHELVES, typeOf } from '@syntax-platform/course'
import type { SiteCourse, SavedCourse } from '../courses'
import { isMadeWithAi } from './aiLessons'
import { courseHas } from '../search/find'
import { bundlesInLibrary } from '../courses/bundles'
import type { ChoiceGroup } from './choices'
import { ORIGIN_LABELS, originOf, type LessonOrigin } from './lessonOrigin'
import { siteCourseToLibraryCourse } from './libraryData'
import {
  getAvailableSubjects,
  getCourseState,
  getVisibleStripStates,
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
  /** Here since today and not opened yet. */
  fresh: boolean
}

const DAY_MS = 86_400_000
/** Added this lately and never opened, a course says New. */
const NEW_FOR_MS = DAY_MS
/** Added this lately, a course nobody has opened may still stand in Recent. */
const LATELY_MS = 7 * DAY_MS

/** Up to this many courses are one list that fits the eye. More are put in groups. */
const ONE_LIST = 8
const RECENT = 5
/** Of those, how many may be courses not opened yet, so a day of making many never hides the one you were in. */
const RECENT_UNOPENED = 3

export function readYourLessons(
  courses: readonly SiteCourse[],
  records: readonly SavedCourse[],
  now = Date.now(),
): YourLesson[] {
  const recordById = new Map(records.map(record => [record.id, record]))
  return courses.map(site => {
    const course = siteCourseToLibraryCourse(site)
    return {
      site,
      course,
      origin: originOf(site, recordById.get(site.id)),
      madeWithAi: site.origin === 'madeWithAi' || isMadeWithAi(site.author),
      fresh: !course.hasOpenedLesson && now - course.addedAt < NEW_FOR_MS,
    }
  })
}

/** What you would look for first: what is new, then what you were in, the last one first. Finished courses are not. */
function recentOf(lessons: readonly YourLesson[], now: number): YourLesson[] {
  const unopened = lessons
    .filter(({ course }) => !course.hasOpenedLesson && now - course.addedAt < LATELY_MS)
    .sort((a, b) => b.course.addedAt - a.course.addedAt)
    .slice(0, RECENT_UNOPENED)
  const started = lessons.filter(({ course }) => getCourseState(course) === 'in-progress')
  const at = ({ course }: YourLesson) => course.lastOpenedAt ?? course.addedAt
  return [...unopened, ...started].sort((a, b) => Number(b.fresh) - Number(a.fresh) || at(b) - at(a)).slice(0, RECENT)
}

export interface LibraryGroup {
  id: string
  title: string
  lessons: YourLesson[]
}

/** The types in the order they always stand in, so one is found where it was. One course is no group: those stand together. */
function byType(lessons: readonly YourLesson[]): LibraryGroup[] {
  const types = new Map<string, YourLesson[]>()
  for (const lesson of lessons) {
    const type = typeOf(lesson.course.subject) ?? ''
    types.set(type, [...(types.get(type) ?? []), lesson])
  }
  const place = (type: string) => (SUBJECT_SHELVES as readonly string[]).indexOf(type) >>> 0
  const groups = [...types]
    .filter(([type, inside]) => type && inside.length > 1)
    .sort(([a], [b]) => place(a) - place(b) || a.localeCompare(b))
    .map(([type, inside]) => ({ id: `type-${type.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, title: type, lessons: inside }))
  const grouped = new Set(groups.flatMap(group => group.lessons))
  const rest = lessons.filter(lesson => !grouped.has(lesson))
  return rest.length > 0 ? [...groups, { id: 'rest', title: groups.length > 0 ? 'More' : 'Your Courses', lessons: rest }] : groups
}

function passes(lesson: YourLesson, filters: LibraryFilters, bundleIds: readonly string[] | null): boolean {
  if (filters.progress !== 'all' && getCourseState(lesson.course) !== filters.progress) return false
  if (filters.subject && typeOf(lesson.course.subject) !== filters.subject) return false
  if (filters.level && lesson.site.level !== filters.level) return false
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
  const levels = Object.values(LEVEL_NAMES).filter(level => lessons.some(lesson => lesson.site.level === level))
  const origins = ORIGIN_LABELS.filter(([origin]) => lessons.some(lesson => lesson.origin === origin))
  const bundles = bundlesInLibrary(new Set(courses.map(course => course.id)))

  // A filter whose choice is gone, such as the last Science lesson, no longer holds anything back.
  const chosen = input.filters
  const filters: LibraryFilters = {
    progress: states.includes(chosen.progress) ? chosen.progress : 'all',
    subject: chosen.subject && subjects.includes(chosen.subject) ? chosen.subject : null,
    level: levels.some(level => level === chosen.level) ? chosen.level : null,
    // Kept while such lessons exist, even when they are all there is: Official Only is a switch, and a switch stays where it was put.
    origin: origins.some(([origin]) => origin === chosen.origin) ? chosen.origin : null,
    bundle: bundles.some(bundle => bundle.id === chosen.bundle) ? chosen.bundle : null,
  }
  const bundle = bundles.find(item => item.id === filters.bundle) ?? null
  const filterCount = [filters.progress !== 'all', filters.subject, filters.level, filters.origin, filters.bundle].filter(Boolean).length

  const found = lessons.filter(lesson => courseHas(lesson.site, query))
  const countWith = (patch: Partial<LibraryFilters>, bundleIds = bundle?.courseIds ?? null) =>
    found.filter(lesson => passes(lesson, { ...filters, ...patch }, bundleIds)).length

  const toggle = <K extends 'subject' | 'level' | 'origin' | 'bundle'>(key: K, value: LibraryFilters[K]) =>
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
      heading: 'Type',
      active: filters.subject,
      items: subjects.map(subject => ({ key: subject, label: subject, count: countWith({ subject }) })),
      onPick: key => toggle('subject', key),
    })
  }
  if (levels.length > 1) {
    narrowings.push({
      key: 'level',
      heading: 'Level',
      active: filters.level,
      items: levels.map(level => ({ key: level, label: level, count: countWith({ level }) })),
      onPick: key => toggle('level', key),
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

  // Everything, in the usual order: a few stand as one list, with what is new first. Many are Recent and then their types.
  const grouped = filterCount === 0 && !query.trim() && order === 'active'
  const recent = grouped ? recentOf(shown, now) : []
  const rest = shown.filter(lesson => !recent.includes(lesson))
  const groups: LibraryGroup[] = !grouped || shown.length === 0
    ? []
    : shown.length <= ONE_LIST
      ? [{ id: 'all', title: 'Your Courses', lessons: [...recent, ...rest] }]
      : [...(recent.length > 0 ? [{ id: 'recent', title: 'Recent', lessons: recent }] : []), ...byType(rest)]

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

  return { states, subjects, filters, narrowings, filterCount, bundle, shown, groups, lastPlayedId }
}
