# Blueprint: Website slice 5, Search and Welcome

## Purpose

This slice builds two screens on top of the slice 1 frame and slice 3 Library:

1. **Search**: the live results list that opens directly under the frame's search field on every screen outside the Library, and when the Library's "Search all of Syntax" line hands letters over. It finds installed courses, lessons by name, catalogue courses to add, and settings actions, grouped in a fixed order with keyboard navigation and no page navigation until an item is chosen.
2. **Welcome**: the first screen a newcomer sees at `/` when they have no course on this device, and at `/welcome` at any time. It gets a newcomer into a first lesson in one press with no account, mounts the real Sema from `src/mpm2d/mascot/`, and keeps every secondary option quiet.

It does not rebuild Home (owned by slice 2), Profile, Settings, Extensions, Add, or the lesson player internals.

## Choices where U1 drafts differed from SITE.md

Because `search.U1.md` and `welcome.U1.md` are unreviewed U1 drafts, every conflict with `SITE.md` was resolved in favour of `SITE.md` (and the slice 5 brief):

1. **Phone search position**: `search.U1.md` section 6 placed Search as a bottom tab with results stacked bottom-up. `SITE.md` section 5 ("The frame on a phone") and the brief supersede that ruling: the search field stays in the phone top bar, the results list fills the viewport below the top bar top-down (with rows at least 52px tall), and the floating bottom bar hides while the keyboard is up.
2. **Library search hand-over**: `search.U1.md` section 5.1 proposed narrowing the Library and opening the panel simultaneously. `SITE.md` section 5 and the brief keep Library search strictly in place; only pressing "Search all of Syntax" opens this global search list with the current letters.
3. **Profile wording**: `search.U1.md` and `welcome.U1.md` used the older label "You". `SITE.md` section 7 settled "Profile", which is used everywhere.
4. **Root `/` Welcome vs Home rule**: `welcome.U1.md` section 2 switched `/` to Home once a lesson was started. `SITE.md` section 2 switches `/` to Home as soon as the person has a course on this device (started or not), and keeps Home at `/` even if all courses are later removed. This rule lives in one pure function (`decideRootScreen`) with unit and DOM tests.
5. **Welcome lead control and label**: `welcome.U1.md` used a separate "Start learning" button. `SITE.md` sections 6, 7, and 8 and `RULES.md` rules 3 and 14 specify that the entire lead is one control with one filled label reading "Start" (or "Continue" when the learner has already started that course, seen at `/welcome`). The spoken label includes the lesson name ("Start, Slopes & Lines" or "Continue, Slopes & Lines").
6. **Color mode spelling**: `SITE.md` section 7 uses "Color mode". Search displays "Match the device's color mode" and indexes both "color" and "colour" keywords so either spelling matches.
7. **Quiet Sign in link on Welcome**: `welcome.U1.md` section 5.5 includes "Used Syntax before? Sign in" as a quiet plain-text line at the foot (hidden when signed in) so a returning learner on a fresh device can recover their courses without adding any banner or button. It stays plain text at the bottom of the page.

## Files added

| File | Why it exists |
|---|---|
| `src/site/search/searchModel.ts` | Pure types, accent/case-insensitive matching via `normalizeSearchText`, grouped result assembly (`Your courses`, `Lessons`, `More to add`, `Settings`), 4-row cap with "See all" counts, and settings action definitions. |
| `src/site/search/searchData.ts` | Recent history store (up to 5 courses and lessons), lesson index across installed courses with progress marks, catalogue course builder for "More to add", backup download helper, and `useSearchIndex` hook. |
| `src/site/search/SearchPanel.tsx` | Keyboard-driven grouped search panel rendered directly under the frame's search field (popover on desk, full-height under top bar on phone), single-group "See all" view with back arrow, all draft states (recent, first-time prompt, loading shapes, failed catalogue silent fallback, nothing found, offline line), polite live announcements, and fenced `search.results.end` slot. |
| `src/site/search/SearchNotice.tsx` | Calm confirmation notice with optional "Undo" action for settings changed from Search ("Sounds are off", "Dark mode is on", etc.). |
| `src/site/search/search.css` | Styles for the widened search field, backdrop dim, grouped results panel, phone full-height list, lesson state marks, and notices using slice 1 tokens exclusively. |
| `src/site/welcome/welcomeRule.ts` | Single pure decision function `decideRootScreen({ courseCount, hasEverHadCourse })` plus device latch persistence (`syntax.site.had-course.v1`). |
| `src/site/welcome/welcomeData.ts` | Resolves the newcomer's featured first course (`Analytic Geometry`, first lesson `Slopes & Lines`) and two quiet alternatives, handles installing without an account (`skipSignInCheck: true`), and supports deterministic preview state overrides. |
| `src/site/welcome/WelcomePage.tsx` | Centred Welcome screen reusing `HomeSema` from `src/site/home/HomeSema.tsx` and unified `CourseCover` from `src/site/components/CourseCover.tsx`, with Hello ("Learn by doing.", one-line explanation), whole-lead first lesson block, "Or start with" two small cards + "See all", quiet file/link and Sign in foot lines, "Seen again from Settings" top bar, all loading/failed/offline states, and fenced `welcome.end` slot. |
| `src/site/welcome/welcome.css` | Styles for Welcome built strictly from slice 1 tokens, with narrower reading column on desk and above-the-fold full-width lead button on phone. |
| `src/site/__tests__/search-welcome.test.tsx` | Vitest + Testing Library unit and DOM tests covering every Search and Welcome requirement, state, keyboard flow, routing rule, and throwing slot isolation. |
| `scripts/verify-site-s5.mjs` | Playwright browser verification and screenshot script capturing 1280x800 and 390x844 in light and dark modes (search with results, search with none, Welcome, plus a close screenshot of Sema). |

## Files modified

| File | Why |
|---|---|
| `src/site/components/SearchField.tsx` | Wire the real `SearchPanel` in place of the slice 1 stub, preserve Library in-place mode and "Search all of Syntax" hand-over, keep focus in the field during ArrowUp/ArrowDown/Enter/Escape navigation, and add a phone "Cancel" control when open. |
| `src/site/frame/DesktopBar.tsx` | Forward `searchContext` prop cleanly to `SearchField`. |
| `src/site/frame/PhoneFrame.tsx` | Forward `searchContext` prop cleanly to `SearchField`. |
| `src/site/frame/SiteFrame.tsx` | Forward `searchContext` to both bars and render active `SearchNotice` in the frame corner without covering bars or primary actions. |
| `src/site/SiteApp.tsx` | Wire `decideRootScreen` on `/`, mount `WelcomePage` on `/welcome`, track sound toggle, catalogue load status, recent items, and search notices, and pass `searchContext` to `SiteFrame`. |
| `src/site/pages/Placeholders.tsx` | Add one quiet "See the welcome page again" link on `SettingsPlaceholder` pointing to `/welcome?from=settings`. |

## Exports and signatures

### `src/site/search/searchModel.ts`
- `export type SearchGroupId = 'your-courses' | 'lessons' | 'more-to-add' | 'settings'`
- `export type SearchLessonStatus = 'finished' | 'in-progress' | 'next' | 'not-started'`
- `export type SearchCatalogStatus = 'ready' | 'loading' | 'failed'`
- `export interface SearchLessonItem { id: string; courseId: string; courseName: string; lessonNumber: number; title: string; status: SearchLessonStatus; path: string }`
- `export interface SearchSettingItem { id: string; label: string; keywords: string; icon: 'sound' | 'theme' | 'settings' | 'extensions' | 'add' | 'account' | 'backup'; action: SearchSettingAction }`
- `export interface SearchRecentEntry { id: string; kind: 'course' | 'lesson'; title: string; meta: string; path: string; hue: CourseCoverHue; art: CourseArtKind; openedAt: number }`
- `export interface SearchResultGroup { id: SearchGroupId; label: string; rows: SearchResultRow[]; totalCount: number; hasMore: boolean; seeAllLabel: string | null }`
- `export function buildSearchGroups(input: SearchQueryInput): { groups: SearchResultGroup[]; totalMatches: number }`
- `export function buildSettingsEntries(input: SettingsEntriesInput): SearchSettingItem[]`
- `export function formatSearchResultCount(count: number): string`

### `src/site/welcome/welcomeRule.ts`
- `export type RootScreen = 'welcome' | 'home'`
- `export interface RootScreenInput { courseCount: number; hasEverHadCourse: boolean }`
- `export function decideRootScreen(input: RootScreenInput): RootScreen`
- `export function readHasEverHadCourse(): boolean`
- `export function markHasHadCourse(): void`
- `export function resetHasEverHadCourseForTest(): void`

### `src/site/welcome/WelcomePage.tsx`
- `export interface WelcomePageProps { onNavigate: (path: string) => void; onOpenSignIn: () => void; isSignedIn: boolean; isOfflineOverride?: boolean; seenAgainFromSettings?: boolean; stateOverride?: WelcomeStateOverride }`
- `export function WelcomePage(props: WelcomePageProps): JSX.Element`

## Key algorithms and edge cases

1. **Search matching and grouping**: Normalize both the query and candidate strings with `normalizeSearchText` (NFD decomposition, diacritic removal, lowercase, trim). Search installed courses by name and subject, lessons by title and course name, non-installed catalogue courses by name and subject, and settings by label and keywords. Emit groups in fixed order (`Your courses`, `Lessons`, `More to add`, `Settings`), omitting empty groups. Show at most 4 rows per group; when a group has more, append a `"See all N <unit>"` row that switches the panel into a full scrollable single-group view with a back arrow.
2. **Keyboard focus invariant in Search**: Input focus stays inside `<input type="search">` while ArrowDown and ArrowUp move `activeIndex` through visible rows (stopping at the first and last row without wrapping) and update `aria-activedescendant`. When typing yields results, `activeIndex` resets to `0` so pressing Enter immediately opens the first result. Pressing Escape with text clears the text first; pressing Escape with an empty field closes the panel and restores focus to the element focused before Search opened. Tab moves to `"Clear search"` (when shown) and then closes the panel when focus leaves the search container.
3. **Catalogue failure and offline handling in Search**: When offline, `"More to add"` is omitted and `"Offline. Showing what is on this device."` appears quietly below the last group. When the remote catalogue is loading while online, the learner's own groups appear immediately and `"More to add"` shows two neutral skeleton rows. When the remote catalogue fails, `"More to add"` is silently omitted from the UI and a structured warning (`scope: 'search'`, `event: 'search.catalog_failed'`) is logged.
4. **Root `/` Welcome vs Home decision**: `decideRootScreen` returns `'welcome'` only when `courseCount === 0 && !hasEverHadCourse`. As soon as a course is present on the device (or added by pressing the Welcome lead), `markHasHadCourse()` writes the device flag so `/` resolves to `'home'` permanently, even if all courses are later removed. `/welcome` always renders `WelcomePage`, showing `"This is what a newcomer sees."` and a back arrow to Settings when opened from Settings, and switching the lead label to `"Continue"` if the featured course is already started.
5. **First lesson start without an account**: Pressing the Welcome lead installs `mpm2d-analytic-geometry` into `useRegistryStore` with `{ skipSignInCheck: true }` (respecting P23: Syntax works without an account), sets `hasEverHadCourse`, records the course and lesson in recent history, and opens `/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes` in one press.
6. **Sema reuse**: Welcome mounts `HomeSema` directly from `src/site/home/HomeSema.tsx`, giving the exact same blue Sema (`#3b93f0` light / `#5aa5ff` dark, classic shape, original tail, attentive expression, interactive press, and reduced-motion stillness) used on Home.
7. **Slot isolation**: Both `search.results.end` and `welcome.end` mount via slice 1's `<Slot>` component, so any throwing extension entry renders a contained error notice and logs `slots.entry_error` without affecting Search or Welcome.

## Dependencies

- **Depends on**: Slice 1 frame, tokens, `Slot`, `useColorMode`, `log` (`src/site/`), Slice 3 `CourseCover`, `normalizeSearchText`, `useLibraryCourses` (`src/site/library/`), `Sema` (`src/mpm2d/mascot/Sema.tsx`), `useRegistryStore` (`src/core/registry.ts`), `OFFICIAL_CATALOG` (`src/packages/catalog.ts`), `MPM2D_LESSON_INDEX` / `THINKING_IN_CODE_LESSONS` (`src/packages/courseMeta.ts`), `topics` (`src/courses/catalog.ts`), `lucide-react`, `wouter`.
- **May depend on this**: Slice 2 (Home) can reuse `WelcomeSema` and `decideRootScreen`. Future Profile, Settings, and Add slices connect directly through the same routes and `useSearchIndex`.

## Tests

### Unit and DOM tests (`src/site/__tests__/search-welcome.test.tsx`, Vitest + jsdom)
1. Opening Search on a non-Library screen shows the panel under the field without changing the page behind it; typing filters into grouped results in fixed order (`Your courses`, `Lessons`, `More to add`, `Settings`).
2. Search matching is case-insensitive and accent-insensitive (e.g., `"Geometrie"` / `"GÉOMÉTRIE"` matches `"Analytic Geometry"`).
3. Keyboard navigation: ArrowDown and ArrowUp move across groups and stop at the ends while focus stays in the input; Enter activates the highlighted row (including setting toggles with confirmation notice and Undo); first Escape clears text, second Escape closes and restores focus.
4. "See all" expands a group with more than 4 matches into a full list with a back arrow to all results.
5. Exact wording for first-time empty prompt, recent history, nothing found (`Nothing matches "..."`, `Try a shorter word, or add a course from a file or a link.`, `Add a course`), loading catalogue shapes, failed catalogue (silent UI + structured log), and offline (`Offline. Showing what is on this device.`).
6. Library `"Search all of Syntax"` hands the typed letters over to the global search list.
7. `decideRootScreen` unit tests + `SiteApp` integration: `/` renders Welcome when no course exists on this device; once a course exists, `/` renders Home; removing all courses afterward keeps `/` on Home; `/welcome` always shows Welcome.
8. Pressing Welcome's lead installs the course without an account and opens the first lesson (`/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes`).
9. Welcome states: loading shapes, first course failed + log, all courses failed + log, offline first visit + log, seen again from Settings (`This is what a newcomer sees.`, `"Continue"` when already started), and signed in with no courses (hides Sign in line).
10. Throwing entries in `search.results.end` and `welcome.end` render isolated notices and structured logs while leaving Search and Welcome working.

### Browser verification and screenshots (`scripts/verify-site-s5.mjs`, Playwright + Google Chrome)
1. Capture 1280x800 and 390x844 in light and dark modes under `/home/tjninja/syntax-web-work/S5/`:
   - Search with grouped results
   - Search with no matches
   - Welcome screen
2. Capture a close screenshot of Sema on Welcome (light and dark) to confirm the real blue Sema with a clear face renders cleanly.
3. Verify keyboard navigation, Escape flow, phone top-bar search filling below the top bar, Welcome lead opening the first lesson, and zero horizontal overflow.
