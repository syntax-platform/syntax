# Prune dead legacy code and modularize SiteApp

Blueprint for Slice 3 of `arch/data-layer-v3` (extending `arch/data-layer-v2`).

## What this part is for, and not for

- **For:** Removing genuinely dead, zero-reference files discovered by an import-graph audit across `src/site/` (`src/site/create/ChatPicture.tsx`, `src/site/sema/useGlance.ts`, `src/site/sema/pixel/useProfileSema.ts`).
- **For:** Extracting self-contained non-UI hooks out of `src/site/SiteApp.tsx` so preferences/cloud-sync state, browser environment listeners, keep-alive tab scroll memory, and route side effects each live in one focused, testable module.
- **Not for:** Deleting live legacy surfaces still referenced by tests or routes (`create/flow/`, `create/drafts/`, `create/aiWindow/`, `src/site/ai/`), touching Create workspace/space or Connect route hooks, or changing any route contract or router hook.

## Files and exports

1. Deleted dead files (zero references across `src/`, `server/`, and `scripts/`):
   - `src/site/create/ChatPicture.tsx`
   - `src/site/sema/useGlance.ts`
   - `src/site/sema/pixel/useProfileSema.ts`
2. `src/site/core/useSitePreferences.ts`
   - `useSitePreferences(installedCourseCount: number)`
   - Owns `colorMode`, `resolvedTheme`, `setColorMode`, `prefs`, `showSema`, `patchPrefs`, `soundOn`, `updateSound`, `hasEverHadCourse`, and `resetAllSettings`.
3. `src/site/core/useAppEnvironment.ts`
   - `useAppEnvironment(channel: SyntaxChannel, isOfflineOverride?: boolean)`
   - Owns channel log binding, startup logging, offline shell registration, global `error` and `unhandledrejection` logging, and `online`/`offline` status.
4. `src/site/frame/useTabScrollMemory.ts`
   - `useTabScrollMemory({ activeKeepAliveTab, routePageKey, preloadLibraryOnIdle, preloadProfile })`
   - Owns keep-alive tab mounting (`mountedTabs`), calm idle pre-mounting, passive scroll tracking, scroll restoration, and `handleTabScrollTop`.
5. `src/site/frame/useRouteEffects.ts` (new)
   - `useRouteEffects({ route, searchString, channel, installedCourses, searchLessons, matchedRouteCourse, onClearSearch })`
   - Owns `settingsOrigin`, `courseOrigin`, `openedLessonFromCourse`, `handleSettingsEntryWithoutTab`, route-change logging, search clearing on navigation (preserving Library search when moving between Library and a course), Create return-path memory, document title sync, and recording course/lesson opened progress and recent searches.
6. `src/site/SiteApp.tsx`
   - Calls the four hooks in place of the inline effects and state blocks and removes dead local variables (`hasEverHadCourse`, `currentFullRoute`). All route definitions, router hooks, and props remain unchanged.
7. `src/site/core/useSitePreferences.test.tsx` and `src/site/frame/useRouteEffects.test.tsx`
   - Test preference updates, `CLOUD_SYNC_APPLIED_EVENT`, route-change search clearing, document title syncing, and unlocked vs locked lesson open recording.

## Two alternatives considered

1. **Delete `create/flow/` and `create/drafts/` immediately:** Would break `create-flow.test.tsx`, `create-drafts.test.ts`, `glue-drafts.test.ts`, `devStates.ts`, and `CreateApp.tsx` (which still opens saved drafts per N160). Keeping referenced modules and pruning only proven dead files keeps every test green.
2. **Split `SiteApp.tsx` by route subtrees:** Risks overlapping with the parallel UI Overhaul branch (`feat/ui-overhaul-v3`) on Home/Library/Community/Connect/Create. Extracting core/frame hooks keeps `SiteApp.tsx` edits minimal and conflict-free.
