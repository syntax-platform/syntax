export type CourseProgressState = 'in-progress' | 'not-started' | 'finished'

export type LibraryStripState = 'all' | CourseProgressState

export type LibraryOrder = 'active' | 'recent' | 'name'

/** One choice on the Library strip: a progress state, or `subject:<name>`. */
export type LibraryStripKey = LibraryStripState | `subject:${string}`

export type CourseCoverHue =
  | 'blue'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'green'
  | 'teal'
  | 'indigo'
  | 'emerald'
  | 'sky'
  | 'orange'
  | 'coral'
  | 'plum'
  | 'neutral'

export type CourseArtKind =
  | 'slope'
  | 'path'
  | 'wave'
  | 'dice'
  | 'dots'
  | 'gate'
  | 'bars'
  | 'tree'
  | 'orbit'
  | 'angle'
  | 'arc'
  | 'sort'
  | 'pen'
  | 'formula'
  | 'letter'

export interface LibraryCourse {
  id: string
  name: string
  subject: string | null
  author: string
  completedLessons: number
  totalLessons: number
  hasOpenedLesson: boolean
  lastOpenedAt: number | null
  addedAt: number
  finishedAt: number | null
  hue: CourseCoverHue
  art: CourseArtKind
  disabled?: boolean
  needsConnection?: boolean
  loadFailed?: boolean
}

export const LIBRARY_ORDER_STORAGE_KEY = 'syntax.library.order.v1'

export const STRIP_STATE_LABELS: Record<LibraryStripState, string> = {
  all: 'All',
  'in-progress': 'In Progress',
  'not-started': 'Not Started',
  finished: 'Finished',
}

const SUBJECT_KEY_PREFIX = 'subject:'

export function subjectStripKey(subject: string): LibraryStripKey {
  return `${SUBJECT_KEY_PREFIX}${subject}`
}

/** The subject a strip key names, or null when the key is a progress state. */
export function subjectFromStripKey(key: LibraryStripKey): string | null {
  return key.startsWith(SUBJECT_KEY_PREFIX) ? key.slice(SUBJECT_KEY_PREFIX.length) : null
}

export function stripKeyLabel(key: LibraryStripKey): string {
  return subjectFromStripKey(key) ?? STRIP_STATE_LABELS[key as LibraryStripState]
}

/** The marked strip choice: a chosen subject wins, since choosing one shows all of it. */
export function activeStripKey(state: LibraryStripState, subject: string | null): LibraryStripKey {
  return subject ? subjectStripKey(subject) : state
}

export const ORDER_OPTIONS: ReadonlyArray<{ id: LibraryOrder; label: string }> = [
  { id: 'active', label: 'In progress first' },
  { id: 'recent', label: 'Recently opened' },
  { id: 'name', label: 'Name' },
]

export function getCourseState(course: LibraryCourse): CourseProgressState {
  if (course.totalLessons > 0 && course.completedLessons >= course.totalLessons) {
    return 'finished'
  }
  if (course.completedLessons > 0 || course.hasOpenedLesson) {
    return 'in-progress'
  }
  return 'not-started'
}

export function getVisibleStripStates(courses: readonly LibraryCourse[]): LibraryStripState[] {
  const total = courses.length
  const counts: Record<CourseProgressState, number> = {
    'in-progress': 0,
    'not-started': 0,
    finished: 0,
  }

  for (const course of courses) {
    counts[getCourseState(course)] += 1
  }

  const states: LibraryStripState[] = ['all']
  const ordered: CourseProgressState[] = ['in-progress', 'not-started', 'finished']
  for (const state of ordered) {
    const count = counts[state]
    if (count > 0 && count < total) {
      states.push(state)
    }
  }
  return states
}

export function getAvailableSubjects(courses: readonly LibraryCourse[]): string[] {
  const unique = new Set<string>()
  for (const course of courses) {
    const trimmed = course.subject?.trim()
    if (trimmed) {
      unique.add(trimmed)
    }
  }
  if (unique.size < 2) {
    return []
  }
  return [...unique].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function matchesSearch(course: LibraryCourse, rawQuery: string): boolean {
  const query = normalizeSearchText(rawQuery)
  if (!query) return true
  if (normalizeSearchText(course.name).includes(query)) return true
  if (course.subject && normalizeSearchText(course.subject).includes(query)) return true
  if (course.author && normalizeSearchText(course.author).includes(query)) return true
  return false
}

const ACTIVE_RANK: Record<CourseProgressState, number> = {
  'in-progress': 0,
  'not-started': 1,
  finished: 2,
}

export function sortLibraryCourses(
  courses: readonly LibraryCourse[],
  order: LibraryOrder,
): LibraryCourse[] {
  const list = [...courses]

  if (order === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    return list
  }

  if (order === 'recent') {
    list.sort((a, b) => {
      const aOpened = a.lastOpenedAt !== null
      const bOpened = b.lastOpenedAt !== null
      if (aOpened !== bOpened) return aOpened ? -1 : 1
      if (aOpened && bOpened && a.lastOpenedAt !== b.lastOpenedAt) {
        return (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0)
      }
      if (a.addedAt !== b.addedAt) return b.addedAt - a.addedAt
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    })
    return list
  }

  // Default: 'active' (in progress most recently opened, not started most recently added, finished most recently finished)
  list.sort((a, b) => {
    const stateA = getCourseState(a)
    const stateB = getCourseState(b)
    if (ACTIVE_RANK[stateA] !== ACTIVE_RANK[stateB]) {
      return ACTIVE_RANK[stateA] - ACTIVE_RANK[stateB]
    }
    if (stateA === 'in-progress') {
      const openDiff = (b.lastOpenedAt ?? -1) - (a.lastOpenedAt ?? -1)
      if (openDiff !== 0) return openDiff
    } else if (stateA === 'finished') {
      const finA = a.finishedAt ?? a.lastOpenedAt ?? -1
      const finB = b.finishedAt ?? b.lastOpenedAt ?? -1
      if (finA !== finB) return finB - finA
    }
    if (a.addedAt !== b.addedAt) return b.addedAt - a.addedAt
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })

  return list
}

export function filterAndOrderCourses(
  courses: readonly LibraryCourse[],
  opts: {
    state: LibraryStripState
    subject: string | null
    query: string
    order: LibraryOrder
  },
): LibraryCourse[] {
  const filtered = courses.filter(course => {
    if (opts.state !== 'all' && getCourseState(course) !== opts.state) {
      return false
    }
    if (opts.subject && course.subject !== opts.subject) {
      return false
    }
    if (opts.query.trim() && !matchesSearch(course, opts.query)) {
      return false
    }
    return true
  })

  return sortLibraryCourses(filtered, opts.order)
}

export function parseStripStateFromSearch(
  search: string,
  availableStates: readonly LibraryStripState[],
): LibraryStripState {
  const clean = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(clean)
  const raw = params.get('show')
  if (raw === 'in-progress' || raw === 'not-started' || raw === 'finished') {
    return availableStates.includes(raw) ? raw : 'all'
  }
  return 'all'
}

export function parseAddedCourseFromSearch(search: string): string | null {
  const clean = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(clean)
  const added = params.get('added')?.trim()
  return added ? added : null
}

export function parseSubjectFromSearch(
  search: string,
  availableSubjects: readonly string[],
): string | null {
  const clean = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(clean)
  const raw = params.get('subject')?.trim()
  if (!raw) return null
  return availableSubjects.includes(raw) ? raw : null
}

export function buildLibraryUrl(opts: {
  state: LibraryStripState
  subject: string | null
}): string {
  const params = new URLSearchParams()
  if (opts.state !== 'all') {
    params.set('show', opts.state)
  }
  if (opts.subject) {
    params.set('subject', opts.subject)
  }
  const qs = params.toString()
  return qs ? `/library?${qs}` : '/library?'
}

export function buildLibraryUrlForState(state: LibraryStripState): string {
  return buildLibraryUrl({ state, subject: null })
}

export function readSavedOrder(): LibraryOrder {
  try {
    const raw = localStorage.getItem(LIBRARY_ORDER_STORAGE_KEY)
    if (raw === 'active' || raw === 'recent' || raw === 'name') {
      return raw
    }
  } catch {
    // ignore storage errors
  }
  return 'active'
}

export function saveOrder(order: LibraryOrder): void {
  try {
    localStorage.setItem(LIBRARY_ORDER_STORAGE_KEY, order)
  } catch {
    // ignore storage errors
  }
}

export function getOrderLabel(order: LibraryOrder): string {
  return ORDER_OPTIONS.find(option => option.id === order)?.label ?? 'In progress first'
}

export function formatLibraryCount(shown: number, total: number, isNarrowed: boolean): string {
  const unit = total === 1 ? 'course' : 'courses'
  if (isNarrowed) {
    return `${shown} of ${total} ${unit}`
  }
  return `${total} ${unit}`
}

export function formatLessonProgressLine(completed: number, total: number): string {
  const unit = total === 1 ? 'lesson' : 'lessons'
  return `${completed} of ${total} ${unit}`
}

export function truncateSearchQuote(rawQuery: string, maxChars = 20): string {
  const trimmed = rawQuery.trim()
  if (trimmed.length <= maxChars) return trimmed
  return `${trimmed.slice(0, maxChars)}...`
}

export function formatCardAriaLabel(course: LibraryCourse, isOffline: boolean): string {
  if (isOffline && course.needsConnection) {
    return `${course.name}. Needs a connection.`
  }
  if (course.disabled) {
    return `${course.name}. Turned off.`
  }
  if (course.loadFailed) {
    return `${course.name}. Didn't load.`
  }
  const state = getCourseState(course)
  if (state === 'finished') {
    return `${course.name}. Finished.`
  }
  if (state === 'in-progress') {
    return `${course.name}. ${formatLessonProgressLine(course.completedLessons, course.totalLessons)} finished.`
  }
  return `${course.name}. Not started.`
}
