# Prune dead legacy Create code and modularize SiteApp

Blueprint for Slice 3 of `arch/data-layer-v2`.

## What this part is for, and not for

- **For:** Removing genuinely dead, unreferenced files discovered by an import-graph audit of `src/site/create/` and `src/site/ai/` (`src/site/create/ChatPicture.tsx`).
- **For:** Extracting three self-contained hooks out of the 44 KB `src/site/SiteApp.tsx` so preferences/cloud-sync state, browser environment listeners, and keep-alive tab scroll memory each live in one focused, testable module.
- **Not for:** Deleting live legacy surfaces still referenced by tests or routes (`create/flow/`, `create/drafts/`, `create/aiWindow/`, `src/site/ai/`), touching Create workspace/space or Connect route hooks, or changing any route contract.

## Files and exports

1. Delete `src/site/create/ChatPicture.tsx` (zero references across `src/` and `scripts/`).
2. `src/site/core/useSitePreferences.ts` (new)
   - `useSitePreferences(installedCourseCount: number)`
   - Owns `colorMode`, `resolvedTheme`, `setColorMode`, `prefs`, `showSema`, `patchPrefs`, `soundOn`, `updateSound`, `hasEverHadCourse`, and `resetAllSettings`.
   - Subscribes to `CLOUD_SYNC_APPLIED_EVENT` to reload preferences when cloud sync applies, and calls `markCloudSyncDirty()` when theme, sound, or preferences change.
3. `src/site/core/useAppEnvironment.ts` (new)
   - `useAppEnvironment(channel: SyntaxChannel, isOfflineOverride?: boolean)`
   - Owns channel log binding, startup logging, offline shell registration, global `error` and `unhandledrejection` logging (ignoring harmless `ResizeObserver loop` notes), and `online`/`offline` status.
4. `src/site/frame/useTabScrollMemory.ts` (new)
   - `useTabScrollMemory({ activeKeepAliveTab, routePageKey, preloadLibraryOnIdle, preloadProfile })`
   - Owns keep-alive tab mounting (`mountedTabs`), calm idle pre-mounting (`whenCalm`), passive scroll tracking (zero layout reads during tab switches per N41), scroll restoration, and `handleTabScrollTop`.
5. `src/site/SiteApp.tsx`
   - Calls the three hooks in place of the inline effects and state blocks; all route definitions, Create/Connect hooks, and props remain unchanged.
6. `src/site/core/useSitePreferences.test.tsx` (new)
   - Tests preference updates, `resetAllSettings`, `CLOUD_SYNC_APPLIED_EVENT` reload, and `markCloudSyncDirty` dispatch.

## Two alternatives considered

1. **Delete `create/flow/` and `create/drafts/` immediately:** Would break `create-flow.test.tsx`, `create-drafts.test.ts`, `glue-drafts.test.ts`, `devStates.ts`, and `CreateApp.tsx` (which still opens saved drafts per N160). Keeping referenced modules and pruning only proven dead files keeps every test green.
2. **Split `SiteApp.tsx` by route subtrees:** Risks overlapping with the parallel UI Overhaul branch (`feat/ui-overhaul-v3`) on Home/Library/Community/Connect/Create. Extracting core/frame hooks keeps `SiteApp.tsx` edits minimal and conflict-free.
