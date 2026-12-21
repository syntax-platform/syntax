// Authoritative server-side learner progress, finish diary, official Library list, and preferences.
// Replaces Clerk's 8 KB unsafeMetadata ceiling with lossless transactional merges in Postgres.
import { eq, sql } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import {
  learnerProgress,
  type StoredActivityEntry,
  type StoredCourseProgress,
  type StoredLearnerPreferences,
} from './db/schema.ts'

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

export async function readLearnerProgress(db: Db, userId: string): Promise<LearnerProgressSnapshot> {
  const [row] = await db
    .select()
    .from(learnerProgress)
    .where(eq(learnerProgress.userId, userId))
  if (!row) return emptySnapshot()
  return {
    progress: row.progress ?? {},
    activity: row.activity ?? [],
    library: row.library ?? [],
    preferences: row.preferences ?? {},
    firstLessonDay: row.firstLessonDay ?? null,
    updatedAt: row.updatedAt,
  }
}

export async function syncLearnerProgress(
  db: Db,
  userId: string,
  patch: LearnerProgressPatch,
): Promise<LearnerProgressSnapshot> {
  return db.transaction(async tx => {
    // Serialize simultaneous syncs for the same learner across server instances.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'learner-progress:' + userId}))`)
    const [row] = await tx
      .select()
      .from(learnerProgress)
      .where(eq(learnerProgress.userId, userId))
    const current: LearnerProgressSnapshot = row
      ? {
          progress: row.progress ?? {},
          activity: row.activity ?? [],
          library: row.library ?? [],
          preferences: row.preferences ?? {},
          firstLessonDay: row.firstLessonDay ?? null,
          updatedAt: row.updatedAt,
        }
      : emptySnapshot()

    const nextProgress: Record<string, StoredCourseProgress> = { ...current.progress }
    for (const [courseId, entry] of Object.entries(patch.progress ?? {})) {
      nextProgress[courseId] = mergeProgressEntry(nextProgress[courseId], entry)
    }

    const nextActivity = deduplicateActivity([...current.activity, ...(patch.activity ?? [])])
    const nextLibrary =
      patch.library !== undefined
        ? Array.from(new Set(patch.library))
        : current.library
    const nextPreferences = mergePreferences(current.preferences, patch.preferences)
    const nextFirstLessonDay =
      current.firstLessonDay && patch.firstLessonDay
        ? current.firstLessonDay < patch.firstLessonDay
          ? current.firstLessonDay
          : patch.firstLessonDay
        : (current.firstLessonDay ?? patch.firstLessonDay ?? null)

    const updatedAt = Date.now()
    await tx
      .insert(learnerProgress)
      .values({
        userId,
        progress: nextProgress,
        activity: nextActivity,
        library: nextLibrary,
        preferences: nextPreferences,
        firstLessonDay: nextFirstLessonDay,
        updatedAt,
      })
      .onConflictDoUpdate({
        target: learnerProgress.userId,
        set: {
          progress: nextProgress,
          activity: nextActivity,
          library: nextLibrary,
          preferences: nextPreferences,
          firstLessonDay: nextFirstLessonDay,
          updatedAt,
        },
      })

    return {
      progress: nextProgress,
      activity: nextActivity,
      library: nextLibrary,
      preferences: nextPreferences,
      firstLessonDay: nextFirstLessonDay,
      updatedAt,
    }
  })
}

export async function clearLearnerProgress(db: Db, userId: string): Promise<void> {
  await db.delete(learnerProgress).where(eq(learnerProgress.userId, userId))
}
