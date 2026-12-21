// Normalized per-user learner progress, finish diary, Library, and preferences.
// Reads and writes user_preferences, user_library, course_progress, lesson_progress, and
// lesson_activity inside transactions while preserving 100% backwards-compatible JSON snapshots
// and enforcing server-level lesson lock rules from @syntax-platform/course.
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import { findLockedLessonViolation } from '@syntax-platform/course'
import type { Db } from './db/index.ts'
import {
  courseProgress,
  lessonActivity,
  lessonProgress,
  userLibrary,
  userPreferences,
  type StoredActivityEntry,
  type StoredCourseProgress,
  type StoredLearnerPreferences,
} from './db/schema.ts'
import { fromMsOrNull, toMsOrNull } from './db/time.ts'
import type { Done } from './events.ts'
import { lessonLockedFail, resolveProgressionCourse } from './locks.ts'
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
}

function emptySnapshot(): LearnerProgressSnapshot {
  return {
    progress: {},
    activity: [],
    library: [],
    preferences: {},
    firstLessonDay: null,
    updatedAt: null,
  }
}

function preferencesFromRow(row: typeof userPreferences.$inferSelect | undefined): StoredLearnerPreferences {
  if (!row) return {}
  const prefs: NonNullable<StoredLearnerPreferences['prefs']> = {}
  if (row.logoClickTarget !== null) prefs.logoClickTarget = row.logoClickTarget
  if (row.showSema !== null) prefs.showSema = row.showSema
  if (row.semaShape !== null) prefs.semaShape = row.semaShape
  if (row.semaTail !== null) prefs.semaTail = row.semaTail
  if (row.semaExpression !== null) prefs.semaExpression = row.semaExpression

  const out: StoredLearnerPreferences = {}
  if (row.theme !== null) out.theme = row.theme
  if (row.soundOn !== null) out.soundOn = row.soundOn
  if (row.homeLayout !== null) out.homeLayout = row.homeLayout
  if (Object.keys(prefs).length > 0) out.prefs = prefs
  const prefsTs = toMsOrNull(row.prefsUpdatedAt)
  if (prefsTs !== null) out.updatedAt = prefsTs
  return out
}

function mergeProgressEntry(
  base: StoredCourseProgress | undefined,
  incoming: StoredCourseProgress,
): StoredCourseProgress {
  if (!base) {
    return {
      completedLessonIds: Array.from(new Set(incoming.completedLessonIds)),
      lastOpenedLessonId: incoming.lastOpenedLessonId ?? null,
      lastOpenedAt: incoming.lastOpenedAt ?? null,
      lastPlayedAt: incoming.lastPlayedAt ?? null,
      finishedAt: incoming.finishedAt ?? null,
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
  return {
    ...cur,
    ...incoming,
    prefs: cur.prefs || incoming.prefs ? { ...(cur.prefs ?? {}), ...(incoming.prefs ?? {}) } : undefined,
    updatedAt: Math.max(baseTs, incTs) || null,
  }
}

function deduplicateActivity(records: readonly StoredActivityEntry[]): StoredActivityEntry[] {
  const seen = new Map<string, StoredActivityEntry>()
  for (const rec of records) {
    seen.set(`${rec.courseId}::${rec.lessonId}::${rec.localDay}`, {
      courseId: rec.courseId,
      lessonId: rec.lessonId,
      localDay: rec.localDay,
    })
  }
  return Array.from(seen.values())
}

async function readSnapshotFrom(
  db: Pick<Db, 'select'>,
  userId: string,
): Promise<{
  snapshot: LearnerProgressSnapshot
  existingLessonRows: Map<string, Set<string>>
}> {
  const [prefRows, libraryRows, courseRows, lessonRows, activityRows] = await Promise.all([
    db.select().from(userPreferences).where(eq(userPreferences.userId, userId)),
    db
      .select()
      .from(userLibrary)
      .where(and(eq(userLibrary.userId, userId), isNull(userLibrary.removedAt)))
      .orderBy(asc(userLibrary.position), asc(userLibrary.addedAt)),
    db.select().from(courseProgress).where(eq(courseProgress.userId, userId)),
    db.select().from(lessonProgress).where(eq(lessonProgress.userId, userId)),
    db
      .select()
      .from(lessonActivity)
      .where(eq(lessonActivity.userId, userId))
      .orderBy(asc(lessonActivity.localDay), asc(lessonActivity.courseId), asc(lessonActivity.lessonId)),
  ])

  const prefRow = prefRows[0]
  if (
    !prefRow &&
    libraryRows.length === 0 &&
    courseRows.length === 0 &&
    lessonRows.length === 0 &&
    activityRows.length === 0
  ) {
    return { snapshot: emptySnapshot(), existingLessonRows: new Map() }
  }

  const completedByCourse = new Map<string, string[]>()
  const inProgressByCourse = new Map<string, Set<string>>()
  for (const row of lessonRows) {
    if (row.status === 'completed') {
      const list = completedByCourse.get(row.courseId) ?? []
      list.push(row.lessonId)
      completedByCourse.set(row.courseId, list)
    } else {
      const set = inProgressByCourse.get(row.courseId) ?? new Set<string>()
      set.add(row.lessonId)
      inProgressByCourse.set(row.courseId, set)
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
    progress[courseId] = {
      completedLessonIds: completedByCourse.get(courseId) ?? [],
      lastOpenedLessonId: cRow?.lastOpenedLessonId ?? null,
      lastOpenedAt: toMsOrNull(cRow?.lastOpenedAt),
      lastPlayedAt: toMsOrNull(cRow?.lastPlayedAt),
      finishedAt: toMsOrNull(cRow?.finishedAt),
    }
    if (cRow?.lastOpenedLessonId) {
      const set = inProgressByCourse.get(courseId) ?? new Set<string>()
      set.add(cRow.lastOpenedLessonId)
      inProgressByCourse.set(courseId, set)
    }
  }

  const activity: StoredActivityEntry[] = activityRows.map(row => ({
    courseId: row.courseId,
    lessonId: row.lessonId,
    localDay: row.localDay,
  }))
  const library = libraryRows.map(row => row.courseId)
  const preferences = preferencesFromRow(prefRow)
  const firstLessonDay = prefRow?.firstLessonDay ?? null

  let updatedAt = toMsOrNull(prefRow?.progressUpdatedAt)
  if (updatedAt === null) {
    const timestamps = [
      prefRow?.updatedAt.getTime(),
      ...libraryRows.map(r => r.updatedAt.getTime()),
      ...courseRows.map(r => r.updatedAt.getTime()),
      ...lessonRows.map(r => r.updatedAt.getTime()),
      ...activityRows.map(r => r.finishedAt.getTime()),
    ].filter((v): v is number => typeof v === 'number')
    updatedAt = timestamps.length ? Math.max(...timestamps) : null
  }

  return {
    snapshot: {
      progress,
      activity,
      library,
      preferences,
      firstLessonDay,
      updatedAt,
    },
    existingLessonRows: inProgressByCourse,
  }
}

export async function readLearnerProgress(db: Db, userId: string): Promise<LearnerProgressSnapshot> {
  const { snapshot } = await readSnapshotFrom(db, userId)
  return snapshot
}

export async function syncLearnerProgress(
  db: Db,
  userId: string,
  patch: LearnerProgressPatch,
): Promise<Done<LearnerProgressSnapshot>> {
  return db.transaction(async tx => {
    // Serialize simultaneous syncs for the same learner across server instances.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'learner-progress:' + userId}))`)
    await ensureUser(tx, userId)

    const { snapshot: current, existingLessonRows } = await readSnapshotFrom(tx, userId)

    // Enforce lesson progression locks on every course known to the server (Postgres or built-in).
    const activityByCourse = new Map<string, string[]>()
    for (const act of patch.activity ?? []) {
      const list = activityByCourse.get(act.courseId) ?? []
      list.push(act.lessonId)
      activityByCourse.set(act.courseId, list)
    }
    const touchedCourseIds = new Set<string>([
      ...Object.keys(patch.progress ?? {}),
      ...activityByCourse.keys(),
    ])

    for (const courseId of touchedCourseIds) {
      const resolved = await resolveProgressionCourse(tx, courseId, userId)
      if (!resolved) continue
      const existingCompleted = current.progress[courseId]?.completedLessonIds ?? []
      const incomingEntry = patch.progress?.[courseId]
      const incomingCompleted = incomingEntry?.completedLessonIds ?? []
      const incomingTouched: string[] = [
        ...(incomingEntry?.lastOpenedLessonId ? [incomingEntry.lastOpenedLessonId] : []),
        ...(activityByCourse.get(courseId) ?? []),
      ]
      const violation = findLockedLessonViolation(
        resolved.doc,
        existingCompleted,
        incomingCompleted,
        incomingTouched,
        {
          isAuthor: resolved.isAuthor,
          alreadyUnlockedIds: existingLessonRows.get(courseId),
        },
      )
      if (violation) {
        log('warn', 'progress.lesson_locked', {
          userId,
          courseId,
          lessonId: violation.lessonId,
          prerequisiteId: violation.prerequisite.id,
        })
        return lessonLockedFail(courseId, violation.lessonId, violation.prerequisite)
      }
    }

    const now = new Date()
    const nowMs = now.getTime()

    const nextProgress: Record<string, StoredCourseProgress> = { ...current.progress }
    for (const [courseId, entry] of Object.entries(patch.progress ?? {})) {
      const merged = mergeProgressEntry(nextProgress[courseId], entry)
      nextProgress[courseId] = merged

      const lastOpenedAt = fromMsOrNull(merged.lastOpenedAt)
      const lastPlayedAt = fromMsOrNull(merged.lastPlayedAt)
      const finishedAt = fromMsOrNull(merged.finishedAt)

      await tx
        .insert(courseProgress)
        .values({
          userId,
          courseId,
          lastOpenedLessonId: merged.lastOpenedLessonId ?? null,
          lastOpenedAt,
          lastPlayedAt,
          finishedAt,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [courseProgress.userId, courseProgress.courseId],
          set: {
            lastOpenedLessonId: merged.lastOpenedLessonId ?? null,
            lastOpenedAt,
            lastPlayedAt,
            finishedAt,
            updatedAt: now,
          },
        })

      const completedSet = new Set(merged.completedLessonIds)
      if (merged.completedLessonIds.length > 0) {
        const completedRows = merged.completedLessonIds.map(lessonId => ({
          userId,
          courseId,
          lessonId,
          status: 'completed' as const,
          completedAt: finishedAt ?? lastPlayedAt ?? now,
          lastOpenedAt: merged.lastOpenedLessonId === lessonId ? lastOpenedAt : null,
          lastPlayedAt: merged.lastOpenedLessonId === lessonId ? lastPlayedAt : null,
          updatedAt: now,
        }))
        await tx
          .insert(lessonProgress)
          .values(completedRows)
          .onConflictDoUpdate({
            target: [lessonProgress.userId, lessonProgress.courseId, lessonProgress.lessonId],
            set: {
              status: 'completed',
              completedAt: sql`coalesce(${lessonProgress.completedAt}, excluded.completed_at)`,
              lastOpenedAt: sql`coalesce(excluded.last_opened_at, ${lessonProgress.lastOpenedAt})`,
              lastPlayedAt: sql`coalesce(excluded.last_played_at, ${lessonProgress.lastPlayedAt})`,
              updatedAt: now,
            },
          })
      }

      if (merged.lastOpenedLessonId && !completedSet.has(merged.lastOpenedLessonId)) {
        await tx
          .insert(lessonProgress)
          .values({
            userId,
            courseId,
            lessonId: merged.lastOpenedLessonId,
            status: 'in_progress',
            lastOpenedAt,
            lastPlayedAt,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [lessonProgress.userId, lessonProgress.courseId, lessonProgress.lessonId],
            set: {
              lastOpenedAt: sql`coalesce(excluded.last_opened_at, ${lessonProgress.lastOpenedAt})`,
              lastPlayedAt: sql`coalesce(excluded.last_played_at, ${lessonProgress.lastPlayedAt})`,
              updatedAt: now,
            },
          })
      }
    }

    const incomingActivity = deduplicateActivity(patch.activity ?? [])
    if (incomingActivity.length > 0) {
      await tx
        .insert(lessonActivity)
        .values(
          incomingActivity.map(rec => ({
            userId,
            courseId: rec.courseId,
            lessonId: rec.lessonId,
            localDay: rec.localDay,
            finishedAt: now,
          })),
        )
        .onConflictDoNothing({
          target: [
            lessonActivity.userId,
            lessonActivity.courseId,
            lessonActivity.lessonId,
            lessonActivity.localDay,
          ],
        })
    }
    const nextActivity = deduplicateActivity([...current.activity, ...incomingActivity])

    let nextLibrary = current.library
    if (patch.library !== undefined) {
      nextLibrary = Array.from(new Set(patch.library))
      const keep = new Set(nextLibrary)
      const existingActive = await tx
        .select({ courseId: userLibrary.courseId })
        .from(userLibrary)
        .where(and(eq(userLibrary.userId, userId), isNull(userLibrary.removedAt)))
      for (const row of existingActive) {
        if (!keep.has(row.courseId)) {
          await tx
            .update(userLibrary)
            .set({ removedAt: now, updatedAt: now })
            .where(and(eq(userLibrary.userId, userId), eq(userLibrary.courseId, row.courseId)))
        }
      }
      for (let i = 0; i < nextLibrary.length; i++) {
        const courseId = nextLibrary[i]!
        await tx
          .insert(userLibrary)
          .values({
            userId,
            courseId,
            source: 'official',
            position: i,
            addedAt: now,
            removedAt: null,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [userLibrary.userId, userLibrary.courseId],
            set: {
              position: i,
              removedAt: null,
              updatedAt: now,
            },
          })
      }
    }

    const nextPreferences = mergePreferences(current.preferences, patch.preferences)
    const nextFirstLessonDay =
      current.firstLessonDay && patch.firstLessonDay
        ? current.firstLessonDay < patch.firstLessonDay
          ? current.firstLessonDay
          : patch.firstLessonDay
        : (current.firstLessonDay ?? patch.firstLessonDay ?? null)

    await tx
      .insert(userPreferences)
      .values({
        userId,
        theme: nextPreferences.theme ?? null,
        soundOn: nextPreferences.soundOn ?? null,
        homeLayout: nextPreferences.homeLayout ?? null,
        logoClickTarget: nextPreferences.prefs?.logoClickTarget ?? null,
        showSema: nextPreferences.prefs?.showSema ?? null,
        semaShape: nextPreferences.prefs?.semaShape ?? null,
        semaTail: nextPreferences.prefs?.semaTail ?? null,
        semaExpression: nextPreferences.prefs?.semaExpression ?? null,
        firstLessonDay: nextFirstLessonDay,
        prefsUpdatedAt: fromMsOrNull(nextPreferences.updatedAt),
        progressUpdatedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          theme: nextPreferences.theme ?? null,
          soundOn: nextPreferences.soundOn ?? null,
          homeLayout: nextPreferences.homeLayout ?? null,
          logoClickTarget: nextPreferences.prefs?.logoClickTarget ?? null,
          showSema: nextPreferences.prefs?.showSema ?? null,
          semaShape: nextPreferences.prefs?.semaShape ?? null,
          semaTail: nextPreferences.prefs?.semaTail ?? null,
          semaExpression: nextPreferences.prefs?.semaExpression ?? null,
          firstLessonDay: nextFirstLessonDay,
          prefsUpdatedAt: fromMsOrNull(nextPreferences.updatedAt),
          progressUpdatedAt: now,
          updatedAt: now,
        },
      })

    return {
      ok: true,
      progress: nextProgress,
      activity: nextActivity,
      library: nextLibrary,
      preferences: nextPreferences,
      firstLessonDay: nextFirstLessonDay,
      updatedAt: nowMs,
    }
  })
}

export async function clearLearnerProgress(db: Db, userId: string): Promise<void> {
  await db.transaction(async tx => {
    await Promise.all([
      tx.delete(lessonActivity).where(eq(lessonActivity.userId, userId)),
      tx.delete(lessonProgress).where(eq(lessonProgress.userId, userId)),
      tx.delete(courseProgress).where(eq(courseProgress.userId, userId)),
      tx.delete(userLibrary).where(eq(userLibrary.userId, userId)),
      tx.delete(userPreferences).where(eq(userPreferences.userId, userId)),
    ])
  })
}
