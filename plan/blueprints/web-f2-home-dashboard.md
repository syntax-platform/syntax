# Blueprint: Website slice F2, Home as a dashboard of islands with the big circle

Layout replaced by [home-board.md](home-board.md) (DECISIONS N78). Its data, states, logs and slots still hold.

## Purpose

Rebuild Home (`/`) as a calm, well-organized dashboard of island cards centered in one column, featuring the big donut chart of lesson finishes as the centerpiece of a dedicated stats island. Keep everything slice F1 restored (the big "Welcome back" tab, the cover progress bar, the course title hover underline, the old Syntax mark, and pixel Sema), and derive every Home and Profile total from one shared data module under `src/site/courses/`.

This slice builds on `origin/next` after PR #99 (`feat/web-f1-restore`). It does not change the top bar frame, Library, Course, Lesson, Search, Welcome, Settings, Extensions, or Add. It updates Profile (`/profile`) only to display the shared learning totals and donut from `src/site/courses/` so Home and Profile agree from one source of truth.

## Final island set and order

Every region of Home sits in its own island card on one centered column (`max-width: 1100px` on desktop, `358px` with `16px` side gutters on a `390px` phone). Vertical gap between islands is `20px` on desktop and `16px` on a phone.

1. **Welcome back island (refined from F1)**
   Sits at the top in the same calm island styling (`12px` radius, `1px` translucent border, translucent tinted surface, soft shadow). Holds pixel Sema (`56px`), greeting (`Welcome back` or `Welcome back, <firstName>`), and the quiet line on the left, balanced by a quiet right-aligned Library summary (`courses` and `in progress` counts in tabular numerals when the Library is non-empty). Both the `Quick Search` button and the `Open Library` button are removed so Home does not repeat the top bar's search field or Library tab.
2. **Continue island (the lead lesson or Section 7 state block)**
   Immediately below the Welcome back tab so the next lesson remains the largest visual focus and first interactive step (`home.md` sections 4 and 5.3). The whole lead stays one single pressable link (`<a data-testid="home-lead">`) containing the 4:3 cover with its bottom progress bar, the lesson name, the quiet course and lesson position line, and the single accent filled word (`Continue` or `Start`). No redundant heading is added inside the lead island. When there is no lesson to continue (all finished, empty library, or load error), the Section 7 state block sits inside this island at the same height.
3. **Also in progress island**
   Shown only when at least one other course is in progress (`home.md` section 5.4). Keeps active courses grouped near the top so a learner switching between two or three ongoing courses sees them right after the lead. Holds heading `"Also in progress"`, optional `"See all"` link when more than five remain, and up to five Library-style cards.
4. **Your progress island (stats and big circle)**
   Sits in the center of the dashboard, immediately after active courses (or immediately after Continue when only one course is in progress) and before discovery rows. Placing it here makes the big circle visible high on the page without delaying the one-tap Continue action, and creates a clear visual divider between active work and not-started courses.
   - Header row: `"Your progress"`, a quiet subtitle (`"Lessons finished by course"` when 5 or fewer courses have finishes, `"Lessons finished by subject"` when more than 5 courses have finishes), and a right-aligned `"Profile"` link to `/profile`.
   - Internal two-column grid on desktop (`minmax(0, 1.35fr) minmax(0, 1fr)`, `24px` gap) that stacks cleanly to a single column below `860px` and on phones (`< 640px`).
   - Left column: the big donut chart (`200px x 200px` on desktop, `160px x 160px` on phone) beside its legend (`20px` gap on desktop, `16px` gap on phone).
   - Right column: a 3-column by 2-row summary metric grid (`16px` row gap, `8px` column gap, matching Atsumaru's 6-stat grid) showing `Lessons finished`, `Total lessons`, `Courses`, `In progress`, `Not started`, and `Courses finished`.
5. **Not started or Try next island**
   Shown after Your progress, never both at once (`home.md` section 5.5). Heading `"Not started"` (with up to five unstarted courses in the Library) or `"Try next"` (with up to five courses to add when none are waiting and online), plus optional `"See all"`. Omitted when neither list has items.
6. **Learning activity island**
   Wraps the existing `ActivityTimeline` component in the same island card styling at the bottom of Home so no section sits bare on the canvas and all existing activity timeline behaviour remains intact.

Extension slots `home.after-lead` (right after the Continue island) and `home.end` (after the Learning activity island) stay in place and remain isolated by `Slot`.

## The big circle: geometry, grouping, colours, and states

### Grouping rule

- Count finished lessons per enabled course in the Library (`course.progress.completedLessonIds.length`).
- Ignore courses with `0` finished lessons when building ring segments.
- **5 or fewer courses with finishes**: group by **course**. Each segment uses that course's exact colour from `resolveCourseChartColor` in `src/site/components/courseColors.ts`.
- **More than 5 courses with finishes**: group by **subject** (using `course.subject ?? 'General'`). When there are more than 6 subjects with finishes, keep the top 5 subjects by count and fold the remaining subjects into `"Other"` (at most 6 rows, keeping the legend balanced beside the `200px` ring). Each subject receives a distinct, high-contrast colour from `COURSE_HUE_LINE_COLORS` in `src/site/components/courseColors.ts` based on its courses' hues, with `neutral` reserved for `"Other"`.
- Segments start at 12 o'clock (`-90 deg`) and proceed clockwise in descending order of finished lesson count (ties broken alphabetically by label, with `"Other"` always last).

### Exact SVG geometry (our own code)

- Coordinate system: square `viewBox="0 0 200 200"`, center `(100, 100)`, rendered at `200px x 200px` on desktop and `160px x 160px` on phone.
- Proportions derived from the Atsumaru capture (`128px` outer, `76px` inner hole = `59.4%`, `26px` ring thickness = `20.3%`, `5px` parallel gap, `4px` corner radius):
  - Outer radius `R_out = 98` (diameter `196`, leaving `2px` anti-clip margin inside the `200` viewBox for subtle highlight).
  - Inner radius `R_in = 58` (hole diameter `116`, `59.2%` of outer diameter).
  - Ring thickness `T = 40` (`20.4%` of outer diameter).
  - Parallel gap `g = 6` (`halfGap h = 3` on each side of every divider ray when 2 or more segments exist).
  - Corner radius `r = 6` on all four corners of every segment.
- Single segment (`N = 1`, 100%): drawn as a continuous ring with no divider gap.
- Multi-segment (`N >= 2`): each segment spans nominal angle `sweep = (count / total) * 2 * Math.PI`, so `sum(sweep) === 2 * Math.PI`. At each divider ray, straight radial sides are offset parallel by `h = g / 2`. Outer corner fillets have angular offset `beta_o = asin((h + r) / (R_out - r))` and inner corner fillets have angular offset `beta_i = asin((h + r) / (R_in + r))`, yielding exact tangent continuity (`C1` smooth) at all four corners. Very small slices clamp `r` (and if needed `h`) smoothly so no path ever self-intersects or inverts.
- Percentages use the Hamilton largest-remainder method so displayed integer percentages always sum to exactly `100` when `total > 0`.

### Calm motion and interaction

- **First-show draw-in**: a single clockwise circular mask reveal over `420ms` (`cubic-bezier(0.2, 0.8, 0.2, 1)`), played once on mount. Completely disabled under `prefers-reduced-motion: reduce`.
- **Hover, focus, and tap**: hovering a segment or legend row, focusing a legend row via keyboard, or tapping/clicking either one highlights that slice (others soften to `opacity: 0.35`), highlights the matching legend row, and updates the centre readout from total lessons (`"96"` / `"lessons"`) to the active segment's count, label, and share (`"25"` / `"Computing"` / `"26%"`). Tapping pins the selection; tapping again, pressing Escape, or tapping outside clears it. Under reduced motion, highlights change opacity only with no scale shift.

### All stats island states

- **Ready (`total > 0`)**: big donut with segments, interactive legend, and 6-stat grid.
- **No finishes yet (`total === 0`)**: quiet empty ring (single neutral ring stroke at the same `200px` / `160px` size) with `"0"` / `"lessons"` in the centre and one quiet line beside it: `"Finish a lesson to see your progress here."`, alongside the 6-stat grid showing truthful counts.
- **Loading**: still neutral ring placeholder (`--sx-tint-1`), four legend placeholder bars, six metric placeholder bars, zero spinner, polite screen-reader status `"Loading your progress"`.
- **Failed**: quiet empty ring with `"Progress couldn't be loaded."` and a neutral `"Try again"` button (`sx-btn-outline`), keeping the rest of Home intact.

## Single data source across Home and Profile

`src/site/courses/stats.ts` (re-exported by `src/site/courses/index.ts`) exports `computeLearningStats` and `siteCoursesToStatInputs`. Both `HomePage` and `ProfilePlaceholder` (at `/profile`) read courses via `useSiteCourses` and local/sample activity records from `src/site/courses/`, then pass them into `computeLearningStats`. This guarantees identical totals and donut breakdowns on Home and Profile.

## Files added and modified

### Files added

- `plan/blueprints/web-f2-home-dashboard.md`: this blueprint and conformance table.
- `src/site/courses/stats.ts`: canonical learning stats and donut breakdown calculator (grouping by course or subject, Hamilton percentages, course colour mapping).
- `src/site/components/donutGeometry.ts`: pure SVG rounded-corner parallel-gap donut geometry solver (angles, gap angles, fillet tangents, path generator).
- `src/site/components/ProgressDonut.tsx`: reusable big donut SVG component with legend, centre readout, calm draw-in, hover/tap/keyboard interaction, and empty/loading/failed states.
- `src/site/components/progressDonut.css`: styles for the island card container, stats 2-column grid, donut ring, legend, and reduced-motion rules.
- `src/site/__tests__/f2-home-dashboard.test.tsx`: Vitest tests for donut angle and gap sums, legend percentage sums, empty/loading/failed states, phone stacking rules, and Home vs Profile total agreement.
- `scripts/verify-site-f2.mjs`: Playwright verification and side-by-side screenshot script comparing our Home against the Atsumaru capture at `1280x800` and `390x844`, light and dark, with 3 and 40 sample courses.

### Files modified

- `src/site/courses/index.ts`: export `stats.ts`.
- `src/site/home/homeData.ts`: carry `subject` on `HomeCourseItem` so course and fixture stats share one path.
- `src/site/home/homeFixtures.ts`: add `subject` to fixture courses and add dev preview presets (`forty-samples`, `three-courses`, `stats-empty`, `stats-error`) for browser verification.
- `src/site/home/HomePage.tsx`: organize Home into the six island cards (Welcome back without duplicate Quick Search / Open Library buttons, Continue, Also in progress, Your progress with big circle, Not started or Try next, Learning activity).
- `src/site/home/home.css`: island card layout, calm Welcome back island without action buttons, responsive stacking at phone width, updated lead and card-row framing inside islands, restoring the hover cover selection outline (`outline-color: var(--sx-border-strong)`) from pre-F1 (`e7ef3f2`) alongside F1's course title hover underline.
- `src/site/library/library.css`: restore the hover cover selection outline (`outline-color: var(--sx-border-strong)`) from `0db8ff9` (removed in `e9ec6b7`) while keeping the course title hover underline and keyboard `:focus-visible` accent ring.
- `src/site/welcome/welcome.css`: restore the hover cover selection outline (`outline-color: var(--sx-border-strong)`) from `45ac388` (removed in `e9ec6b7`) while keeping the course title hover underline and keyboard `:focus-visible` accent ring.
- `src/site/pages/Placeholders.tsx`: render the shared stats island on Profile (`/profile`) using `useSiteCourses` and `computeLearningStats` so Home and Profile totals agree from one source.
- `src/site/SiteApp.tsx`: pass `samplesOverride` to Profile and support `?homePreview=` presets cleanly.

## Conformance table

### A. Measured values from Atsumaru capture (`A1-circle/CAPTURE.md` and `measurements.json`)

| Item | Capture value | Status | Notes |
| --- | --- | --- | --- |
| Island card width (desktop 1280) | `800px` (next to `202px` sidebar) | changed because | Home has no left sidebar and aligns to Syntax's `1100px` top bar and 5-card grid (`--sx-content-max: 1100px`), keeping all islands on one centered column. |
| Island card width (phone 390) | `358px` (`16px` side padding) | met | Matches `358px` (`390px - 2 * 16px` gutters) identically. |
| Island corner radius | `12px` | met | Every dashboard island, including the refined Welcome back island, uses `border-radius: 12px`. |
| Island border | `1px solid` translucent (20% opacity) | met | `1px solid color-mix(in srgb, var(--sx-ink-muted) 20%, transparent)` in light and dark themes. |
| Island surface fill | Translucent 50% tinted surface over canvas | met | Light `color-mix(in srgb, var(--sx-tint-1) 65%, transparent)`; dark `color-mix(in srgb, var(--sx-tint-2) 55%, transparent)` over `#111215`. |
| Island soft shadow | `0 1px 3px rgba(0,0,0,0.1), 0 1px 2px -1px rgba(0,0,0,0.1)` | met | Exact shadow values in light mode; tuned dark-canvas opacity in dark mode so depth reads calmly. |
| Island padding | `18px` desktop, `16px` phone | met | Exact `18px` desktop (`>= 640px`) and `16px` phone (`< 640px`). |
| Island internal grid | 2 columns (`24px` gap) desktop; 1 column stacked on phone | met | Stats island uses a 2-column grid with `24px` gap on desktop and stacks to 1 column on phone (`< 640px`, and `< 860px` to keep the 200px donut spacious). |
| 6-stat mini grid | 3 columns x 2 rows, `16px` row gap, `8px` col gap | met | Used in the Stats island right column on both desktop and phone. |
| Donut SVG rendered size | `128px x 128px` fixed | changed because | Brief specifies drawing the circle larger as the island's centerpiece: `200px x 200px` on desktop and `160px x 160px` on phone. |
| Donut inner hole ratio | `59.4%` (`76 / 128`) | met | `59.2%` (`116 / 196` in our `200 x 200` viewBox). |
| Donut ring thickness ratio | `20.3%` (`26 / 128`) | met | `20.4%` (`40 / 196` in our `200 x 200` viewBox). |
| Donut segment corner radius | `4px` on `128px` ring (`3.1%`) | met | `6px` in `200` viewBox (`3.0%`), rounded on all four corners of every segment. |
| Donut segment gap | `5px` parallel gap on `128px` ring | met | `6px` parallel radial gap in `200` viewBox (`4.8px` rendered at `160px`), constant width from inner to outer edge. |
| Donut segment order | Clockwise from 12 o'clock, descending share | met | Starts at `-90 deg` and proceeds clockwise from largest to smallest. |
| Donut colours | Fixed category colours | changed because | Brief specifies using Syntax's own course colours from `src/site/components/courseColors.ts`, contrast-checked for light and dark themes. |
| Donut legend layout | Flex row beside ring (`20px` gap), legend column (`10px` row gap), `10px` round dot, `14px` regular label, `14px` semibold `tabular-nums` right-aligned percentage | met | Exact `20px` gap on desktop (`16px` on phone to fit the `160px` ring comfortably inside `358px`), `10px` dot, `14px` regular label, `14px` semibold tabular percentage. |
| Donut centre text & interaction | None (static in capture) | changed because | Brief asks for calm enhancements: first-show clockwise draw-in (disabled under reduced motion) and hover/focus/tap highlighting a slice and showing its count in the centre. |

### B. Rules of `design/screens/home.md` that still hold (and explicit overrides from F1/F2)

| Rule in `home.md` | Status | Notes |
| --- | --- | --- |
| 4 / 5.3 Lead is the primary visual focus, one single pressable control opening the next lesson | met | Whole lead (`data-testid="home-lead"`) opens the exact next lesson; filled word `Continue` or `Start` is its label (`aria-hidden`), not a separate button. |
| 5.1 Frame bar untouched by Home | met | Home adds nothing to the top bar or phone bottom bar. |
| 5.2 Greeting with Sema (pixel Sema from F1, out of tab order, silent to screen readers, paused under reduced motion) and quiet line cases | met | Preserves F1's `.sx-home-welcome-tab`, pixel Sema, frozen first name, and both quiet line cases. |
| 5.3 Lead course choice (most recently opened in progress, else most recently added not started; finished never leads) | met | Unchanged in `buildHomeViewModel`. |
| 5.4 "Also in progress" shown only when another course is in progress, capped at 5 cards + "See all" | met | Unchanged; wrapped in an island card. |
| 5.5 "Not started" or "Try next" (never both), capped at 5 cards + "See all" | met | Unchanged; wrapped in an island card. |
| 5.6 / 5.7 No boxes, panels, or shadows; Home fits one screen; no stats on Home | changed because | F2 brief and owner message (2026-12-07 17:50, item 5) explicitly change Home into a scrollable dashboard of island cards with a stats island containing the big circle. |
| 5.8 Hover, focus, pressed states (plus F1 hover underline on course names and progress bar on covers) | met | Single accent focus ring on `:focus-visible`, restored hover cover selection outline (`outline-color: var(--sx-border-strong)` from `0db8ff9` / `e7ef3f2` / `45ac388`) alongside F1's underline on card title hover, and F1 bottom progress plate on covers. |
| 6 Phone layout (upright lead, sideways snap card rows, floating bottom bar clearance, no page-level sideways scroll) | met | All islands stack cleanly to `358px` with zero horizontal overflow; card rows keep sideways snap scrolling inside their islands. |
| 7 Every state (all finished, empty library, loading with 8s timeout, load error, lead load error, lesson open error notice, offline states, long names, missing art) | met | Every Section 7 state and exact copy is preserved, plus empty, loading, and failed states for the stats island. |
| 8 Keyboard order, Space/Enter activation, screen reader labels, reduced motion | met | Preserved; legend rows are keyboard-focusable buttons with descriptive accessible labels; all motion respects `prefers-reduced-motion: reduce`. |
| 9 / 10 Plain English words ("lesson", "course", "this device", no "streak", no ampersands, no exclamation marks, no em dashes) | met | Verified across every new label and status message. |

### Dashboard polish after the first board preview

Keep the three desktop layouts and the vertical progress tile beside Continue. Place an amber flourish at the end of the welcome summary and put the spark beside the streak count. Retain the blue greeting underline. Each ornament moves with its content. Remove the shapes behind the cards, where borders can crop them as the board changes size.

Center the compact course titles beside their covers and allow two lines. Fit the progress label inside the chart's inner circle. Cap the phone lead cover so the action is visible sooner. Keep the next lesson marker still.

Check the full and empty boards on desktop and phone, light and dark, including the Continue hit area and horizontal overflow. The loading and route performance trace remains open.
