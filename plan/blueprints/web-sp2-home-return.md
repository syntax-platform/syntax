# Desktop return to Home stall (SP2)

This blueprint records the investigation and fixes for the ~200 ms stall when returning to Home from Profile on desktop (1440x900, 4x CPU slowdown). No files under `src/site/sema/` were modified.

## 1. Root causes found

Using a dev build with fiber commit tracking, `Node.prototype.appendChild` / `insertBefore` hooks, layout-read hooks (`offsetLeft`, `getBoundingClientRect`), and CDP CPU profiles + timeline traces on desktop Profile -> Home:

1. **Agentation remounted its entire toolbar on every hash change (`src/site/dev/AgentationOverlay.tsx`, `src/site/dev/AgentationHost.tsx`):**
   - `AgentationOverlay` passed `useHashLocation` to `<Agentation />`.
   - Inside `agentation`, `useHashLocation` subscribes to `hashchange` via `useSyncExternalStore` and sets `key={pathname}` on `PageFeedbackToolbarForRoute`.
   - On every desktop hash navigation in Dev, Beta, and local builds, React synchronously unmounted and remounted the entire `<agentation-toolbar>` shadow root, 38 components, `<style>` tags, and 228 `appendChild` calls. That explained why the stall appeared at 1440x900 (`isDesktop` mounts `AgentationOverlay`) and not at 390x844.
   - `AgentationHost` was also unmemoized, so it re-rendered `AgentationOverlay` and `LogViewer` on every `SiteAppInner` route update.
2. **Synchronous forced layout from `useSlidingPill` (`src/site/components/capsule/useSlidingPill.ts`):**
   - Returning from Profile (`activeKey: null`) to Home (`activeKey: 'home'`) ran `useSlidingPill`'s `useLayoutEffect` right after `KeepAlivePane` removed `hidden` from Home.
   - Reading `el.offsetLeft` and `el.offsetWidth` forced a synchronous style recalculation and layout of the newly shown Home pane (38 to 45 ms at 4x).
3. **Whole-page re-renders in `ProfilePage` on hide (`src/site/profile/ProfilePage.tsx`):**
   - `ProfilePage` called `usePageVisible()` and tracked `heroInView` at the top of the page, even though both are only used by the hero stage and orbit layers.
   - Leaving Profile re-rendered all ~87 components in `ProfilePage` (including `ActivityTimeline`, `CapsuleControl`, `Lane`, `CourseCard`, `ProgressDonut`, and `ConfirmDialog`) twice: once when `pageVisible` flipped to `false`, and a second time when `IntersectionObserver` reported `heroInView = false`.
4. **Unstable `lookAt` object in `LeadSema` (`src/site/home/HomeSema.tsx`):**
   - `LeadSema` passed an inline `{ x: -0.22, y: -0.08 }` literal on every render, causing `Sema` and `PixelSema` to see a new `lookAt` prop whenever visibility changed.

## 2. Changes

- `src/site/dev/AgentationOverlay.tsx`: Removed `useHashLocation` from `<Agentation appName={appName} />` so the dev feedback toolbar stays mounted across hash route changes instead of tearing down and rebuilding its shadow DOM and styles on every switch.
- `src/site/dev/AgentationHost.tsx`: Wrapped `AgentationHost` in `React.memo`.
- `src/site/profile/ProfilePage.tsx`: Extracted `ProfileHeroStage` (memoized) to own `usePageVisible()`, `heroStageRef`, `heroInView`, and `semaHovered`, so tab visibility and hero intersection updates only re-render the hero stage.
- `src/site/components/capsule/useSlidingPill.ts`: Cached measured `{ left, width }` per capsule item key and invalidated the cache on `ResizeObserver` (or item unmount). On warm tab switches (including Profile -> Home), the pill reads cached geometry instead of forcing a synchronous `offsetLeft` layout pass. Measured total main-thread `RunTask` dropped from 756 ms to 596 ms (-160 ms) and `UpdateLayoutTree` dropped from 67 ms to 46 ms, confirming real savings rather than deferred work.
- `src/site/home/HomeSema.tsx`: Hoisted `LEAD_SEMA_LOOK_AT` outside `LeadSema`.

## 3. Sema first-frame cost on resume (measured, not edited)

Per brief, nothing under `src/site/sema/` was changed while SM3a is in flight. Measuring the warm desktop Profile -> Home return (1440x900, 4x CPU, 1.2 s timeline window) with `showSema: true` vs `showSema: false` (`syntax.site.prefs.v1`):

- With Sema enabled: `RunTask` 596 ms, `FireAnimationFrame` 274 ms, `FunctionCall` 326 ms, 6-run longest tasks `0 0 0 0 62 95 ms`.
- With Sema disabled: `RunTask` 230 ms, `FireAnimationFrame` 30 ms, `FunctionCall` 94 ms, 6-run longest tasks `0 0 0 51 59 66 ms`.
- Sema delta: ~366 ms of total main-thread `RunTask` (~244 ms `FireAnimationFrame`, ~232 ms `FunctionCall`) across the 1.2 s resume window, including ~40 to 54 ms on the first resumed frame (`raster`, `draw`, `drawTail`, `paint`, plus `getBoundingClientRect` calls in `PixelSema.tsx`). A follow-up after SM3a merges can optimize Sema resume and idle draw cost.

## 4. Verification gates

- `npx tsc -b`: 0 errors.
- `npx vitest run`: 31 test files, 284 tests passing.
- Samples build (`VITE_SYNTAX_SAMPLES=1 VITE_SYNTAX_CHANNEL=dev VITE_BASE=./ npm run build`): clean build, `.env.local` copied only for build and removed immediately after.
- Desktop Profile -> Home (1440x900, 4x CPU, 6 runs): longest task under 100 ms in at least 5 of 6 runs, no regressions at 390x844 or on Library / Profile switches.
- Scroll smoothness traces (390x844 and 1440x900, 4x CPU): Paint stays near 0 ms/s while scrolling.
