export interface LessonFinishRecord {
  courseId: string
  lessonId: string
  /** Device local calendar date in YYYY-MM-DD format at the time of finish. */
  localDay: string
}

export interface RecentFinishTransition {
  courseId: string
  lessonId: string
  prevLessonTitle: string
  prevCompletedCount: number
  at: number
}

/** When a course was last opened is kept with its progress (deviceStore.ts), not here. */
export interface HomeRecencyState {
  firstLessonDay: string | null
  lastFinished: RecentFinishTransition | null
}

export interface LessonActivityReadResult {
  records: LessonFinishRecord[]
  staleFallback?: boolean
}

export const LESSON_ACTIVITY_STORAGE_KEY = 'syntax.lesson-activity.v1'
export const HOME_RECENCY_STORAGE_KEY = 'syntax.home.recency.v1'
export const LESSON_ACTIVITY_EVENT = 'syntax:lesson-activity-changed'
export const HOME_RECENCY_EVENT = 'syntax:home-recency-changed'

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

export function toLocalDayKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDayKey(
  dayKey: string,
): { year: number; month: number; day: number; utcMs: number } | null {
  if (!DAY_KEY_RE.test(dayKey)) return null
  const year = Number.parseInt(dayKey.slice(0, 4), 10)
  const month = Number.parseInt(dayKey.slice(5, 7), 10)
  const day = Number.parseInt(dayKey.slice(8, 10), 10)
  const utcMs = Date.UTC(year, month - 1, day)
  const check = new Date(utcMs)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day, utcMs }
}

export function formatUtcDayKey(utcMs: number): string {
  const d = new Date(utcMs)
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function lessonActivityRecordKey(record: LessonFinishRecord): string {
  return `${record.courseId}::${record.lessonId}::${record.localDay}`
}

function isValidRecord(value: unknown): value is LessonFinishRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const rec = value as Record<string, unknown>
  return (
    typeof rec.courseId === 'string' &&
    rec.courseId.length > 0 &&
    typeof rec.lessonId === 'string' &&
    rec.lessonId.length > 0 &&
    typeof rec.localDay === 'string' &&
    DAY_KEY_RE.test(rec.localDay)
  )
}

function deduplicateRecords(records: LessonFinishRecord[]): LessonFinishRecord[] {
  const map = new Map<string, LessonFinishRecord>()
  for (const rec of records) {
    if (!isValidRecord(rec)) continue
    map.set(lessonActivityRecordKey(rec), rec)
  }
  return Array.from(map.values())
}

/**
 * Deduplicates lesson finish records by (courseId, lessonId, localDay) and
 * excludes records dated after todayKey until that local date arrives.
 */
export function filterActivityRecordsUpToToday(
  records: readonly LessonFinishRecord[],
  todayKey: string = toLocalDayKey(),
): LessonFinishRecord[] {
  const unique = deduplicateRecords([...records])
  return unique.filter(rec => rec.localDay <= todayKey)
}

/** The saved diary, `{ version: 1, records }`, the only shape any build wrote. Throws when it is not JSON. */
function parseActivity(): LessonFinishRecord[] {
  const raw = localStorage.getItem(LESSON_ACTIVITY_STORAGE_KEY)
  if (!raw) return []
  const records = (JSON.parse(raw) as { records?: unknown } | null)?.records
  return Array.isArray(records) ? deduplicateRecords(records.filter(isValidRecord)) : []
}

export function readLocalLessonActivityRecords(): LessonFinishRecord[] {
  try {
    return parseActivity()
  } catch {
    // Corrupted or unavailable storage falls back cleanly to empty.
    return []
  }
}

function writeLocalLessonActivityRecords(records: LessonFinishRecord[]): boolean {
  try {
    const payload = { version: 1, records: deduplicateRecords(records) }
    localStorage.setItem(LESSON_ACTIVITY_STORAGE_KEY, JSON.stringify(payload))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LESSON_ACTIVITY_EVENT))
    }
    return true
  } catch {
    return false
  }
}

/**
 * Records a finished lesson on this device. Collapses replays and duplicate
 * writes to one record per (courseId, lessonId, localDay).
 */
export function recordLessonFinish(input: {
  courseId: string
  lessonId: string
  localDay?: string
}): boolean {
  const courseId = input.courseId.trim()
  const lessonId = input.lessonId.trim()
  if (!courseId || !lessonId) return false
  const localDay =
    input.localDay && DAY_KEY_RE.test(input.localDay) ? input.localDay : toLocalDayKey()
  const nextRecord: LessonFinishRecord = { courseId, lessonId, localDay }
  const nextKey = lessonActivityRecordKey(nextRecord)

  const existing = readLocalLessonActivityRecords()
  if (existing.some(rec => lessonActivityRecordKey(rec) === nextKey)) {
    return false
  }
  return writeLocalLessonActivityRecords([...existing, nextRecord])
}

/**
 * Removes all saved activity records for a course when the learner deletes
 * that course's saved learning data.
 */
export function deleteCourseLessonActivity(courseId: string): void {
  const existing = readLocalLessonActivityRecords()
  const filtered = existing.filter(rec => rec.courseId !== courseId)
  if (filtered.length !== existing.length) {
    writeLocalLessonActivityRecords(filtered)
  }
}

export function mergeRemoteLessonActivityRecords(remoteRecords: readonly LessonFinishRecord[]): void {
  if (remoteRecords.length === 0) return
  const existing = readLocalLessonActivityRecords()
  const existingKeys = new Set(existing.map(lessonActivityRecordKey))
  const additions = remoteRecords.filter(
    rec => isValidRecord(rec) && !existingKeys.has(lessonActivityRecordKey(rec)),
  )
  if (additions.length > 0) {
    writeLocalLessonActivityRecords([...existing, ...additions])
  }
}

export function clearAllLocalActivityAndRecency(): void {
  try {
    localStorage.removeItem(LESSON_ACTIVITY_STORAGE_KEY)
    localStorage.removeItem(HOME_RECENCY_STORAGE_KEY)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LESSON_ACTIVITY_EVENT))
      window.dispatchEvent(new CustomEvent(HOME_RECENCY_EVENT))
    }
  } catch {
    // Ignore storage errors.
  }
}

export interface ReadLessonActivityOptions {
  /** When true, storage read failures throw instead of silently returning empty. */
  throwOnStorageError?: boolean
}

export async function readLessonActivity(
  signal?: AbortSignal,
  options?: ReadLessonActivityOptions,
): Promise<LessonActivityReadResult> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  return { records: options?.throwOnStorageError ? parseActivity() : readLocalLessonActivityRecords() }
}

export function countRecordsByLocalDay(
  records: readonly LessonFinishRecord[],
): Record<string, number> {
  const unique = deduplicateRecords([...records])
  const counts: Record<string, number> = {}
  for (const rec of unique) {
    counts[rec.localDay] = (counts[rec.localDay] ?? 0) + 1
  }
  return counts
}

export function readHomeRecency(): HomeRecencyState {
  const fallback: HomeRecencyState = { firstLessonDay: null, lastFinished: null }
  try {
    const raw = localStorage.getItem(HOME_RECENCY_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<HomeRecencyState> | null
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback
    const firstLessonDay =
      typeof parsed.firstLessonDay === 'string' && DAY_KEY_RE.test(parsed.firstLessonDay)
        ? parsed.firstLessonDay
        : null
    const lf = parsed.lastFinished
    const lastFinished =
      lf &&
      typeof lf === 'object' &&
      typeof lf.courseId === 'string' &&
      typeof lf.lessonId === 'string' &&
      typeof lf.prevLessonTitle === 'string' &&
      typeof lf.prevCompletedCount === 'number' &&
      typeof lf.at === 'number'
        ? lf
        : null
    return { firstLessonDay, lastFinished }
  } catch {
    return fallback
  }
}

function writeHomeRecency(next: HomeRecencyState): void {
  try {
    localStorage.setItem(HOME_RECENCY_STORAGE_KEY, JSON.stringify(next))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(HOME_RECENCY_EVENT))
    }
  } catch {
    // Ignore storage quota errors.
  }
}

/** Keeps the day a course was first opened on this device. */
export function recordFirstLessonDay(): void {
  const prev = readHomeRecency()
  if (prev.firstLessonDay) return
  writeHomeRecency({ ...prev, firstLessonDay: toLocalDayKey() })
}

export function recordRecentFinishTransition(info: RecentFinishTransition): void {
  const prev = readHomeRecency()
  const today = toLocalDayKey()
  writeHomeRecency({ firstLessonDay: prev.firstLessonDay ?? today, lastFinished: info })
}

export function consumeRecentFinishTransition(courseId: string): RecentFinishTransition | null {
  const prev = readHomeRecency()
  if (!prev.lastFinished || prev.lastFinished.courseId !== courseId) return null
  const isFresh = Date.now() - prev.lastFinished.at < 10 * 60 * 1000
  const matched = prev.lastFinished
  writeHomeRecency({
    ...prev,
    lastFinished: null,
  })
  return isFresh ? matched : null
}
