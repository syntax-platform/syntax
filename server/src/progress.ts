// Normalized per-user learner progress, finish diary, Library, and preferences.
// A sync merges what a device sends with what the account has, leaves out lessons that course order
// still locks, and writes only the rows that changed.
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { findLockedLessons, type LockedLesson } from '@syntax-platform/course'
import type { Db } from './db/index.ts'
import {
  courseProgress,
  learnerProgressV1,
  lessonActivity,
  lessonProgress,
  userLibrary,
  userPreferences,
  type StoredActivityEntry,
  type StoredCourseProgress,
  type StoredLearnerPreferences,
} from './db/schema.ts'
import { fromMsOrNull, toMsOrNull } from './db/time.ts'
import { serialize, type Done } from './events.ts'
import { resolveProgressionCourse } from './locks.ts'
import { log } from './log.ts'
import { ensureUser } from './users.ts'

export interface LearnerProgressSnapshot {
  progress: Record<string, StoredCourseProgress>
  activity: StoredActivityEntry[]
  library: string[]
  preferences: StoredLearnerPreferences
  firstLessonDay: string | null
  updatedAt: number | null
}

export interface LearnerProgressPatch {
  progress?: Record<string, StoredCourseProgress>
  activity?: StoredActivityEntry[]
  library?: string[]
  preferences?: StoredLearnerPreferences
  firstLessonDay?: string | null
  since?: number | null
}

type LockedOut = LockedLesson & { courseId: string }

function preferencesFromRow(row: typeof userPreferences.$inferSelect | undefined): StoredLearnerPreferences {
  if (!row) return {}
  const prefs: NonNullable<StoredLearnerPreferences['prefs']> = {}
  if (row.logoClickTarget !== null) prefs.logoClickTarget = row.logoClickTarget
  if (row.showSema !== null) prefs.showSema = row.showSema
  if (row.semaShape !== null) prefs.semaShape = row.semaShape
  if (row.semaTail !== null) prefs.semaTail = row.semaTail
  if (row.semaExpression !== null) prefs.semaExpression = row.semaExpression
  if (row.questionSide !== null) prefs.questionSide = row.questionSide

  const out: StoredLearnerPreferences = {}
  if (row.theme !== null) out.theme = row.theme
  if (row.soundOn !== null) out.soundOn = row.soundOn
  if (row.homeLayout !== null) out.homeLayout = row.homeLayout
  if (Object.keys(prefs).length > 0) out.prefs = prefs
  const prefsTs = toMsOrNull(row.prefsUpdatedAt)
  if (prefsTs !== null) out.updatedAt = prefsTs
  return out
}

function latestActivityAt(entry: StoredCourseProgress | undefined): number {
  if (!entry) return 0
  return Math.max(entry.lastOpenedAt ?? 0, entry.lastPlayedAt ?? 0, entry.finishedAt ?? 0)
}

function mergeProgressEntry(
  base: StoredCourseProgress | undefined,
  incoming: StoredCourseProgress,
): StoredCourseProgress {
  const baseCleared = base?.clearedAt ?? null
  const incCleared = incoming.clearedAt ?? null
  const clearedAt =
    baseCleared !== null && incCleared !== null
      ? Math.max(baseCleared, incCleared)
      : (baseCleared ?? incCleared)

  // If incoming cleared this course more recently than base's latest activity, discard base's old progress.
  const baseWiped = incCleared !== null && incCleared > (baseCleared ?? 0) && incCleared >= latestActivityAt(base)
  // If base cleared this course more recently than incoming's latest activity, discard incoming's old progress.
  const incWiped = baseCleared !== null && baseCleared > (incCleared ?? 0) && baseCleared >= latestActivityAt(incoming)

  if (!base || baseWiped) {
    if (clearedAt !== null && clearedAt >= latestActivityAt(incoming)) {
      return {
        completedLessonIds: [],
        lastOpenedLessonId: null,
        lastOpenedAt: null,
        lastPlayedAt: null,
        finishedAt: null,
        clearedAt,
      }
    }
    return {
      completedLessonIds: Array.from(new Set(incoming.completedLessonIds)),
      lastOpenedLessonId: incoming.lastOpenedLessonId ?? null,
      lastOpenedAt: incoming.lastOpenedAt ?? null,
      lastPlayedAt: incoming.lastPlayedAt ?? null,
      finishedAt: incoming.finishedAt ?? null,
      ...(clearedAt !== null ? { clearedAt } : {}),
    }
  }

  if (incWiped) {
    if (clearedAt !== null && clearedAt >= latestActivityAt(base)) {
      return {
        completedLessonIds: [],
        lastOpenedLessonId: null,
        lastOpenedAt: null,
        lastPlayedAt: null,
        finishedAt: null,
        clearedAt,
      }
    }
    return {
      ...base,
      ...(clearedAt !== null ? { clearedAt } : {}),
    }
  }

  const completedLessonIds = Array.from(
    new Set([...base.completedLessonIds, ...incoming.completedLessonIds]),
  )
  const baseOpened = base.lastOpenedAt ?? null
  const incOpened = incoming.lastOpenedAt ?? null
  const useIncomingOpened = incOpened !== null && (baseOpened === null || incOpened > baseOpened)
  const lastOpenedAt = useIncomingOpened ? incOpened : baseOpened
  const lastOpenedLessonId =
    (useIncomingOpened ? incoming.lastOpenedLessonId : base.lastOpenedLessonId) ??
    incoming.lastOpenedLessonId ??
    base.lastOpenedLessonId ??
    null
  const basePlayed = base.lastPlayedAt ?? null
  const incPlayed = incoming.lastPlayedAt ?? null
  const lastPlayedAt =
    basePlayed !== null && incPlayed !== null
      ? Math.max(basePlayed, incPlayed)
      : (basePlayed ?? incPlayed)
  const baseFinished = base.finishedAt ?? null
  const incFinished = incoming.finishedAt ?? null
  const finishedAt =
    baseFinished !== null && incFinished !== null
      ? Math.min(baseFinished, incFinished)
      : (baseFinished ?? incFinished)

  return {
    completedLessonIds,
    lastOpenedLessonId,
    lastOpenedAt,
    lastPlayedAt,
    finishedAt,
    ...(clearedAt !== null ? { clearedAt } : {}),
  }
}

function mergePreferences(
  base: StoredLearnerPreferences | undefined,
  incoming: StoredLearnerPreferences | undefined,
): StoredLearnerPreferences {
  const cur = base ?? {}
  if (!incoming || Object.keys(incoming).length === 0) return cur
  if (Object.keys(cur).length === 0) return incoming
  const baseTs = typeof cur.updatedAt === 'number' ? cur.updatedAt : 0
  const incTs = typeof incoming.updatedAt === 'number' ? incoming.updatedAt : 0
  if (incTs < baseTs) return cur
  // When both sides lack a timestamp, keep existing account values instead of letting a fresh device overwrite them.
  if (incTs === 0 && baseTs === 0) {
    return {
      ...incoming,
      ...cur,
      prefs: cur.prefs || incoming.prefs ? { ...(incoming.prefs ?? {}), ...(cur.prefs ?? {}) } : undefined,
      updatedAt: null,
    }
  }
  return {
    ...cur,
    ...incoming,
    prefs: cur.prefs || incoming.prefs ? { ...(cur.prefs ?? {}), ...(incoming.prefs ?? {}) } : undefined,
    updatedAt: Math.max(baseTs, incTs) || null,
  }
}

type LibraryRow = typeof userLibrary.$inferSelect

async function readSnapshotFrom(
  db: Pick<Db, 'select'>,
  userId: string,
): Promise<{
  snapshot: LearnerProgressSnapshot
  /** Lessons opened before, by course: they stay open. */
  unlocked: Map<string, Set<string>>
  /** Removed entries too. */
  library: LibraryRow[]
}> {
  const [prefRow] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId))
  const library = await db.select().from(userLibrary).where(eq(userLibrary.userId, userId))
    .orderBy(asc(userLibrary.position), asc(userLibrary.addedAt))
  const courseRows = await db.select().from(courseProgress).where(eq(courseProgress.userId, userId))
  const lessonRows = await db
    .select({ courseId: lessonProgress.courseId, lessonId: lessonProgress.lessonId, status: lessonProgress.status })
    .from(lessonProgress).where(eq(lessonProgress.userId, userId))
    .orderBy(asc(lessonProgress.completedAt), asc(lessonProgress.lessonId))
  const activity: StoredActivityEntry[] = await db
    .select({ courseId: lessonActivity.courseId, lessonId: lessonActivity.lessonId, localDay: lessonActivity.localDay })
    .from(lessonActivity).where(eq(lessonActivity.userId, userId))
    .orderBy(asc(lessonActivity.localDay), asc(lessonActivity.courseId), asc(lessonActivity.lessonId))

  const completedByCourse = new Map<string, string[]>()
  const unlocked = new Map<string, Set<string>>()
  for (const row of lessonRows) {
    if (row.status === 'completed') {
      const list = completedByCourse.get(row.courseId) ?? []
      list.push(row.lessonId)
      completedByCourse.set(row.courseId, list)
    } else {
      const set = unlocked.get(row.courseId) ?? new Set<string>()
      set.add(row.lessonId)
      unlocked.set(row.courseId, set)
    }
  }

  const progress: Record<string, StoredCourseProgress> = {}
  const courseIds = new Set<string>([
    ...courseRows.map(r => r.courseId),
    ...completedByCourse.keys(),
  ])
  const courseRowMap = new Map(courseRows.map(r => [r.courseId, r]))
  for (const courseId of courseIds) {
    const cRow = courseRowMap.get(courseId)
    const clearedAt = toMsOrNull(cRow?.clearedAt)
    progress[courseId] = {
      completedLessonIds: completedByCourse.get(courseId) ?? [],
      lastOpenedLessonId: cRow?.lastOpenedLessonId ?? null,
      lastOpenedAt: toMsOrNull(cRow?.lastOpenedAt),
      lastPlayedAt: toMsOrNull(cRow?.lastPlayedAt),
      finishedAt: toMsOrNull(cRow?.finishedAt),
      ...(clearedAt !== null ? { clearedAt } : {}),
    }
    if (cRow?.lastOpenedLessonId) {
      const set = unlocked.get(courseId) ?? new Set<string>()
      set.add(cRow.lastOpenedLessonId)
      unlocked.set(courseId, set)
    }
  }

  return {
    snapshot: {
      progress,
      activity,
      library: library.filter(row => !row.removedAt).map(row => row.courseId),
      preferences: preferencesFromRow(prefRow),
      firstLessonDay: prefRow?.firstLessonDay ?? null,
      updatedAt: toMsOrNull(prefRow?.progressUpdatedAt),
    },
    unlocked,
    library,
  }
}

export async function readLearnerProgress(db: Db, userId: string): Promise<LearnerProgressSnapshot> {
  // One moment in time, so a sync landing halfway never gives a mix of before and after.
  return db.transaction(async tx => (await readSnapshotFrom(tx, userId)).snapshot, {
    isolationLevel: 'repeatable read',
    accessMode: 'read only',
  })
}

/**
 * One learner's writes take turns: here first, so a queue of them never holds every database
 * connection, then in Postgres, for another server instance.
 */
const inTurn = <T>(db: Db, userId: string, work: (tx: Db) => Promise<T>): Promise<T> =>
  serialize(`learner-progress:${userId}`, () => db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'learner-progress:' + userId}))`)
    return work(tx)
  }))

/** Postgres takes at most 65,535 values in one statement. */
async function inBatches<T>(rows: T[], save: (batch: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += 1000) await save(rows.slice(i, i + 1000))
}

const dayOrNull = (day: string | null | undefined): string | null => {
  const date = day ? new Date(`${day}T00:00:00Z`) : null
  return date && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day!) ? day! : null
}

/**
 * The Library after a device sends its list. With `since`, the last answer it applied, a course
 * another device added or removed after that stays so. Without it, the list is the whole truth.
 */
function mergeLibrary(rows: LibraryRow[], sent: string[], since: number | null): string[] {
  const list = [...new Set(sent)]
  if (since === null) return list
  const removedElsewhere = new Set(rows.filter(row => row.removedAt && row.removedAt.getTime() > since).map(row => row.courseId))
  const addedElsewhere = rows.filter(row => !row.removedAt && row.addedAt.getTime() > since).map(row => row.courseId)
  return [...new Set([...list.filter(id => !removedElsewhere.has(id)), ...addedElsewhere])]
}

export async function syncLearnerProgress(
  db: Db,
  userId: string,
  patch: LearnerProgressPatch,
): Promise<Done<LearnerProgressSnapshot & { locked?: LockedOut[] }>> {
  return inTurn(db, userId, async tx => {
    await ensureUser(tx, userId)
    const { snapshot: current, unlocked, library: libraryRows } = await readSnapshotFrom(tx, userId)
    // Always later than the last answer, so `since` can tell before from after.
    const now = new Date(Math.max(Date.now(), (current.updatedAt ?? 0) + 1))

    // A device with a fast or broken clock must not win every later merge.
    const time = (ms: number | null | undefined) => (typeof ms === 'number' && ms >= 0 ? Math.min(Math.trunc(ms), now.getTime()) : null)
    const activity = (patch.activity ?? []).filter(record => dayOrNull(record.localDay) !== null)
    if (activity.length !== (patch.activity?.length ?? 0)) {
      log('warn', 'progress.day_ignored', { userId, days: patch.activity!.length - activity.length })
    }
    const activityByCourse = Map.groupBy(activity, record => record.courseId)

    // Lesson locks: whatever course order does not allow yet is left out, and the rest is saved.
    const locked: LockedOut[] = []
    for (const courseId of new Set([...Object.keys(patch.progress ?? {}), ...activityByCourse.keys()])) {
      const done = new Set(current.progress[courseId]?.completedLessonIds)
      const open = unlocked.get(courseId)
      const sent = patch.progress?.[courseId]
      const finishing = (sent?.completedLessonIds ?? []).filter(id => !done.has(id))
      const touched = [sent?.lastOpenedLessonId, ...(activityByCourse.get(courseId) ?? []).map(record => record.lessonId)]
        .filter((id): id is string => Boolean(id) && !done.has(id!) && !open?.has(id!))
      // A browser sends all its progress every time. A course with nothing new has nothing to check.
      if (!finishing.length && !touched.length) continue
      const course = await resolveProgressionCourse(tx, courseId, userId)
      if (!course) continue
      for (const lesson of findLockedLessons(course.doc, done, finishing, touched, { isAuthor: course.isAuthor, alreadyUnlockedIds: open }))
        locked.push({ courseId, ...lesson })
    }
    if (locked.length) log('warn', 'progress.lesson_locked', { userId, lessons: locked.map(item => `${item.courseId}/${item.lessonId}`).slice(0, 20) })
    const isLocked = (courseId: string, lessonId: string) => locked.some(item => item.courseId === courseId && item.lessonId === lessonId)

    const nextProgress: Record<string, StoredCourseProgress> = { ...current.progress }
    const courseRows: (typeof courseProgress.$inferInsert)[] = []
    const lessonRows: (typeof lessonProgress.$inferInsert)[] = []
    const clearedCourseIds: string[] = []
    for (const [courseId, sent] of Object.entries(patch.progress ?? {})) {
      const base = current.progress[courseId]
      const completed = sent.completedLessonIds.filter(id => !isLocked(courseId, id))
      const openedLocked = sent.lastOpenedLessonId ? isLocked(courseId, sent.lastOpenedLessonId) : false
      const sentClearedAt = time(sent.clearedAt)
      const merged = mergeProgressEntry(base, {
        completedLessonIds: completed,
        lastOpenedLessonId: openedLocked ? null : sent.lastOpenedLessonId,
        lastOpenedAt: openedLocked ? null : time(sent.lastOpenedAt),
        lastPlayedAt: time(sent.lastPlayedAt),
        finishedAt: completed.length === sent.completedLessonIds.length ? time(sent.finishedAt) : null,
        clearedAt: sentClearedAt,
      })
      const wasCleared =
        sentClearedAt !== null &&
        sentClearedAt > (base?.clearedAt ?? 0) &&
        sentClearedAt >= latestActivityAt(base)
      if (wasCleared) clearedCourseIds.push(courseId)
      nextProgress[courseId] = merged
      const lastOpenedAt = fromMsOrNull(merged.lastOpenedAt)
      const lastPlayedAt = fromMsOrNull(merged.lastPlayedAt)
      const openedChanged = !base || base.lastOpenedLessonId !== merged.lastOpenedLessonId || base.lastOpenedAt !== merged.lastOpenedAt
      const clearedChanged = (base?.clearedAt ?? null) !== (merged.clearedAt ?? null)
      if (wasCleared || openedChanged || clearedChanged || base.lastPlayedAt !== merged.lastPlayedAt || base.finishedAt !== merged.finishedAt) {
        courseRows.push({
          userId, courseId, lastOpenedLessonId: merged.lastOpenedLessonId, lastOpenedAt, lastPlayedAt,
          finishedAt: fromMsOrNull(merged.finishedAt), clearedAt: fromMsOrNull(merged.clearedAt), updatedAt: now,
        })
      }
      const done = wasCleared ? new Set<string>() : new Set(base?.completedLessonIds)
      for (const lessonId of merged.completedLessonIds) {
        if (!done.has(lessonId)) lessonRows.push({ userId, courseId, lessonId, status: 'completed', completedAt: lastPlayedAt ?? now, updatedAt: now })
      }
      const opened = merged.lastOpenedLessonId
      if (opened && (wasCleared || openedChanged) && !merged.completedLessonIds.includes(opened))
        lessonRows.push({ userId, courseId, lessonId: opened, status: 'in_progress', lastOpenedAt, lastPlayedAt, updatedAt: now })
    }
    if (clearedCourseIds.length > 0) {
      await tx.delete(lessonProgress).where(and(eq(lessonProgress.userId, userId), inArray(lessonProgress.courseId, clearedCourseIds)))
    }
    await inBatches(courseRows, batch => tx.insert(courseProgress).values(batch).onConflictDoUpdate({
      target: [courseProgress.userId, courseProgress.courseId],
      set: {
        lastOpenedLessonId: sql`excluded.last_opened_lesson_id`,
        lastOpenedAt: sql`excluded.last_opened_at`,
        lastPlayedAt: sql`excluded.last_played_at`,
        finishedAt: sql`excluded.finished_at`,
        clearedAt: sql`excluded.cleared_at`,
        updatedAt: now,
      },
    }))
    await inBatches(lessonRows, batch => tx.insert(lessonProgress).values(batch).onConflictDoUpdate({
      target: [lessonProgress.userId, lessonProgress.courseId, lessonProgress.lessonId],
      set: {
        status: sql`excluded.status`,
        completedAt: sql`coalesce(excluded.completed_at, ${lessonProgress.completedAt})`,
        lastOpenedAt: sql`coalesce(excluded.last_opened_at, ${lessonProgress.lastOpenedAt})`,
        lastPlayedAt: sql`coalesce(excluded.last_played_at, ${lessonProgress.lastPlayedAt})`,
        updatedAt: now,
      },
    }))

    const key = (record: StoredActivityEntry) => JSON.stringify([record.courseId, record.lessonId, record.localDay])
    const diary = new Map(current.activity.map(record => [key(record), record]))
    const newDays: StoredActivityEntry[] = []
    for (const record of activity) {
      if (diary.has(key(record)) || isLocked(record.courseId, record.lessonId)) continue
      diary.set(key(record), record)
      newDays.push(record)
    }
    await inBatches(newDays, batch =>
      tx.insert(lessonActivity).values(batch.map(record => ({ ...record, userId, finishedAt: now }))).onConflictDoNothing())

    let nextLibrary = current.library
    if (patch.library !== undefined) {
      nextLibrary = mergeLibrary(libraryRows, patch.library, patch.since ?? null)
      const rowOf = new Map(libraryRows.map(row => [row.courseId, row]))
      const gone = current.library.filter(id => !nextLibrary.includes(id))
      if (gone.length) {
        await tx.update(userLibrary).set({ removedAt: now, updatedAt: now })
          .where(and(eq(userLibrary.userId, userId), inArray(userLibrary.courseId, gone)))
      }
      const changed = nextLibrary.flatMap((courseId, position) => {
        const row = rowOf.get(courseId)
        if (row && !row.removedAt && row.position === position) return []
        return [{ userId, courseId, position, addedAt: row && !row.removedAt ? row.addedAt : now, removedAt: null, updatedAt: now }]
      })
      await inBatches(changed, batch => tx.insert(userLibrary).values(batch).onConflictDoUpdate({
        target: [userLibrary.userId, userLibrary.courseId],
        set: { position: sql`excluded.position`, addedAt: sql`excluded.added_at`, removedAt: null, updatedAt: now },
      }))
    }

    const preferences = mergePreferences(
      current.preferences,
      patch.preferences && { ...patch.preferences, updatedAt: time(patch.preferences.updatedAt) },
    )
    const firstLessonDay = [current.firstLessonDay, dayOrNull(patch.firstLessonDay)].filter(day => day !== null).sort()[0] ?? null
    const row = {
      theme: preferences.theme ?? null,
      soundOn: preferences.soundOn ?? null,
      homeLayout: preferences.homeLayout ?? null,
      logoClickTarget: preferences.prefs?.logoClickTarget ?? null,
      showSema: preferences.prefs?.showSema ?? null,
      semaShape: preferences.prefs?.semaShape ?? null,
      semaTail: preferences.prefs?.semaTail ?? null,
      semaExpression: preferences.prefs?.semaExpression ?? null,
      questionSide: preferences.prefs?.questionSide ?? null,
      firstLessonDay,
      prefsUpdatedAt: fromMsOrNull(preferences.updatedAt),
      progressUpdatedAt: now,
      updatedAt: now,
    }
    await tx.insert(userPreferences).values({ userId, ...row }).onConflictDoUpdate({ target: userPreferences.userId, set: row })

    if (courseRows.length || lessonRows.length || newDays.length) log('info', 'progress.saved', { userId, courses: courseRows.length, lessons: lessonRows.length, days: newDays.length })
    return {
      ok: true,
      progress: nextProgress,
      activity: [...diary.values()],
      library: nextLibrary,
      preferences,
      firstLessonDay,
      updatedAt: now.getTime(),
      ...(locked.length ? { locked } : {}),
    }
  })
}

export async function clearLearnerProgress(db: Db, userId: string): Promise<void> {
  // A sync already running finishes first, so it cannot put half the progress back.
  await inTurn(db, userId, async tx => {
    for (const table of [lessonActivity, lessonProgress, courseProgress, userLibrary, userPreferences, learnerProgressV1])
      await tx.delete(table).where(eq(table.userId, userId))
  })
}
