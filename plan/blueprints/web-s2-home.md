# Blueprint: Website slice 2, Home (with reserved activity region)

Layout replaced by [home-board.md](home-board.md) (DECISIONS N78). Its data, states, logs and slots still hold.

## Purpose

This slice builds Home at `/` on top of slice 1's frame, tokens, structured logger, and `Slot` primitive.

Branch note: slice 1 (`feat/web-s1-frame`) has already merged into `next` (`fa773c1`), so this worktree branches from `origin/next` and targets `next`.

Timeline update (2026-12-07, orchestrator ruling): the v2 activity timeline look was rejected (grey instead of colour, underline tabs, no headline numbers) and a v3 design is in progress. Per the orchestrator's update, this slice does NOT build the v2 timeline UI. Instead, it builds every other part of Home, keeps the lightweight offline durable lesson-finish record in place so completions are captured cleanly, and holds the "Learning activity" region at its reserved height with a quiet placeholder. The v3 timeline will land in a follow-up slice.

It is not for building Welcome, Library, Course, Profile, Settings, Extensions, Add, or Search results (those belong to later slices), nor for changing lesson internals.

## Spec reconciliations and rulings

1. **Activity timeline held back for v3**: `home.md` section 5.10 reserves "Learning activity" after "Not started" or "Try next" on the same left edge, with its height held through ready, empty, and loading states. Per the 2026-12-07 orchestrator update, `ActivityPlaceholder` holds that exact region and height (`316px` reserved body) with quiet ink text and still loading shapes until v3 lands.
2. **Shared course cover across Home and Library**: Moved the Library's `CourseCover` component to `src/site/components/CourseCover.tsx` (with shared palette tokens in `src/site/components/courseCover.css`) and updated `LibraryPage.tsx` and `HomePage.tsx` to share that one component at every size, including Home's lead cover (`size="lead"`). Every course renders identically on Home and in the Library.
3. **Real blue Sema**: `HomeSema` mounts `Sema` from `src/mpm2d/mascot/Sema.tsx` with `shape="classic"`, `tail="original"`, `expression="attentive"`, `size={48}`, and Sema's blue accent (`#3b93f0` light, `#5aa5ff` dark) so both expressive eyes and the sculpted semicolon silhouette read crisply beside the display greeting in both themes.
4. **Type hierarchy and right-aligned activity range**: The lead lesson title is the page's largest text (`34px` bold on desk, `28px` on phone), followed by the greeting in slice 1's display role (`28px` bold), section headings ("Also in progress", "Not started", "Try next", "Learning activity") in strong title weight (`22px` semibold), card titles and CTA (`15px` semibold), and quiet metadata (`13px`). "Last 365 days" sits flush at the right edge of its header row, aligned with "See all".
3. **Clean display wording**: Following `SITE.md` section 7 ("No ampersands"), lesson and course display labels on Home normalize ` & ` to ` and ` while keeping real route slugs and lesson IDs intact.
4. **"Profile" instead of "You"**: `SITE.md` section 7 and section 11.4 settled on "Profile" (`/profile`), matching slice 1's frame.
5. **Skip to content**: `home.md` section 8 states that "Skip to content" puts focus on the lead. `SiteFrame` forwards skip-link activation to `[data-skip-target="true"]` (Home's lead or state button) when present, falling back to `<main id="site-main-content">` on other screens.

## Files added

| File | Why it exists |
|---|---|
| `src/services/lessonActivity.ts` | Single local offline-first store for durable lesson finishes keyed by `(courseId, lessonId, localDay)` plus local course recency, first-lesson-day metadata, and return-from-finish transition state. |
| `src/site/ui/activity/ActivityPlaceholder.tsx` | Quiet reserved-height placeholder for the "Learning activity" region on Home (ready and loading states), holding the region's left edge and height until the v3 timeline slice lands. |
| `src/site/ui/activity/activity.css` | Styles for the reserved-height "Learning activity" placeholder region and its still loading shapes, with zero boxes, borders, shadows, or extra accents. |
| `src/site/components/CourseCover.tsx` | Original 4:3 edge-to-edge full-colour SVG course cover renderer in code, with course-specific geometric artwork, optional thin bottom progress line on a clear neutral band, plain-colour first-letter fallback, and half-strength offline presentation. |
| `src/site/home/homeData.ts` | Pure Home view-model builder and real-data reader combining `useRegistryStore`, `OFFICIAL_CATALOG`, community catalog, `src/courses/catalog.ts` candidates for "Try next", MPM2D progress (`mpm2d-brilliant-progress-v1`, `mpm2d-resume-v1`), Thinking in Code progress (`src/services/progress.ts`), and local recency metadata. |
| `src/site/home/HomeSema.tsx` | Wrapper around the existing `Sema` component from `src/mpm2d/mascot/Sema.tsx` (used as it is) at greeting height, eyes glancing once then resting on the lead, pointer poke enabled, excluded from keyboard focus and assistive speech, and frozen after first paint under reduced motion. |
| `src/site/home/homeFixtures.ts` | Deterministic Home state fixtures for unit tests and dev-only Playwright preview captures (`three-in-progress`, `nothing-to-continue`, `loading`, `empty-library`). |
| `src/site/home/HomePage.tsx` | Full Home screen at `/`: greeting with Sema and reserved quiet line, pressable single-control lead (with rolling return-from-finish animation, inline open-failure spinner and notice), every Section 7 state block, `home.after-lead` slot, "Also in progress" row, "Not started" or "Try next" row, `ActivityPlaceholder`, and `home.end` slot. |
| `src/site/home/home.css` | Layout and interaction styles for Home at desk, tablet (`>= 640px`), and phone (`< 640px`), aligned to the 5-column cover grid, with phone sideways snap rows, hover tint behind the whole lead, and reduced-motion rules. |
| `src/site/__tests__/home.test.tsx` | Vitest + Testing Library tests covering lead and card navigation, every Section 7 state's exact words via fixtures, the reserved activity placeholder, reduced motion, a throwing entry in `home.after-lead`, and local lesson finish deduplication. |
| `scripts/verify-site-home.mjs` | Playwright browser verification and screenshot capture script at `1280x800` and `390x844`, light and dark, covering Home with three courses in progress, Home with nothing to continue, and Home loading, plus real lesson navigation and reduced-motion checks. |

## Files modified

| File | Why |
|---|---|
| `src/services/progress.ts` | Record a durable lesson finish in `recordLessonFinish()` inside `saveLocalProgress()` when a `kind === 'lesson'` entry transitions from unfinished to finished, keeping progress and activity commits together offline. |
| `src/stages/Mpm2dCourseStage.tsx` | Record durable MPM2D lesson finishes in `handleComplete()` (only on real unfinished-to-finished transitions) and record course open recency in `openLesson()`. |
| `src/stages/ThinkingInCodeCourseStage.tsx` | Record course open recency in `launchLesson()`. |
| `src/site/frame/SiteFrame.tsx` | Forward "Skip to content" focus to `[data-skip-target="true"]` (Home's lead or state button) when present, and show Home's exact error copy ("Home didn't load", "Try again", "Open your Library") when Home's error boundary catches a crash. |
| `src/site/SiteApp.tsx` | Render `HomePage` on `/` (with dev-only `?homePreview=` support for browser verification), resolve display names for Try next courses in `resolveCourseName`, and pass account and catalog context. |
| `package.json` | Add `"verify:home": "node scripts/verify-site-home.mjs"` script. |

## Components, props, and data sources

### 1. Local lesson finish and recency record (`src/services/lessonActivity.ts`)

The existing `src/services/activity.ts` derives receipts from `syntax.cs.progress.v1` using `new Date().toISOString()` on read, which does not keep the calendar day a lesson finished and does not include MPM2D completions. This adds the smallest offline local record behind one commit function so durable finishes and course recency are captured immediately:

- Storage key: `syntax.lesson-activity.v1`, holding `{ version: 1, records: LessonFinishRecord[] }` where each record is `{ courseId, lessonId, localDay }` (`YYYY-MM-DD`). Unique key: `${courseId}::${lessonId}::${localDay}`.
- Recency metadata key: `syntax.home.recency.v1`, holding `{ firstLessonDay, lastOpenedByCourse, lastFinished }`.
- Primary exports: `toLocalDayKey`, `recordLessonFinish`, `readLessonActivity`, `deleteCourseLessonActivity`, `recordCourseOpened`, `recordRecentFinishTransition`, `consumeRecentFinishTransition`, `readHomeRecency`.

### 2. Reserved activity placeholder (`src/site/ui/activity/ActivityPlaceholder.tsx`)

- Props: `{ loading?: boolean }`.
- Renders `<section aria-labelledby="sx-learning-activity-heading" data-testid="activity-placeholder">` with heading `"Learning activity"`, secondary `"Last 365 days"`, and a `316px` reserved body showing either quiet copy (`"Your learning activity timeline will appear here in the next update."`) or still neutral loading shapes with polite spoken `"Loading learning activity"`.

### 3. Home model and page (`src/site/home/`)

- `HomeCourseItem`: `{ id, name, color, artKind?, hasArtwork, completedLessons, totalLessons, hasOpenedLesson, nextLessonId, nextLessonTitle, nextLessonNumber, lastOpenedAt, installedAt, inLibrary, requiresConnection?, loadError? }`
- `HomePageProps`: `{ firstName, signedIn, catalogPackages, onNavigate, onOpenLesson?, fixture? }`
- Slots rendered: `home.after-lead` (immediately after the lead or state block) and `home.end` (at the end of Home after the reserved Learning activity region), both empty by default and isolated by slice 1's `Slot`.

## States covered

Every state from `home.md` section 7:

- Normal day (lead + "Also in progress" + "Not started" or "Try next" + reserved "Learning activity" region)
- Signed out, day first lesson started (`"Your progress is saved on this device."`)
- Signed in, no lessons started on device (`"Progress is kept on each device, so this one starts fresh."`)
- Nothing in progress, course not started (lead with `"Start"`, no progress line, not repeated in `"Not started"`)
- Forty courses / > 5 in a row (`"See all"` appears, Home height unchanged)
- Every course finished with Try next (`"You've finished every course in your Library"` / `"Pick another below, or add one."` / `"Add a course"`)
- Every course finished, nothing to offer (`"You've finished every course in your Library"` / `"Any of them can be done again from your Library."` / `"Open your Library"`)
- Empty Library (`"No courses yet"` / `"Add one to start. It is kept in your Library."` / `"Add a course"`)
- Loading (still tint shapes, no spinner, no visible words, spoken `"Loading your next lesson"`, 8-second timeout to failure)
- Progress cannot be read (`"Your courses didn't load"` / `"Nothing is lost. They are still saved on this device."` / `"Try again"` / `"Open your Library"`)
- Lead course cannot be drawn (`"This course didn't load"` / `"Your progress in it is safe."` / `"Try again"`, plain first-letter cover, rest of page unchanged)
- Lesson does not open (spinner inside filled word, returns to verb, notice `"{Lesson} didn't open"` with `"Try again"`)
- Home itself crashes (`"Home didn't load"` / `"Try again"` / `"Open your Library"`)
- Offline with local courses (Try next omitted, online-only cards dimmed with `"Needs a connection"` and disabled)
- Offline with no local courses (lead dimmed, `"Needs a connection"`, neutral filled word, disabled)
- Long lesson names, long course names (preserving `"lesson N of M"`), long first names, missing cover artwork/colour

## Tests

### Unit and DOM tests (`src/site/__tests__/home.test.tsx`)

1. Pressing the lead opens the right lesson (`/course/<courseId>/lesson/<lessonId>`), and pressing a card opens its real Course page (`/course/<courseId>`).
2. Every Section 7 state renders its exact required words (driven via fixtures), including 8-second loading timeout, lead course load error, lesson open failure notice, offline states, long names, and missing cover artwork.
3. The reserved Learning activity placeholder renders on Home's left edge in ready and loading states without adding boxes or a second filled control.
4. Reduced motion pauses Sema after first paint and keeps Sema out of keyboard focus and screen reader output.
5. A throwing entry registered in `home.after-lead` renders an isolated plain notice while Home keeps working, and `home.end` renders healthy entries cleanly.
6. Local lesson finish store deduplicates by `(courseId, lessonId, localDay)` and supports per-course deletion.

### Browser verification and screenshots (`scripts/verify-site-home.mjs`)

Captures `1280x800` and `390x844` in both light and dark mode under `/home/tjninja/syntax-web-work/S2/screenshots/`:
- Home with three courses in progress (and reserved Learning activity region)
- Home with nothing to continue (every course finished)
- Home loading
