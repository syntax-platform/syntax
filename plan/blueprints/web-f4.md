# Blueprint: Nav Pill, Home Speed, Back Flow, Profile, and Logs (F4)

## 1. Purpose

Fix five owner-reported issues on the new Syntax site: keep the tab nav sliding pill inside the tabs when leaving a course page, remove the lag when switching to Home, make Back from a course return to where the learner was without re-opening a remake screen or losing Library filters, rebuild the Profile page with the reused ProgressDonut, and upgrade the logging system with a Dev/Beta log viewer.

Not for: changing `src/site/sema/`, adding Clerk auth or cloud sync, or introducing old course data sources.

## 2. Files

### Issue 1: Tab nav sliding pill
- `src/site/components/capsule/useSlidingPill.ts` (updated): Accept optional `activeKey: K | null`, stop running `useLayoutEffect` without a dependency array, and clamp/snap when a previously active key unmounts (such as the transient desktop course tab) so the pill never starts or floats outside the capsule bounds.
- `src/site/components/capsule/capsule.css` (updated): Add `overflow: hidden` on non-scrolling `.sx-capsule:not([data-scroll='true'])` so a pill can never visually escape its capsule.
- `src/site/frame/DesktopBar.tsx` (updated): Replace Framer Motion `layoutId="desk-main-pill"` and `layoutId="desk-settings-pill"` with the shared `useSlidingPill` measured pill inside `.sx-capsule`, matching `CapsuleControl` and `LibraryStrip`. Keep `data-testid="active-tab-pill"` on the pill element.

### Issue 2: Home switch speed
- `src/site/ui/activity/activityModel.ts` (updated): Cache `Intl.NumberFormat` instances per locale in a module-level map instead of calling `new Intl.NumberFormat(locale)` on every cell and breakdown item.
- `src/site/ui/activity/ActivityTimeline.tsx` (updated): Memoize the 371-cell calendar grid (`React.memo`) and precompute per-day `aria-label` strings inside a `useMemo` keyed on `[calendar, formatters, locale]` instead of recomputing them on every render. Avoid redundant `setRecords` / `setSummaryScrollable` updates and batch layout reads before writes in `alignEndMonthLabel` + `revealDayCell`.
- `src/site/home/HomePage.tsx` (updated): Reuse the memoized `activityRecordsForStats` (or a memoized sample fallback) instead of calling `readLocalLessonActivityRecords()` and `getDefaultSampleActivityRecords()` inline on every render, eliminating the double/triple full re-render cascade on mount.

### Issue 3: Course Back flow
- `src/site/frame/routeState.ts` (updated): Add `CourseOrigin` (`{ path: string; label: string; fromHistory: boolean }`) and `nextCourseOrigin(prev, route, searchString)` to remember the exact non-course route (including query string such as `/library?show=in-progress` or `/`) before entering a course or lesson.
- `src/site/SiteApp.tsx` (updated): Track `courseOrigin` and pass `onGoBack` to `CourseRemakePage` and `SiteFrame`/`PhoneTopBar`. Use `window.history.back()` when returning from an in-app navigation so browser history and query filters stay intact, falling back to `navigate(courseOrigin.path)` when opened directly.
- `src/site/pages/CourseRemakePage.tsx` (updated): On both course and lesson remake views, show a single clear primary Back action returning to `courseOrigin` (for example "Back to Home" when opened from Home's lead, or "Back to Library" returning to `/library?show=in-progress` when opened from In progress) instead of bouncing from lesson remake into a second course remake screen or wiping Library filters.
- `src/site/frame/PhoneFrame.tsx` (updated): Use `courseOrigin` / `onGoBack` for the phone top bar Back button on course pages.

### Issue 4: Profile page
- `src/site/profile/ProfilePage.tsx` (new): Rebuilt from `origin/main:app/src/ui/ProfilePage.tsx` in the new site's code and calm neutral design tokens, reading strictly from `src/site/courses/` and `src/site/` stores. Includes:
  1. Profile header card: Guest learner avatar/initial, Sema companion chip using `prefs` (`semaShape`, `semaTail`, `semaExpression`), subtitle noting device-only storage, and Settings link.
  2. Learning stats summary row (4 cards): Current streak (with Best streak), Days active (with total lessons finished), Installed (courses and tools count), and Courses finished (with in-progress count).
  3. Reused `<LearningStatsIsland>` containing the big `<ProgressDonut>` and its legend and 6-cell metrics (identical source of truth to Home).
  4. Reused `<ActivityTimeline>` (calendar heatmap and lessons-over-time bar chart).
  5. Installed courses and tools grid (when items exist, up to 6 with "Manage all" link to `/settings/extensions`).
  6. Device Storage and Saved Course Progress section: local backup download (`downloadSyntaxBackup`) and per-course local progress reset with 2-step confirmation (`deleteCourseProgress`).
- `src/site/profile/profile.css` (new): Styles for the rebuilt Profile page using `--sx-*` tokens and `.sx-island`, responsive at 1440x900 and 390x844 in light and dark themes.
- `src/site/SiteApp.tsx` (updated): Render `<ProfilePage>` at `/profile` in place of `<ProfilePlaceholder>`, passing `prefs`, `onNavigate`, `onNotice`, and `samplesOverride`.

### Issue 5: Logging system and Dev/Beta log viewer
- See `plan/blueprints/web-f4-logs.md`.

## 3. Dependencies and Boundaries

- Does not touch `src/site/sema/` (only renders existing `<Sema>` component on Profile).
- Does not modify `src/site/slots/` or frame Part wiring.
- Reads only from `src/site/courses/`, `src/site/settings/settingsModel.ts`, `src/site/search/searchData.ts`, and `src/site/log.ts`.

## 4. Key Edge Cases

- **Desktop tab pill when leaving a course**: The course tab unmounts when going from `/course/:id` to `/library` or `/`. Because `useSlidingPill` checks whether the previous active key still exists in `items.current`, it snaps cleanly to the target tab without sliding from outside the capsule, while Home <-> Library still glides smoothly.
- **Home switch speed**: Switching from Library or Profile to Home renders `ActivityTimeline` once (no inline array prop churn, cached `Intl.NumberFormat`, memoized 371-cell grid).
- **Direct URL load of `/course/:id`**: `courseOrigin.fromHistory` is `false`, so clicking Back navigates safely to `/library` instead of leaving the site via `history.back()`.
- **Empty Profile (no samples, clean device)**: Shows 0 streak, 0 days active, empty ProgressDonut ("Finish a lesson to see your progress here."), empty ActivityTimeline, and local storage card without empty/broken lists.

## 5. Alternatives Considered

1. **Keep Framer Motion `layoutId` on `DesktopBar` and add `overflow: hidden`**: Rejected because `layoutId` still projects the pill from the unmounted course tab's old coordinates (causing a clipped ghost slide from the right edge) and duplicates pill logic that `useSlidingPill` already handles cleanly.
2. **Build a separate heatmap and bar chart on Profile**: Rejected because `ActivityTimeline` already renders the rebuilt heatmap and bar chart from `src/site/courses/activityStore.ts`; reusing it avoids a second implementation of the same feature.

## 6. Verification and Tests

- `src/site/__tests__/f4-nav-profile-logs.test.tsx` (new):
  - Tab pill stays inside active tab / capsule when leaving a course page (regression test).
  - Course Back returns to Home from Home lead without showing a second remake screen, and preserves Library `?show=in-progress` when returning from Library.
  - Profile renders hero, 4 stat cards, reused `ProgressDonut` matching Home totals, `ActivityTimeline`, installed items, and per-course progress deletion.
  - Logging shape, ring buffer, debounced search logging, ErrorScreen Copy Error with recent logs, and Dev/Beta-only LogViewer filtering/copying.
- Playwright verification at 1440x900 and 390x844 (light and dark) measuring pill box vs active tab box on every frame, re-measuring Library -> Home and Profile -> Home at 4x CPU throttle, and capturing screenshots to `C:/Users/thetj/syntax-next-planning/scratch/F4/shots/`.
