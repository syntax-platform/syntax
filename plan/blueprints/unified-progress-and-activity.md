# Unified progress, recency, finished lessons and course metadata

Blueprint for Slice 1 of `arch/data-layer-v2`.

## What this part is for, and not for

- **For:** Putting all client-side course progress, lesson-play recency, lesson finish diary, and derived course origin/timestamp metadata behind one authoritative store (`src/site/courses/courseStateStore.ts`), with 100% lossless migration from every older saved key (`syntax.site.progress.v1`, `syntax.home.recency.v1`, `syntax.lesson-activity.v1`, and `syntax.lesson.loop.v1`).
- **For:** Giving Home and Library clean, additive derived fields and selectors:
  - `lastPlayedAt` (set only when a learner opens or finishes a lesson, distinct from viewing a course page or adding a course),
  - `createdAt` / `addedAt`,
  - `origin` (`'madeWithAi' | 'community' | 'builtin' | 'imported'`) so newly AI-created courses can surface first cleanly.
- **Not for:** Changing any UI component in `src/site/home/`, `src/site/library/`, `src/site/community/`, `src/site/profile/`, or `src/site/create/space/`. Those screens keep working through existing exports and can adopt the new fields incrementally.

## Files and exports

1. `src/site/core/storage/saved.ts`
   - Register `{ key: 'syntax.course.state.v1', group: 'learning' }` in `SAVED`.
2. `src/site/courses/types.ts`
   - Add `CourseOrigin = 'madeWithAi' | 'community' | 'builtin' | 'imported'`.
   - Extend `SiteCourseProgress` with additive `lastPlayedAt?: number | null`.
   - Extend `SiteCourse` with additive `createdAt?: number` and `origin?: CourseOrigin`.
   - Extend `SiteExtensionRecord` with additive `createdAt?: number` and `origin?: CourseOrigin`.
3. `src/site/courses/courseStateStore.ts` (new, authoritative store)
   - `COURSE_STATE_STORAGE_KEY = 'syntax.course.state.v1'`
   - `UnifiedCourseState` (version 1): `{ version: 1, progress: Record<string, SiteCourseProgress>, activity: LessonFinishRecord[], firstLessonDay: string | null, lastFinished: RecentFinishTransition | null }`
   - `readUnifiedCourseState(): UnifiedCourseState`: reads `syntax.course.state.v1`, merges any unmigrated or newer entries from `syntax.site.progress.v1`, `syntax.home.recency.v1` (including legacy `lastOpenedByCourse`), and `syntax.lesson-activity.v1`, and reconciles finish records with `completedLessonIds` so the two never disagree.
   - `migrateLegacyCourseState(): UnifiedCourseState`: performs the lossless merge and persists `syntax.course.state.v1` when legacy data is present.
   - Single-writer mutations (each updates `syntax.course.state.v1` and mirrors legacy keys so existing readers and older tabs stay consistent):
     - `recordLessonPlayed(courseId, lessonId, at?)`
     - `recordCourseViewed(courseId, at?)`
     - `recordLessonFinishedInState(courseId, lessonId, totalLessons, localDay?, at?)`
     - `deleteCourseState(courseId)`
     - `mergeRemoteCourseProgressIntoState(remoteMap)`
     - `mergeRemoteActivityIntoState(remoteRecords)`
     - `clearUnifiedCourseState()`
     - `setHomeRecencyInState(patch)`
     - `consumeRecentFinishInState(courseId)`
   - Derived metadata helpers and selectors:
     - `deriveCourseOrigin(record: Pick<SiteExtensionRecord, 'origin' | 'isSample' | 'source' | 'serverId' | 'id'>): CourseOrigin`
     - `getCourseLastPlayedAt(course: Pick<SiteCourse, 'progress'>): number | null`
     - `getCourseCreatedAt(course: Pick<SiteCourse, 'createdAt' | 'addedAt'>): number`
     - `getCourseOrigin(course: Pick<SiteCourse, 'origin' | 'isSample'>): CourseOrigin`
     - `selectLibraryCoursesByPriority(courses: readonly SiteCourse[], now?: number): SiteCourse[]`
     - `selectHomeResumeCourse(courses: readonly SiteCourse[]): SiteCourse | null`
4. `src/site/courses/deviceStore.ts`, `src/site/courses/activityStore.ts`, `src/site/courses/fromDoc.ts`, `src/site/courses/index.ts`
   - Delegate progress, activity, and recency reads/writes through `courseStateStore.ts` while keeping every existing exported function name, parameter list, and return shape backwards-compatible.
   - `recordCourseProgressOpened(courseId, lessonId?)` delegates to `recordLessonPlayed` when `lessonId` is provided, and `recordCourseViewed` when `lessonId` is omitted.
5. `src/site/courses/courseStateStore.test.ts` (new unit tests)
   - Proves lossless migration from all legacy keys (`syntax.site.progress.v1`, `syntax.home.recency.v1` with `lastOpenedByCourse`, `syntax.lesson-activity.v1`).
   - Proves `lastPlayedAt` stays `null` when only viewing or adding a course, and updates when playing or finishing a lesson.
   - Proves `origin` and `createdAt` derivation and priority sorting (`madeWithAi` surfaces first cleanly).
   - Proves reconciliation between `completedLessonIds` and finish diary records, and clean deletion/reset.

## Data shapes and edge cases

- **Corrupted storage:** Invalid JSON or wrong shapes in `syntax.course.state.v1` are moved aside with `setAside()` and reconstructed from any readable legacy keys, never losing readable progress.
- **Legacy `lastOpenedByCourse`:** If `syntax.home.recency.v1` has `lastOpenedByCourse[courseId].at` newer than `syntax.site.progress.v1[courseId].lastOpenedAt`, the newer timestamp and `lessonId` win during migration.
- **Migrating `lastPlayedAt`:** Legacy progress entries that have `lastOpenedLessonId !== null` or `completedLessonIds.length > 0` derive `lastPlayedAt = lastOpenedAt ?? finishedAt ?? null`. Entries with neither keep `lastPlayedAt = null`.
- **Reconciling finishes:** If `syntax.lesson-activity.v1` records a finished lesson whose `courseId` is missing from `completedLessonIds`, migration keeps the finish record and ensures `completedLessonIds` includes it so no finished lesson is lost.
- **Test isolation:** If a test writes directly to `syntax.site.progress.v1` or `syntax.lesson-activity.v1` after clearing `localStorage`, `readUnifiedCourseState()` reads and merges those keys automatically.

## Dependencies

- Depends on: `src/site/core/storage/setAside.ts`, `src/site/core/log.ts`, `src/site/courses/types.ts`, `src/site/courses/realCourses.ts`.
- Depended on by: `src/site/courses/deviceStore.ts`, `src/site/courses/activityStore.ts`, `src/site/courses/index.ts`, and future Library/Home screens.

## Two alternatives considered

1. **Drop legacy keys immediately on write:** Simpler storage layout, but breaks existing tests that inspect `syntax.site.progress.v1` directly and breaks older open tabs that still read the old keys. Mirroring legacy keys on write costs a few lines and gives zero-breakage compatibility.
2. **Keep four separate stores and only add selectors:** Avoids a new key, but leaves "last opened" vs "last played" and finished-lesson reconciliation duplicated across `deviceStore.ts`, `activityStore.ts`, and `finishedLessons.ts`. One authoritative store removes the split at the source.
