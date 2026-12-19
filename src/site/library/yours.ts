import type { SiteCourse, SiteExtensionRecord } from '../courses'
import type { StudentState } from '../v3/studentStore'
import { isMadeWithAi } from './aiLessons'
import { bundlesInLibrary } from './bundles'
import type { FilterGroup } from './FilterGroups'
import { classLessonIds, ORIGIN_LABELS, originOf, type LessonOrigin } from './lessonOrigin'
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
import { NO_FILTERS, type LibraryFilters } from './useLibraryVisit'

export interface YourLesson {
  site: SiteCourse
  course: LibraryCourse
  origin: LessonOrigin
  madeWithAi: boolean
}

/** From this many, a lesson added this week would be lost among the rest without a shelf of its own. */
const WORTH_A_SHELF = 10
const SHELF_LENGTH = 4
const NEW_FOR_MS = 7 * 86_400_000

export function readYourLessons(
  courses: readonly SiteCourse[],
  records: readonly SiteExtensionRecord[],
  student: StudentState,
): YourLesson[] {
  const recordById = new Map(records.map(record => [record.id, record]))
  const fromClasses = classLessonIds(student)
  return courses.map(site => ({
    site,
    course: siteCourseToLibraryCourse(site),
    origin: originOf(site, recordById.get(site.id), fromClasses),
    madeWithAi: isMadeWithAi(site.author),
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
    origin: origins.length > 1 && origins.some(([origin]) => origin === chosen.origin) ? chosen.origin : null,
    bundle: bundles.some(bundle => bundle.id === chosen.bundle) ? chosen.bundle : null,
    maker: null,
  }
  const bundle = bundles.find(item => item.id === filters.bundle) ?? null
  const filterCount = [filters.progress !== 'all', filters.subject, filters.origin, filters.bundle].filter(Boolean).length

  const found = lessons.filter(lesson => matchesSearch(lesson.course, query))
  const countWith = (patch: Partial<LibraryFilters>, bundleIds = bundle?.courseIds ?? null) =>
    found.filter(lesson => passes(lesson, { ...filters, ...patch }, bundleIds)).length

  const toggle = <K extends 'subject' | 'origin' | 'bundle'>(key: K, value: LibraryFilters[K]) =>
    onChoose({ [key]: filters[key] === value ? null : value })

  const groups: FilterGroup[] = []
  {
    groups.push({
      key: 'progress',
      active: filterCount === 0 ? 'all' : filters.progress === 'all' ? null : filters.progress,
      items: states.map(state => ({
        key: state,
        label: state === 'all' ? 'All Lessons' : STRIP_STATE_LABELS[state],
        count: state === 'all' ? found.length : countWith({ progress: state }),
      })),
      onPick: key =>
        onChoose(key === 'all'
          ? NO_FILTERS
          : { progress: key === filters.progress ? 'all' : (key as LibraryFilters['progress']) }),
    })
    if (subjects.length > 1) {
      groups.push({
        key: 'subject',
        heading: 'Subject',
        active: filters.subject,
        items: subjects.map(subject => ({ key: subject, label: subject, count: countWith({ subject }) })),
        onPick: key => toggle('subject', key),
      })
    }
    if (origins.length > 1) {
      groups.push({
        key: 'origin',
        heading: 'From',
        active: filters.origin,
        items: origins.map(([origin, label]) => ({ key: origin, label, count: countWith({ origin }) })),
        onPick: key => toggle('origin', key as LessonOrigin),
      })
    }
    if (bundles.length > 0) {
      groups.push({
        key: 'bundle',
        heading: 'Bundles',
        active: filters.bundle,
        items: bundles.map(item => ({ key: item.id, label: item.name, count: countWith({}, item.courseIds) })),
        onPick: key => toggle('bundle', key),
      })
    }
  }

  const kept = found.filter(lesson => passes(lesson, filters, bundle?.courseIds ?? null))
  const byId = new Map(kept.map(lesson => [lesson.course.id, lesson]))
  // A bundle is put in order by whoever made it.
  const ids = bundle ? bundle.courseIds : sortLibraryCourses(kept.map(lesson => lesson.course), order).map(course => course.id)
  const shown = ids.flatMap(id => byId.get(id) ?? [])

  const showShelf = lessons.length >= WORTH_A_SHELF && filterCount === 0 && !query.trim() && order !== 'added'
  const recent = showShelf
    ? sortLibraryCourses(courses, 'added')
        .filter(course => now - course.addedAt < NEW_FOR_MS)
        .slice(0, SHELF_LENGTH)
        .flatMap(course => byId.get(course.id) ?? [])
    : []

  return { states, subjects, filters, groups, filterCount, bundle, shown, recent }
}
