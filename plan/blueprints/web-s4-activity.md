# Blueprint: Website slice 4, the activity timeline on Home

## Purpose

This slice replaces the temporary Slice 2 activity placeholder on Home with the full learning activity timeline from `design/screens/activity-timeline.md` and `design/screens/home.md` section 5.10, matching the visual proportions and behaviour of the v3 prototype while using Syntax's own React, CSS tokens, offline lesson-finish store, and shared course colours.

Branch base: `origin/next` (which includes Slice 1 Frame, Slice 3 Library, and Slice 2 Home). Target branch: `next`.

## Spec alignment and decisions

1. **Left-aligned 800 px column on Home**: On Home, the "Learning activity" section starts on Home's shared left edge (aligned with Sema, the lead cover, and every course row heading) and caps its own width at `800px` with CSS container queries (`container: sx-activity / inline-size`).
2. **Home height rule preserved**: `.sx-home` holds a minimum height equivalent to two full course rows plus the activity region in its current state (`ready` versus `empty`/`loading`/`error`), so Home keeps the same total height with two courses or forty, while missing course rows allow Learning activity to move up and place the spare room below it. Clearance for the floating phone bottom bar stays intact via `SiteFrame`.
3. **One shared source for course colours**: A new module `src/site/components/courseColors.ts` defines the course cover hue line colours (matching `--sx-cov-<hue>-ln` in `courseCover.css`), the 6-colour contrast-verified fallback palette from `activity-timeline.md`, and a contrast checker (`>= 3:1` against light `#ffffff` / `#f4f5f7` and dark `#111215` / `#262932`). `CourseCover.tsx`, `libraryData.ts`, `homeData.ts`, and the activity timeline all resolve course colours through this single source, so a course uses the same colour on its cover, in the stacked bars, and in the popup dot.
4. **Outlined capsule controls with sliding raised pill**: Every control in the timeline (calendar year range, course filter, and chart period) uses one reusable `CapsuleControl` component built as an outlined capsule (`1px` border, `3px` inset, `40px` minimum height, `44px` minimum width, neutral surface, sliding raised pill in `220ms`, instant under reduced motion, cobalt accent focus ring). No underline tabs exist anywhere.
5. **Local date ownership and midnight refresh**: Finishes are grouped strictly by the saved `localDay` (`YYYY-MM-DD`) recorded when the lesson transitioned from unfinished to finished. Records dated after `today` are ignored until that local date arrives. The timeline refreshes on `syntax:lesson-activity-changed`, cross-tab `storage`, window focus/visibility return, and a timer scheduled for the next local midnight.
6. **Offline record extensions behind existing `lessonActivity.ts` functions**: `src/services/lessonActivity.ts` keeps every existing export and signature intact, and adds:
   - `parseLocalDayKey` / `formatUtcDayKey` helpers for safe local-day arithmetic without DST drift.
   - `filterActivityRecordsUpToToday(records, todayKey)` to deduplicate and exclude future-dated entries.
   - `readLessonActivity` continues to work completely offline; an optional `throwOnStorageError` flag allows callers to surface storage read failures for the error and retry UI while preserving the safe default for other callers.
7. **URL query persistence with replacement history**: Selecting a calendar year (`calendar`), course filter (`course`), or chart period (`trend`) writes non-default choices into the view's search parameters via `window.history.replaceState`, keeping existing parameters (such as `homePreview`) and the hash route intact without adding browser Back steps.
8. **Plain English and accessibility**: Every heading, label, popup line, notice, and spoken string uses plain English with no em dashes. Both the calendar grid and the bar chart have a single Tab stop with arrow/Home/End keyboard navigation, full spoken `aria-label` descriptions, and immediate popup updates that close on Escape, outside press, mouse departure, or horizontal scroll. Under `prefers-reduced-motion: reduce`, carousel scaling, pill slides, bar height/opacity transitions, headline number count animations, and the 2-second loading pulse all stop.

## Files added

| File | Why it exists |
|---|---|
| `src/site/components/courseColors.ts` | Single source of truth for course cover hues, line colour hex pairs (light and dark), the 6-colour fallback palette, contrast adjustment (`>= 3:1`), and shared course colour lookup. |
| `src/site/ui/activity/activityModel.ts` | Pure, timezone-safe data model for the timeline: rolling 53-week (365 to 371 local days) and explicit calendar-year Sunday-first grids, 5-level quantile intensity shading, month label placement, summary stats (lessons finished, courses studied, active days, longest run, per-course totals), and 7-day / 30-day / 12-month stacked chart buckets. |
| `src/site/ui/activity/CapsuleControl.tsx` | Reusable outlined capsule segmented control with sliding raised pill, horizontal overflow scroll, ResizeObserver alignment, disabled/inert state, and reduced-motion support. |
| `src/site/ui/activity/ActivityTimeline.tsx` | Full Learning activity timeline component for Home: summary row (3 columns wide, 86% snap carousel narrow), "Finishes by day" calendar with edge fog, fixed weekday rail, day popup, "Lessons over time" stacked bar chart with totals and bar dimming/popup, URL replacement-history persistence, midnight refresh, and loading, empty, stale-fallback, and error+retry states. |
| `src/site/__tests__/activity.test.tsx` | Unit and DOM tests covering Sunday-first 365+ day grid construction, 5-shade quantile mapping, finish deduplication, hover/tap/focus popups and Escape dismissal, range and course filter updates, bar totals matching stacked segment sums, loading/empty/failed+retry states, course colour sharing, and reduced motion. |
| `scripts/verify-site-activity.mjs` | Playwright script capturing required `1280x800` and `390x844` light and dark screenshots under `/home/tjninja/syntax-web-work/S4/` and verifying interactive hover/tap popups, scroll fades, left-edge alignment, and Home height consistency. |

## Files modified

| File | Why |
|---|---|
| `src/site/components/CourseCover.tsx` | Import course colour/hue helpers from `courseColors.ts` and re-export them so covers and charts share one source. |
| `src/site/library/libraryData.ts` | Use `hexToCoverHue` from `CourseCover.tsx` instead of a duplicate copy so Library covers stay aligned with Home covers and the activity chart. |
| `src/services/lessonActivity.ts` | Add local-day date utilities and future-date filtering behind existing offline exports, plus optional storage error surfacing for retry state testing. |
| `src/site/ui/activity/activity.css` | Replace Slice 2 placeholder styles with the full v3 timeline layout, five theme-calibrated cobalt calendar shades, capsule controls, scroll fog masks, stacked bars, popups, loading pulse, and reduced-motion overrides. |
| `src/site/home/HomePage.tsx` | Replace `ActivityPlaceholder` with `ActivityTimeline`, pass installed and catalog course metadata and fixture overrides, and keep Home's reserved height rule. |
| `src/site/home/home.css` | Calibrate `.sx-home` minimum height rules so Home keeps a steady height whether a learner has two courses or forty in the same activity state. |
| `src/site/home/homeFixtures.ts` | Add deterministic full-year sample activity records for `three-in-progress` and add `activity-empty` and `activity-error` dev preview fixtures. |
| `src/site/SiteApp.tsx` | Allow `?homePreview=` in dev-channel builds (`import.meta.env.DEV || channel === 'dev'`) so live preview builds can inspect all states cleanly. |
| `src/site/__tests__/home.test.tsx` | Update the temporary Slice 2 placeholder assertions to verify the real `ActivityTimeline` on Home. |
| `package.json` | Add `"verify:activity": "node scripts/verify-site-activity.mjs"` script. |

## Component interface and states

`ActivityTimelineProps`:
- `courses`: known installed/Home courses (`id`, `name`, `hue`) for current names and cover colours.
- `catalogPackages`: community/official manifests for resolving names and colours of courses not currently in the Library.
- `todayKey?`: optional fixed `YYYY-MM-DD` for deterministic tests and previews.
- `fixtureRecords?`: optional `LessonFinishRecord[]` override for tests and previews.
- `fixtureState?`: `'ready' | 'loading' | 'empty' | 'error' | 'stale'` override for tests and previews.
- `loadActivity?`: optional async reader override for testing retry and stale-fallback transitions.
- `onStateChange?`: optional callback reporting the resolved activity state to `HomePage` so Home holds consistent height per activity state.

States handled:
1. **Ready (with history)**: summary row, "Finishes by day" with rolling year + prior years + course filter + 5-shade calendar + day popups, and "Lessons over time" with Week/Month/Year stacked bars + totals + bar popups.
2. **Empty (new learner, 0 records)**: zero summary, `0 days` headline, full zero-shade calendar, `"Finish a lesson to add your first day."`, and no bar chart.
3. **Loading**: title and disabled controls remain in place, `120px` rounded placeholder pulsing every 2 seconds (static under reduced motion), polite `"Loading learning activity"` announcement, no chart.
4. **Failed**: controls disabled, `"Learning activity could not load."` with `"Retry activity"` button; pressing retry reloads activity while keeping Home's lead untouched.
5. **Stale fallback**: when a refresh fails after prior activity loaded, keep showing the saved data and announce `"Showing saved learning activity."` with a `"Retry activity"` button.
