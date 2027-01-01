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
/** How many new courses may stand in Up Next, so a day of making many never hides the ones you were in. */
const NEW_UP_NEXT = 3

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

export interface LibraryGroup {
  id: string
  title: string
  lessons: YourLesson[]
}

/** Where you are with each course is the one way they are put in order: the one you were in, what is new, and the others begun; then the rest. */
function byProgress(lessons: readonly YourLesson[], lastPlayedId: string | null): LibraryGroup[] {
  const begun = lessons.filter(({ course }) => getCourseState(course) === 'in-progress')
  const fresh = lessons.filter(lesson => lesson.fresh).sort((a, b) => b.course.addedAt - a.course.addedAt).slice(0, NEW_UP_NEXT)
  const isLast = (lesson: YourLesson) => lesson.course.id === lastPlayedId
  const next = [...begun.filter(isLast), ...fresh, ...begun.filter(lesson => !isLast(lesson))]
  const rest = lessons.filter(lesson => !next.includes(lesson))
  const finished = rest.filter(({ course }) => getCourseState(course) === 'finished')
  const groups = [
    { id: 'next', title: 'Up Next', lessons: next },
    { id: 'not-started', title: 'Not Started', lessons: rest.filter(lesson => !finished.includes(lesson)) },
    { id: 'finished', title: 'Finished', lessons: finished },
  ].filter(group => group.lessons.length > 0)
  return groups.length === 1 ? [{ ...groups[0]!, title: 'Your Courses' }] : groups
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
  onChoose: (patch: Partial<LibraryFilters>) => void
}) {
  const { lessons, query, order, onChoose } = input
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
  /** What the Filter menu holds back. The type is chosen in sight, over the list. */
  const filterCount = [filters.progress !== 'all', filters.level, filters.origin, filters.bundle].filter(Boolean).length

  const found = lessons.filter(lesson => courseHas(lesson.site, query))
  const countWith = (patch: Partial<LibraryFilters>, bundleIds = bundle?.courseIds ?? null) =>
    found.filter(lesson => passes(lesson, { ...filters, ...patch }, bundleIds)).length

  const toggle = <K extends 'level' | 'origin' | 'bundle'>(key: K, value: LibraryFilters[K]) =>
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

  const activeLessons = lessons.filter(lesson => getCourseState(lesson.course) === 'in-progress' && !lesson.course.disabled)
  const lastPlayed = activeLessons.reduce<YourLesson | null>((best, current) => {
    if (!best) return current
    const currentAt = current.course.lastOpenedAt ?? 0
    const bestAt = best.course.lastOpenedAt ?? 0
    return currentAt > bestAt ? current : best
  }, null)
  const lastPlayedId = lastPlayed?.course.id ?? null
  const groups = filterCount === 0 && !query.trim() && order === 'active' ? byProgress(shown, lastPlayedId) : []

  // In the order they always stand in, so one is found where it was.
  const place = (type: string) => (SUBJECT_SHELVES as readonly string[]).indexOf(type) >>> 0
  const types = subjects.length > 1 ? [...subjects].sort((a, b) => place(a) - place(b) || a.localeCompare(b)) : []

  return { states, types, filters, narrowings, filterCount, bundle, shown, groups, lastPlayedId }
}
