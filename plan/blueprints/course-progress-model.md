# Blueprint: unified course progress, recency and metadata model

## 1. What this part is for

Provide one authoritative client model (`src/site/courses/progressModel.ts`) for course progress, play recency (`lastPlayedAt`), finish history, course status (`not-started`, `in-progress`, `finished`), and course provenance (`origin`, `createdAt`, `addedAt`), with lossless reading and migration from all existing browser storage keys.

Not for: storing course documents, communicating with the course server, or changing how Profile or the Profile menu looks.

## 2. Files added or updated

- `src/site/courses/progressModel.ts` (new): single authoritative reader, normalizer, status deriver, and migration bridge across `syntax.site.progress.v1`, `syntax.home.recency.v1`, `syntax.lesson-activity.v1`, and `syntax.lesson.loop.v1`.
- `src/site/courses/types.ts` (updated): adds `CourseOrigin` (`'ai' | 'you' | 'community' | 'syntax'`), `CourseStatus` (`'not-started' | 'in-progress' | 'finished'`), `lastPlayedAt?: number | null` on `SiteCourseProgress`, and `createdAt?: number` / `origin?: CourseOrigin` on `SiteCourse` and `SiteExtensionRecord`.
- `src/site/courses/deviceStore.ts` (updated): writes `lastPlayedAt` on lesson play/finish, keeps `lastOpenedAt` on course view, persists optional `createdAt` and `origin` on extension records, and uses `progressModel.ts` for lossless normalization and legacy recency migration.
- `src/site/courses/fromDoc.ts` (updated): populates `createdAt`, `addedAt`, `origin`, and normalized `progress` (including `lastPlayedAt`) on `SiteCourse`.
- `src/site/courses/index.ts` (updated): re-exports `progressModel.ts` and attaches `createdAt`, `origin`, and normalized `progress` when building `SiteCourse`.
- `src/site/core/sync/cloudSchema.ts` (updated): accepts optional `lastPlayedAt` in `CloudCourseProgressEntry` without breaking older Clerk payloads.
- `src/site/library/libraryModel.ts`, `src/site/library/libraryData.ts`, `src/site/library/yours.ts`, `src/site/library/lessonOrigin.ts`, `src/site/home/homeData.ts`, `src/site/home/homePlan.ts` (updated): consume `lastPlayedAt`, `createdAt`, `origin`, and `deriveCourseStatus` directly instead of re-deriving status or regex-matching `author`.
- `src/site/courses/progressModel.test.ts` (new): unit and migration tests.

## 3. Exports and signatures

`src/site/courses/progressModel.ts`:

- `export const EMPTY_COURSE_PROGRESS: SiteCourseProgress`
- `export function readLegacyRecencyOpenedMap(): Record<string, { at: number; lessonId: string | null }>`
  Reads legacy `lastOpenedByCourse` entries from `syntax.home.recency.v1` if present, without mutating or deleting them.
- `export function normalizeCourseProgress(raw: unknown, legacy?: { at: number; lessonId: string | null }): SiteCourseProgress`
  Normalizes one progress record. Preserves explicit `lastPlayedAt`. For older saved records without `lastPlayedAt`, infers `lastPlayedAt = lastOpenedAt ?? finishedAt ?? legacy?.at ?? null` only when `completedLessonIds.length > 0 || lastOpenedLessonId !== null || finishedAt !== null`; otherwise `null`.
- `export function mergeCourseProgressEntries(local: SiteCourseProgress | undefined, remote: Partial<SiteCourseProgress>): SiteCourseProgress`
  Monotonic merge: unions `completedLessonIds`, takes latest `lastOpenedAt` and `lastPlayedAt`, keeps earliest known `finishedAt`.
- `export function resolveCourseProgressForLessons(lessons: readonly { id: string }[], saved: SiteCourseProgress | undefined): SiteCourseProgress`
  Filters `completedLessonIds` against current lesson ids and computes `finishedAt`.
- `export function hasPlayedCourse(course: Pick<SiteCourse, 'lessons' | 'progress'>): boolean`
  True when at least one lesson is finished, `lastPlayedAt` is set, or `lastOpenedLessonId` is set.
- `export function deriveCourseStatus(course: Pick<SiteCourse, 'lessons' | 'progress'>): CourseStatus`
  Single source of truth for `'finished' | 'in-progress' | 'not-started'`.
- `export function inferCourseOrigin(input: { isOfficial: boolean; explicitOrigin?: CourseOrigin; source?: SiteExtensionRecord['source']; author?: string }): CourseOrigin`
  Returns explicit `origin` if valid, else `'syntax'` for official courses, `'community'` for `'file'` or `'link'` imports, `'ai'` when author indicates AI creation, else `'you'`.
- `export function courseActivityTimestamp(course: { lastPlayedAt?: number | null; lastOpenedAt?: number | null; createdAt?: number; addedAt: number; origin?: CourseOrigin }): number`
  Computes the recency timestamp used for sorting: `Math.max(lastPlayedAt ?? 0, origin === 'ai' ? (createdAt || addedAt) : 0, lastOpenedAt ?? 0)`.

`src/site/courses/deviceStore.ts`:

- `export function recordCourseLessonPlayed(courseId: string, lessonId: string, at?: number): void`
- `export function recordCourseViewed(courseId: string, at?: number): void`
- `export function recordCourseProgressOpened(courseId: string, lessonId?: string): void`
  Backwards-compatible wrapper: calls `recordCourseLessonPlayed` when `lessonId` is passed, `recordCourseViewed` when omitted.

## 4. Key rules and edge cases

1. **Saved progress is never lost.** Reading `syntax.site.progress.v1` also consults legacy `lastOpenedByCourse` in `syntax.home.recency.v1` when a course has no newer timestamp in `syntax.site.progress.v1`. Existing keys keep their names and remain readable by older builds.
2. **Viewing a course is not playing a lesson.** Opening `/course/:id` calls `recordCourseViewed(courseId)`, updating `lastOpenedAt` without setting `lastPlayedAt` or marking the course `in-progress`. Entering or finishing a lesson updates both `lastPlayedAt` and `lastOpenedAt`.
3. **Newly AI-made courses surface first.** A course installed with `origin: 'ai'` and `createdAt` ranks ahead of older unplayed courses in `Not Started`, and ahead of courses played earlier in `Recently Opened` (`recent` sort).
4. **Corrupted storage never throws.** Invalid JSON or non-object entries fall back cleanly via `setAside`.

## 5. Dependencies

- `progressModel.ts` depends only on `types.ts`, `finishedLessons.ts`, and `activityStore.ts` constants.
- `deviceStore.ts`, `fromDoc.ts`, `index.ts`, `libraryModel.ts`, `libraryData.ts`, `homeData.ts`, and `cloudSchema.ts` may depend on `progressModel.ts`.

## 6. Alternatives considered

1. **Create a new `syntax.site.progress.v2` key and delete v1.** Rejected: breaks older cached tabs and Clerk sync payloads that expect v1, and risks losing progress during rollbacks (COUNCIL.md seat 7).
2. **Keep `lastOpenedAt` as the only timestamp and guess whether a lesson was played.** Rejected: viewing a course page without starting a lesson wrongly marks it `in-progress` and crowds out real in-progress courses on Home and Library.

## 7. Tests

`src/site/courses/progressModel.test.ts` proves:
- Lossless migration of legacy `syntax.home.recency.v1` (`lastOpenedByCourse`) and pre-`lastPlayedAt` `syntax.site.progress.v1` entries.
- `recordCourseViewed` updates `lastOpenedAt` without setting `lastPlayedAt` or marking the course `in-progress`.
- `recordCourseLessonPlayed` and `markCourseLessonFinished` set `lastPlayedAt` and mark the course `in-progress` / `finished`.
- `deriveCourseStatus` agrees across `not-started`, `in-progress`, and `finished` cases.
- `origin` and `createdAt` round-trip through `installSiteExtension` and surface a newly AI-made course first in Library sorting.
- Existing `olderShapes.test.ts`, `library.test.tsx`, `home-tabbar.test.tsx`, `glue-progress.test.ts`, and `clerk-auth.test.tsx` stay green.
