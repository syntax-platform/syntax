# Clean course and extension storage boundary

Blueprint for Slice 2 of `arch/data-layer-v2`.

## What this part is for, and not for

- **For:** Separating typed course and tool selectors and single-writer mutations in `src/site/courses/courseSelectors.ts` so screens and services never dig into raw `syntax.site.extensions.v1` arrays or duplicate course metadata derivation.
- **For:** Making official-course document resolution explicit (`resolveCourseDocument`) instead of hiding it inside `extensionToSiteCourse`.
- **Not for:** Changing the storage schema of `syntax.site.extensions.v1` or removing any existing export from `deviceStore.ts` or `courses/index.ts` (all existing callers and tests stay backwards-compatible).

## Files and exports

1. `src/site/courses/courseSelectors.ts` (new)
   - `ResolvedCourseDocument`: `{ doc: CourseDoc; isOfficial: boolean; maker: Maker | null | undefined; author?: string; quietLine?: string }`
   - `resolveCourseDocument(record: SiteExtensionRecord): ResolvedCourseDocument`
   - `recordToSiteCourse(record: SiteExtensionRecord, progressMap?: Record<string, SiteCourseProgress>): SiteCourse`
   - Typed read selectors (separating courses from tools):
     - `readInstalledCourseRecords(): SiteExtensionRecord[]`
     - `readInstalledToolRecords(): SiteExtensionRecord[]`
     - `findInstalledCourseById(id: string): SiteExtensionRecord | undefined`
     - `findInstalledCourseByServerId(serverId: string): SiteExtensionRecord | undefined`
     - `readOfficialInstalledCourseRecords(excludeLeftLibrary?: boolean): SiteExtensionRecord[]`
     - `readInstalledCourseIds(): Set<string>`
   - Single-writer mutation wrappers:
     - `upsertInstalledCourse(input: Omit<InstallSiteExtensionInput, 'kind'>)`
     - `upsertInstalledTool(input: Omit<InstallSiteExtensionInput, 'kind' | 'doc' | 'lessons' | 'cover'>)`
     - `removeInstalledCourse(id: string): boolean`
     - `setInstalledCourseEnabled(id: string, enabled: boolean): boolean`
2. `src/site/courses/index.ts`
   - Re-export `courseSelectors.ts` and use `readInstalledCourseRecords()` and `recordToSiteCourse()` inside `getSiteCourses()`.
3. Callers updated to use typed selectors instead of scanning `readInstalledExtensions()` manually:
   - `src/site/courses/accountLibrary.ts`
   - `src/site/courses/courseIds.ts`
   - `src/site/courses/installCourse.ts`
   - `src/site/courses/serverCourses.ts`
   - `src/site/ai/openPlace.ts`
   - `src/site/ai/serverSource.ts`
4. `src/site/courses/courseSelectors.test.ts` (new)
   - Verifies course vs tool separation, lookup by local id and server id, explicit official document override via `resolveCourseDocument`, and single-writer mutations.

## Edge cases

- **Official course updates:** If an older record stored a frozen `doc` for an official course id, `resolveCourseDocument` resolves the live bundled file (`isOfficial: true`, `maker: SYNTAX_MAKER`, `origin: 'builtin'`).
- **Legacy records without `doc`:** `resolveCourseDocument` upgrades via `docFromLegacy(record)` so progress against older lesson ids continues to match.
- **Tools vs courses:** `readInstalledCourseRecords()` and `findInstalledCourseById()` never return tool records; `readInstalledToolRecords()` never returns course records.

## Two alternatives considered

1. **Split `syntax.site.extensions.v1` into two storage keys (`courses.v1` and `tools.v1`):** Requires another storage migration and breaks existing tests and older tabs that inspect `syntax.site.extensions.v1`. Keeping one storage key behind clean typed selectors gives the boundary benefit with zero migration risk.
2. **Inline helpers directly inside `deviceStore.ts`:** `deviceStore.ts` is already 550+ lines; putting typed selectors and explicit document resolution in `courseSelectors.ts` keeps storage persistence and derived read models cleanly separated.
