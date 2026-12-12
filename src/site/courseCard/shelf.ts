export type ShelfFilter = 'all' | 'in-progress' | 'finished'
export type CourseProgress = 'not-started' | 'in-progress' | 'finished'

export interface ShelfCourse {
  id: string
  name: string
  sceneId: string
  completedLessons: number
  totalLessons: number
  nextLesson: string | null
  lastOpenedAt: number | null
}

export function courseStatus(course: ShelfCourse): CourseProgress {
  if (course.totalLessons > 0 && course.completedLessons >= course.totalLessons) return 'finished'
  if (course.completedLessons <= 0) return 'not-started'
  return 'in-progress'
}

export function quietLine(course: ShelfCourse): string {
  const state = courseStatus(course)
  if (state === 'finished') return 'Finished'
  if (state === 'not-started') return 'Not Started'
  const unit = course.totalLessons === 1 ? 'lesson' : 'lessons'
  return `${course.completedLessons} of ${course.totalLessons} ${unit}`
}

export function progressRatio(course: ShelfCourse): number | null {
  if (courseStatus(course) === 'not-started' || course.totalLessons <= 0) return null
  return Math.max(0, Math.min(1, course.completedLessons / course.totalLessons))
}

export function matchesQuery(course: ShelfCourse, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const hay = `${course.name} ${course.nextLesson ?? ''} ${quietLine(course)}`.toLowerCase()
  return hay.includes(needle)
}

function matchesFilter(course: ShelfCourse, filter: ShelfFilter): boolean {
  if (filter === 'all') return true
  return courseStatus(course) === filter
}

/** The course you are in the middle of: the in-progress one opened most recently. */
export function pickContinue(
  courses: readonly ShelfCourse[],
  filter: ShelfFilter,
  query: string,
): ShelfCourse | null {
  if (filter === 'finished') return null
  let best: ShelfCourse | null = null
  let bestAt = -1
  for (const course of courses) {
    if (courseStatus(course) !== 'in-progress') continue
    if (!matchesQuery(course, query)) continue
    const at = course.lastOpenedAt ?? -1
    if (!best || at >= bestAt) {
      best = course
      bestAt = at
    }
  }
  return best
}

export interface ShelfView {
  featured: ShelfCourse | null
  grid: ShelfCourse[]
  trimmed: string
}

export function shelfView(
  courses: readonly ShelfCourse[],
  filter: ShelfFilter,
  query: string,
): ShelfView {
  const trimmed = query.trim()
  const featured = pickContinue(courses, filter, trimmed)
  const grid = courses.filter(course => {
    if (featured && course.id === featured.id) return false
    if (!matchesFilter(course, filter)) return false
    return matchesQuery(course, trimmed)
  })
  return { featured, grid, trimmed }
}

export type EmptyShelf = 'search' | 'finished' | 'progress' | 'none'

export function emptyShelf(view: ShelfView, filter: ShelfFilter, total: number): EmptyShelf | null {
  if (view.featured || view.grid.length > 0) return null
  if (view.trimmed) return 'search'
  if (total === 0) return 'none'
  if (filter === 'finished') return 'finished'
  if (filter === 'in-progress') return 'progress'
  return 'none'
}
