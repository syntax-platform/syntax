import { HOME_RECENCY_STORAGE_KEY } from './activityStore'
import { finishedLessonCount } from './finishedLessons'
import type { CourseOrigin, CourseStatus, SiteCourse, SiteCourseProgress, SiteExtensionRecord } from './types'

export const EMPTY_COURSE_PROGRESS: SiteCourseProgress = {
  completedLessonIds: [],
  lastOpenedLessonId: null,
  lastOpenedAt: null,
  lastPlayedAt: null,
  finishedAt: null,
}

export interface LegacyRecencyEntry {
  at: number
  lessonId: string | null
}

const VALID_ORIGINS = new Set<CourseOrigin>(['ai', 'you', 'community', 'syntax'])

function finiteTime(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * Reads legacy `lastOpenedByCourse` entries written by earlier builds into `syntax.home.recency.v1`.
 * Never mutates or deletes the stored key so rollbacks and older tabs keep working.
 */
export function readLegacyRecencyOpenedMap(): Record<string, LegacyRecencyEntry> {
  const out: Record<string, LegacyRecencyEntry> = Object.create(null)
  try {
    const raw = localStorage.getItem(HOME_RECENCY_STORAGE_KEY)
    if (!raw) return out
    const parsed = JSON.parse(raw) as { lastOpenedByCourse?: unknown } | null
    const legacy = parsed?.lastOpenedByCourse
    if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) return out
    for (const [courseId, value] of Object.entries(legacy as Record<string, unknown>)) {
      if (!courseId || !value || typeof value !== 'object' || Array.isArray(value)) continue
      const rec = value as Record<string, unknown>
      const at = finiteTime(rec.at)
      if (at === null) continue
      const lessonId = typeof rec.lessonId === 'string' && rec.lessonId.length > 0 ? rec.lessonId : null
      out[courseId] = { at, lessonId }
    }
  } catch {
    // Corrupted or unavailable storage falls back cleanly.
  }
  return out
}

/**
 * Normalizes one course progress record, losslessly migrating older shapes that lacked `lastPlayedAt`
 * or stored recency under `syntax.home.recency.v1`.
 */
export function normalizeCourseProgress(raw: unknown, legacy?: LegacyRecencyEntry): SiteCourseProgress {
  const rec = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const completedLessonIds = Array.isArray(rec.completedLessonIds)
    ? Array.from(new Set(rec.completedLessonIds.filter((x): x is string => typeof x === 'string' && x.length > 0)))
    : []
  const rawLessonId = typeof rec.lastOpenedLessonId === 'string' && rec.lastOpenedLessonId.length > 0 ? rec.lastOpenedLessonId : null
  const rawOpenedAt = finiteTime(rec.lastOpenedAt)
  const finishedAt = finiteTime(rec.finishedAt)

  const legacyWins = legacy !== undefined && (rawOpenedAt === null || legacy.at > rawOpenedAt)
  const lastOpenedAt = legacyWins ? legacy.at : rawOpenedAt
  const lastOpenedLessonId = rawLessonId ?? (legacy?.lessonId ?? null)

  let lastPlayedAt: number | null
  if ('lastPlayedAt' in rec) {
    lastPlayedAt = finiteTime(rec.lastPlayedAt)
  } else if (completedLessonIds.length > 0 || lastOpenedLessonId !== null || finishedAt !== null) {
    lastPlayedAt = lastOpenedAt ?? finishedAt ?? legacy?.at ?? null
  } else {
    lastPlayedAt = null
  }

  return {
    completedLessonIds,
    lastOpenedLessonId,
    lastOpenedAt,
    lastPlayedAt,
    finishedAt,
  }
}

/**
 * Monotonic merge of local and remote course progress:
 * unions completed lessons, takes latest opened/played timestamps, and preserves earliest finish.
 */
export function mergeCourseProgressEntries(
  local: SiteCourseProgress | undefined,
  remote: Partial<SiteCourseProgress>,
): SiteCourseProgress {
  const prev = local ?? EMPTY_COURSE_PROGRESS
  const combinedIds = Array.from(new Set([...prev.completedLessonIds, ...(remote.completedLessonIds ?? [])]))

  const remoteOpenedAt = finiteTime(remote.lastOpenedAt)
  const localOpenedAt = finiteTime(prev.lastOpenedAt)
  const useRemoteOpened = remoteOpenedAt !== null && (localOpenedAt === null || remoteOpenedAt > localOpenedAt)
  const nextOpenedAt = useRemoteOpened ? remoteOpenedAt : localOpenedAt
  const nextOpenedLessonId = (useRemoteOpened ? remote : prev).lastOpenedLessonId ?? prev.lastOpenedLessonId ?? null

  const remotePlayedAt =
    remote.lastPlayedAt !== undefined
      ? finiteTime(remote.lastPlayedAt)
      : (remote.completedLessonIds?.length || remote.lastOpenedLessonId || remote.finishedAt)
        ? remoteOpenedAt ?? finiteTime(remote.finishedAt)
        : null
  const localPlayedAt = finiteTime(prev.lastPlayedAt)
  const nextPlayedAt =
    remotePlayedAt !== null && (localPlayedAt === null || remotePlayedAt > localPlayedAt)
      ? remotePlayedAt
      : localPlayedAt

  const nextFinishedAt =
    prev.finishedAt !== undefined && prev.finishedAt !== null
      ? prev.finishedAt
      : finiteTime(remote.finishedAt)

  return {
    completedLessonIds: combinedIds,
    lastOpenedLessonId: nextOpenedLessonId,
    lastOpenedAt: nextOpenedAt,
    lastPlayedAt: nextPlayedAt,
    finishedAt: nextFinishedAt,
  }
}

/**
 * Filters a course's saved progress against its current lessons list so removed/renamed lesson ids
 * never inflate progress or falsely mark a course complete.
 */
export function resolveCourseProgressForLessons(
  lessons: readonly { id: string }[],
  saved: SiteCourseProgress | undefined,
): SiteCourseProgress {
  if (!saved) return { ...EMPTY_COURSE_PROGRESS }
  const current = new Set(lessons.map(lesson => lesson.id))
  const completedLessonIds = saved.completedLessonIds.filter(id => current.has(id))
  const complete = current.size > 0 && completedLessonIds.length === current.size
  const lastOpenedAt = finiteTime(saved.lastOpenedAt)
  const lastPlayedAt =
    saved.lastPlayedAt !== undefined
      ? finiteTime(saved.lastPlayedAt)
      : completedLessonIds.length > 0 || saved.lastOpenedLessonId !== null || saved.finishedAt !== null
        ? lastOpenedAt ?? finiteTime(saved.finishedAt)
        : null

  return {
    completedLessonIds,
    lastOpenedLessonId: saved.lastOpenedLessonId ?? null,
    lastOpenedAt,
    lastPlayedAt,
    finishedAt: complete ? (finiteTime(saved.finishedAt) ?? lastPlayedAt ?? lastOpenedAt) : null,
  }
}

/** True when the learner has actually played or finished a lesson in this course (not merely viewed its page). */
export function hasPlayedCourse(course: Pick<SiteCourse, 'lessons' | 'progress'>): boolean {
  return (
    finishedLessonCount(course) > 0 ||
    (course.progress.lastPlayedAt != null && Number.isFinite(course.progress.lastPlayedAt)) ||
    course.progress.lastOpenedLessonId !== null
  )
}

/** Single source of truth for a course's progress state across Home, Library, Course, and Search. */
export function deriveCourseStatus(course: Pick<SiteCourse, 'lessons' | 'progress'>): CourseStatus {
  const completed = finishedLessonCount(course)
  if (course.lessons.length > 0 && completed >= course.lessons.length) {
    return 'finished'
  }
  if (hasPlayedCourse(course)) {
    return 'in-progress'
  }
  return 'not-started'
}

export function isValidCourseOrigin(value: unknown): value is CourseOrigin {
  return typeof value === 'string' && VALID_ORIGINS.has(value as CourseOrigin)
}

/**
 * Resolves a course's provenance (`ai`, `you`, `community`, or `syntax`) from explicit metadata
 * with backwards-compatible fallback for older saved records.
 */
export function inferCourseOrigin(input: {
  isOfficial: boolean
  explicitOrigin?: CourseOrigin
  source?: SiteExtensionRecord['source']
  author?: string
}): CourseOrigin {
  if (input.isOfficial) return 'syntax'
  if (input.explicitOrigin && isValidCourseOrigin(input.explicitOrigin)) return input.explicitOrigin
  if (input.source === 'file' || input.source === 'link') return 'community'
  if (input.author && /\bAI\b/i.test(input.author)) return 'ai'
  return 'you'
}

/**
 * Effective activity timestamp for recency sorting:
 * - Playing a lesson sets `lastPlayedAt`.
 * - Creating a new course with an AI gives it immediate recency via `createdAt || addedAt` so it
 *   surfaces first in Library until another course is played later.
 */
export function courseActivityTimestamp(course: {
  lastPlayedAt?: number | null
  lastOpenedAt?: number | null
  createdAt?: number
  addedAt: number
  origin?: CourseOrigin
}): number {
  const played = finiteTime(course.lastPlayedAt) ?? 0
  const opened = finiteTime(course.lastOpenedAt) ?? 0
  const aiMade = course.origin === 'ai' ? Math.max(course.createdAt ?? 0, course.addedAt ?? 0) : 0
  return Math.max(played, aiMade, opened)
}
