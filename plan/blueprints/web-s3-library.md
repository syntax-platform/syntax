# Blueprint: Website slice 3, the Library, made clear

## Purpose

This slice builds the real Library screen at `/library` on top of the slice 1 frame and design tokens (`src/site/`). The Library shows every course a learner has on this device as one even collection of 4:3 covers, using chosen Layout A (four progress states in the sliding strip, Subject and Order together in one right-hand menu) paired with Layout B's light frosted backing plate behind the cover progress track.

It is not for building Home, Course pages, Lesson internals, Add, Profile, Settings, or global cross-site search results (those belong to other slices).

## Layout and visual choices

- **Tokens and typography**: Uses slice 1's `src/site/theme/tokens.css` exclusively (`Plus Jakarta Sans Variable`, neutral light `#FFFFFF` and dark `#111215` canvases, three stepped tints, 1px borders, four corner radii, fixed spacing scale, and single cobalt accent `#1D55EE` / `#5C8BFF`). None of `A.html`'s standalone palette or font values are copied.
- **Colour discipline**: Covers carry all resting colour on the page (12 light/dark course palettes plus a neutral fallback for courses without a colour). At rest there is no filled button and no accent colour on any chrome control. The accent appears only on the keyboard focus ring and as one single accent line stroke inside message-state SVG drawings.
- **Title line**: `"Library"`, quiet tabular count on the same baseline on desktop (hidden on empty, offline-empty, and failed states), and `"Add a course"` with a plus icon and a 1px neutral hairline outline (no fill) at the right end (omitted on empty, offline-empty, and failed states so no button repeats).
- **Controls row (shown at 5 courses or more)**:
  - Left: outlined capsule strip with a raised sliding pill holding only the four state words (`"All"`, `"In progress"`, `"Not started"`, `"Finished"`), omitting any word besides `"All"` that would match zero courses or all courses. If only `"All"` remains, the strip is omitted while the menu keeps its right-hand spot. When the strip overflows, frosted glass circular arrows (`backdrop-filter: blur(8px) saturate(1.4)` with semi-transparent veil and 1px hairline, no shadow) appear only at ends with hidden words, and any partially covered word dims as a whole word so letters are never sliced.
  - Right: one combined Subject and Order menu with a sort icon and chevron. Its trigger reads `"Order: Active first"` (or the active order) when all subjects are shown, and `"<Subject>, <Order>"` when a subject is chosen. The menu panel uses page background and a 1px hairline with no shadow, containing Subject (`"All subjects"` plus alphabetical subjects when at least two distinct subjects exist) and Order (`"Active first"`, `"Recently opened"`, `"Name"`).
- **Even collection grid**: One grid, no groups, no section headings, and identical 4:3 card geometry at every count from 1 to 400 courses (2 across on phone `< 640px`, 3 at `640px`, 4 at `920px`, 5 at `1080px+`).
- **Course cards**: Full-bleed 4:3 cover with artwork strictly above a reserved bottom band (`y <= 144` in a `240x180` viewBox), high-contrast frosted progress plate (`--sx-lib-prog-plate`) inside the band for in-progress and finished courses, top-right round checkmark disc for finished courses, semibold title clamped to 2 lines (always reserving 2 lines of height), and one quiet single-line meta slot (`"4 of 16 lessons"` only when in progress, or `"Needs a connection"`, `"Turned off"`, `"Didn't load"`). The entire card is one link to `/course/<id>` with no buttons on the card.
- **Phone layout (`< 640px`)**: Frame top bar holds the mark and `"Search your Library"`. Title row holds `"Library"` and `"+ Add a course"` (44px). Strip spans full gutter-to-gutter width (44px). Count sits on the line below at the left, paired with the Subject and Order trigger at the right (44px, menu choices 48px high). Grid is always 2 across above the floating bottom bar.

## Files added

| File | Why it exists |
|---|---|
| `src/site/library/libraryModel.ts` | Pure data types, state classification, strip visibility rules, subject extraction, normalization for accent/case-insensitive search, sorting, URL state query parsing/building, and `localStorage` order persistence. |
| `src/site/library/libraryData.ts` | Loads real learner courses from `useRegistryStore` (`src/packages/catalog.ts`), enriches metadata from `src/courses/catalog.ts`, reads real progress from `src/packages/courseMeta.ts`, `src/services/progress.ts`, and custom course storage, tracks last-opened timestamps, and subscribes to live progress events. |
| `src/site/library/CourseCover.tsx` | Full-bleed 4:3 course cover artwork renderer in 12 light/dark palettes (plus neutral fallback and first-letter fallback), with reserved bottom band, Layout B frosted progress plate, finished checkmark disc, and fenced `library.card.badge` slot. |
| `src/site/library/LibraryStrip.tsx` | Outlined capsule strip with sliding pill, sideways scrolling, ResizeObserver + scroll edge tracking, frosted glass arrows at ends with hidden words, whole-word dimming, one-page arrow stepping, and roving-tabindex Left/Right/Home/End keyboard navigation. |
| `src/site/library/LibraryViewMenu.tsx` | Combined Subject and Order dropdown menu with keyboard navigation (Enter, Space, ArrowUp, ArrowDown, Home, End, Escape), outside-click dismissal, focus restoration, and 36px/48px touch heights. |
| `src/site/library/LibraryStates.tsx` | All section 7 message states (nothing found online, filtered nothing found with other matches, nothing found offline, empty state+subject view, empty Library, offline with no courses, failed to load) with custom 3-cover SVG drawings (single accent stroke) and still loading skeleton layout. |
| `src/site/library/LibraryPage.tsx` | Top-level Library screen composing title line, controls row, `library.before-grid` slot, animated even grid (glide up to 30 cards, fade above 30, instant under reduced motion), `"Search all of Syntax"` hand-over, just-added outline reveal, and keyboard search integration. |
| `src/site/library/library.css` | Styles for the Library screen built strictly from slice 1 CSS tokens, including light/dark 12-hue cover palettes, frosted glass arrows, Layout B progress plate, and reduced-motion rules. |
| `src/site/__tests__/library.test.tsx` | Vitest + Testing Library unit and DOM tests covering every Library invariant and state. |
| `scripts/verify-site-library.mjs` | Playwright browser verification and screenshot script capturing 1280x800 and 390x844 in light and dark modes for 3 courses, 40 courses, narrowed grid, nothing found, empty, and loading. |

## Files modified

| File | Why |
|---|---|
| `src/site/SiteApp.tsx` | Mount `LibraryPage` on `/library`, normalize hash-embedded query strings (such as `#/library?show=in-progress`), preserve Library search text when returning from a Course page while clearing it when moving to Home or Profile, and wire `"Search all of Syntax"` hand-over to the frame search popover. |
| `src/site/frame/SiteFrame.tsx` | Pass optional `globalSearchRequest` and `onLibrarySearchKey` hooks to `DesktopBar` and `PhoneTopBar` so Enter, ArrowDown, and `"Search all of Syntax"` connect cleanly with the Library grid. |
| `src/site/frame/DesktopBar.tsx` | Forward optional search hand-over props to `SearchField`. |
| `src/site/frame/PhoneFrame.tsx` | Forward optional search hand-over props to `SearchField`. |
| `src/site/components/SearchField.tsx` | Allow `"Search all of Syntax"` to open the wider search list on `/library` with the current letters, and forward Enter and ArrowDown in library mode to `onLibrarySearchKey`. |

## Exports and signatures

### `src/site/library/libraryModel.ts`
- `export type CourseProgressState = 'in-progress' | 'not-started' | 'finished'`
- `export type LibraryStripState = 'all' | CourseProgressState`
- `export type LibraryOrder = 'active' | 'recent' | 'name'`
- `export type CourseCoverHue = 'blue' | 'violet' | 'amber' | 'rose' | 'green' | 'teal' | 'indigo' | 'emerald' | 'sky' | 'orange' | 'coral' | 'plum' | 'neutral'`
- `export type CourseArtKind = 'slope' | 'path' | 'wave' | 'dice' | 'dots' | 'gate' | 'bars' | 'tree' | 'orbit' | 'angle' | 'arc' | 'sort' | 'letter'`
- `export interface LibraryCourse { id: string; name: string; subject: string | null; author: string; completedLessons: number; totalLessons: number; hasOpenedLesson: boolean; lastOpenedAt: number | null; addedAt: number; finishedAt: number | null; hue: CourseCoverHue; art: CourseArtKind; disabled?: boolean; needsConnection?: boolean; loadFailed?: boolean }`
- `export function getCourseState(course: LibraryCourse): CourseProgressState`
- `export function getVisibleStripStates(courses: readonly LibraryCourse[]): LibraryStripState[]`
- `export function getAvailableSubjects(courses: readonly LibraryCourse[]): string[]`
- `export function normalizeSearchText(text: string): string`
- `export function matchesSearch(course: LibraryCourse, rawQuery: string): boolean`
- `export function sortLibraryCourses(courses: readonly LibraryCourse[], order: LibraryOrder): LibraryCourse[]`
- `export function filterAndOrderCourses(courses: readonly LibraryCourse[], opts: { state: LibraryStripState; subject: string | null; query: string; order: LibraryOrder }): LibraryCourse[]`
- `export function parseStripStateFromSearch(search: string, availableStates: readonly LibraryStripState[]): LibraryStripState`
- `export function readSavedOrder(): LibraryOrder`
- `export function saveOrder(order: LibraryOrder): void`
- `export function formatLibraryCount(shown: number, total: number, isNarrowed: boolean): string`

### `src/site/library/libraryData.ts`
- `export type LibraryLoadStatus = 'ready' | 'loading' | 'failed'`
- `export function recordCourseOpened(courseId: string): void`
- `export function readLastKnownCourseCount(): number | null`
- `export function saveLastKnownCourseCount(count: number): void`
- `export function buildLibraryCoursesFromCatalog(count: number): LibraryCourse[]`
- `export function useLibraryCourses(): { courses: LibraryCourse[]; status: LibraryLoadStatus; retry: () => void }`

### `src/site/library/LibraryPage.tsx`
- `export interface LibraryPageProps { searchValue: string; onSearchChange: (next: string) => void; onNavigate: (path: string) => void; onSearchAllOfSyntax: () => void; searchActionSignal?: { kind: 'enter' | 'down'; seq: number } | null; coursesOverride?: LibraryCourse[]; statusOverride?: LibraryLoadStatus; isOfflineOverride?: boolean }`
- `export function LibraryPage(props: LibraryPageProps): JSX.Element`

## Key algorithms and edge cases

1. **Strip word omission**: Compute counts for `in-progress`, `not-started`, and `finished` across the full Library (`courses`). Include a state word only if `0 < count < total`. `"All"` is always first. If the resulting list has length 1 (only `"All"`), hide the strip while keeping the right-hand menu when `total >= 5`. If the learner has 4 courses or fewer, hide both strip and menu and always use `"active"` order.
2. **URL state sync and back button**: The chosen strip word is stored in the query string (`?show=in-progress`, `?show=not-started`, `?show=finished`; absent for `"All"`). Selecting a word pushes a history entry via `setLocation('/library?show=...')` (or `'/library?'` for `"All"`), so browser Back undoes the choice and reload preserves it. Unknown or unavailable `show` values silently fall back to `"All"`.
3. **Strip overflow, frosted glass arrows, and whole-word dimming**: A `ResizeObserver` and scroll listener measure `scrollLeft`, `clientWidth`, and `scrollWidth`. `hasLeft = scrollLeft > 2` and `hasRight = scrollLeft < maxScroll - 2`. Each word button's rect is checked against the safe inner bounds (`scrollRect.left + (hasLeft ? 42 : 0)` and `scrollRect.right - (hasRight ? 42 : 0)`). Any button whose rect crosses a glass zone receives `.is-dimmed` as a whole word (never clipped letter by letter). Clicking an arrow computes the first partially obscured or offscreen button in that direction and scrolls smoothly (~250ms, instant under reduced motion) so that word rests clear of the opposite glass edge (or snaps to the start/end if nearer).
4. **Combined state + subject + search**: State (from strip), subject (from menu), and search query (from frame field) filter in combination. When zero courses match:
   - If `query` is empty: show `"No courses in this view"` with `"Show all courses"`.
   - If `query` is non-empty and offline: show `"No course matches \"<q>\""`, `"Check the spelling, or try a shorter word."`, `"Clear search"`.
   - If `query` is non-empty, a filter (state and/or subject) is active, and `otherMatches > 0` across the whole Library: show `"Nothing in <filterLabel> matches \"<q>\""`, `"<N> of your other courses do."` (singular `"1 of your other courses does."`), `"Show all matches"`.
   - Otherwise: show `"No course matches \"<q>\""`, `"It may be one you don't have yet."`, `"Search all of Syntax"`.
5. **Grid motion threshold**: When 30 or fewer cards are shown, cards use Framer Motion `layout="position"` glide (200ms ease-out) and opacity exit fade so covers move smoothly together while nothing above the grid shifts. Above 30 cards, layout glide is turned off in favour of one crisp fade to prevent visual noise. Under `prefers-reduced-motion: reduce`, all transitions are instant.
6. **Loading timeout**: If the Library remains in `'loading'` for 8 seconds, it automatically transitions to the failed state (`"Your courses didn't load"`) with `"Try again"` and `"Go Home"`.
7. **Slot isolation**: Both `library.before-grid` and `library.card.badge` mount via slice 1's `<Slot>` component, so any throwing extension entry renders a contained error notice and structured `slots.entry_error` log without affecting sibling entries, cards, or Library controls.

## Dependencies

- **Depends on**: Slice 1 frame, tokens, `Slot`, and `log` (`src/site/`), `wouter`, `framer-motion`, `lucide-react`, and existing app data sources (`src/core/registry.ts`, `src/packages/catalog.ts`, `src/packages/courseMeta.ts`, `src/courses/catalog.ts`, `src/services/progress.ts`).
- **May depend on this**: Future slices (Home, Profile, Add, global Search) can reuse `CourseCover`, `libraryModel`, and `libraryData`, and can link directly to `/library?show=in-progress` or `/library?added=<courseId>`.

## Alternatives considered

1. **Keeping subjects in the horizontal strip (original `library.md` / Layout C)**: Replaced by chosen Layout A per DECISIONS N38 (`RECOMMEND.md`), because mixing states and subjects in one strip prevented combining them (such as active Math courses) and hid subjects offscreen on phones.
2. **Reusing legacy `src/courses/CourseCard.tsx` and `courses.css`**: Rejected because legacy cards include subject pills, descriptions, percentage text, and separate buttons that violate the owner's rulings of 2026-12-05 and 2026-12-06.

## Tests

### Unit and DOM tests (`src/site/__tests__/library.test.tsx`, Vitest + jsdom)
1. Card consistency from 1 to 400 courses (same grid class and card structure at 1, 3, 4, 5, 40, and 400; strip and menu absent at <= 4, present at >= 5).
2. State strip narrows the grid, updates the count, writes `?show=...` to the address, and responds to navigation back/reload.
3. State and subject combine cleanly; an empty combination shows `"No courses in this view"` and `"Show all courses"` resets the view.
4. Strip omits any state word that matches zero courses or all courses, and hides the strip if only `"All"` remains.
5. Strip arrows appear only at overflowing ends, clicking an arrow advances one page, and partially covered words receive the whole-word dim state.
6. Subject and Order menu opens by keyboard, navigates with ArrowUp/ArrowDown, selects with Enter, cancels on Escape returning focus to the trigger, and persists order on the device.
7. Every section 7 state renders its exact required words (nothing found online, filtered nothing found with singular/plural other matches, nothing found offline, empty Library without duplicate `"Add a course"`, loading with still shapes and 8-second timeout, offline with courses and without courses, failed to load).
8. Search narrows in place ignoring capitals and accents, shows `"Search all of Syntax"` after the last cover, and works with Enter, ArrowDown, and Escape.
9. Throwing entries in `library.before-grid` and `library.card.badge` stay isolated without breaking the Library.

### Browser verification and screenshots (`scripts/verify-site-library.mjs`, Playwright + Google Chrome)
1. Measure rendered card bounding boxes at 1, 3, and 40 courses to assert equal card width and height at both 1280x800 and 390x844.
2. Verify strip narrowing updates URL, browser Back restores `"All"`, reload preserves state, keyboard menu + Escape work, and search narrows in place.
3. Capture screenshots at 1280x800 and 390x844 in both light and dark modes for: 3 courses, 40 courses, narrowed grid, nothing found, empty Library, and loading.

## Tab switch cost (2026-12-08)

`LibraryCardItem` is wrapped in `React.memo`. Returning to Library re-renders `LibraryPage` because `usePageVisible()` changes; its card props (`course`, `isOffline`, `justAdded`, the memoized `onOpen` and `registerCardRef`) do not, so the cards skip rendering.
