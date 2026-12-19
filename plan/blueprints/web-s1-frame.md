# Blueprint: Website slice 1, the frame, the look, and the channel mark

## Purpose

This slice builds the foundational UI system for Syntax under `src/site/`: design tokens, the channel-aware mark, the sticky desktop and floating phone frame, core site routing with placeholder pages, a safe extension slot primitive, and structured console logging.

It is not for building the finished Home, Library, Profile, Settings, Extensions, Add, or Search result pages (those belong to later slices), nor for changing the existing lesson or course player internals.

## Font and visual choices

- **Typeface**: `Plus Jakarta Sans` via `@fontsource-variable/plus-jakarta-sans` (SIL Open Font License 1.1). It is openly licensed, ships as a single variable font file (weights 200 to 800), has friendly rounded geometric proportions that hold up well at bold short heading sizes and quiet body sizes, and uses none of any other product's font files.
- **Colour palette**: Pure neutral surfaces (`#FFFFFF` light, `#111215` dark), three stepped neutral tints per theme, crisp 1px borders, and one original cobalt accent (`#1D55EE` light with `#FFFFFF` text at 5.86:1 contrast; `#5C8BFF` dark with `#0B0E17` text at 6.05:1 contrast). Every secondary ink token exceeds 4.5:1 against both the page background and first tint in both themes.
- **Channel rainbow improvement**: The earlier Dev build animated `background-position` from `0%` to `100%` and back to `0%`, which reversed direction halfway and used a bright yellow stop that washed out on white. This slice uses a seamless continuous one-way loop (`0%` to `200%` over `5.5s linear infinite` on `background-size: 200% 100%`) with theme-tuned chroma: richer stops in light mode (`#e11d48`, `#ea580c`, `#d97706`, `#059669`, `#2563eb`, `#7c3aed`, `#e11d48`) for legibility on white, and brighter stops in dark mode (`#ff4d6d`, `#ff922b`, `#ffd43b`, `#38d9a9`, `#4dabf7`, `#b197fc`, `#ff4d6d`) on near-black. Both the semicolon and the channel word ("Dev" or "Beta") share the same synchronized animation, and `prefers-reduced-motion: reduce` stops it cleanly.

## Files added

| File | Why it exists |
|---|---|
| `src/site/log.ts` | Single structured JSON-line console logger with `scope`, `event`, `level`, `message`, and optional `data`. |
| `src/site/channel.ts` | Resolves `'stable' | 'beta' | 'dev' | 'local'` from `VITE_SYNTAX_CHANNEL` with hostname fallback, and logs once at startup. |
| `src/site/theme/tokens.css` | All design tokens (light and dark colour, type scale, spacing, radii, shadows, motion) and base frame styles. |
| `src/site/theme/colorMode.ts` | System-first color mode hook (`'system' | 'light' | 'dark'`) with manual override persistence and document/meta sync. |
| `src/site/slots/registry.ts` | Tiny external store for registering and querying named UI slot entries in one call. |
| `src/site/slots/Slot.tsx` | Renders all entries for a slot name, each isolated in its own ErrorBoundary and Suspense. |
| `src/site/components/SyntaxMark.tsx` | The "Syntax;" wordmark with channel suffix ("Dev" or "Beta") and synchronized rainbow class. |
| `src/site/components/SearchField.tsx` | Single search field with Ctrl K / Cmd K shortcut, Library in-place wording, clear button, and stub results popover. |
| `src/site/components/FrameIcons.tsx` | Clean outline and filled SVG icons for Home, Library, and Profile phone tabs so active tabs show filled icons. |
| `src/site/frame/routeState.ts` | Pure route parser, settings-area origin memory, active tab resolution, and document title helper. |
| `src/site/frame/DesktopBar.tsx` | Sticky desktop bar (mark, outlined capsule tabs with spring sliding pill, course 3rd tab, settings-area back bubble + 3 tabs, search, `frame.bar.end` slot, Profile button). |
| `src/site/frame/useNameOnScreen.ts` | Whether a page's own big name is still below the phone bar, so the bar shows its small copy only once the big one has scrolled under it (the course page). |
| `src/site/frame/PhoneFrame.tsx` | Short sticky phone top bar, settings-area sub-tabs, and floating gutter-to-gutter bottom bar with fade scrim, home-bar safe area, scroll-to-top on active tab, and auto-hide on lessons or open keyboard. |
| `src/site/frame/SiteFrame.tsx` | Composes skip-to-content link, desktop bar, phone bars, offline/safe-mode strips, page error boundary, directional page transition, and main landmark. |
| `src/site/frame/frame.css` | Layout and interaction styles for desktop bar, phone bars, capsules, pills, search stub, strips, and placeholders. |
| `src/site/pages/Placeholders.tsx` | Plain-English slice 1 placeholder bodies for Home, Welcome, Library, Profile, Settings (with live Color mode control), Extensions, Add, and the full Not here page. |
| `src/site/SiteApp.tsx` | Top-level router (`wouter` with `useHashLocation`) wiring all site routes and keeping legacy course/lesson screens reachable through `CourseStageHost`. |
| `src/site/__tests__/frame.test.tsx` | Vitest unit and DOM tests for channel, logger, slots (including throwing entry), color mode, keyboard shortcut, and route state. |
| `scripts/verify-site-frame.mjs` | Playwright browser verification and screenshot capture script (1280x800 and 390x844, light and dark, Home, Library, Settings, Dev and Beta marks, reduced motion, lesson hide, throwing slot). |

## Files modified

| File | Why |
|---|---|
| `src/main.tsx` | Mount `SiteApp` instead of legacy `AppShell`, import `@fontsource-variable/plus-jakarta-sans` and `src/site/theme/tokens.css`, keep `MotionConfig reducedMotion="user"` and `SyntaxAuthProvider`. |
| `index.html` | Update pre-paint theme script to check `syntax.color-mode.v1` first (falling back to system setting) and use `#111215` dark canvas color so there is no flash on load. |
| `src/vite-env.d.ts` | Type `VITE_SYNTAX_CHANNEL` on `ImportMetaEnv`. |
| `package.json` | Add `@fontsource-variable/plus-jakarta-sans`, Vitest/Testing Library/Playwright devDependencies, and `test` / `verify:frame` scripts. |

## Exports and signatures

### `src/site/log.ts`
- `export type LogLevel = 'info' | 'warn' | 'error'`
- `export interface LogEntry { ts: string; level: LogLevel; scope: string; event: string; message: string; data?: Record<string, unknown> }`
- `export function log(level: LogLevel, scope: string, event: string, message: string, data?: Record<string, unknown>): LogEntry`
- `export function logInfo(scope: string, event: string, message: string, data?: Record<string, unknown>): LogEntry`
- `export function logWarn(scope: string, event: string, message: string, data?: Record<string, unknown>): LogEntry`
- `export function logError(scope: string, event: string, message: string, data?: Record<string, unknown>): LogEntry`

Order inside file: types, `log`, convenience wrappers.

### `src/site/channel.ts`
- `export type SyntaxChannel = 'stable' | 'beta' | 'dev' | 'local'`
- `export interface ChannelResolution { channel: SyntaxChannel; source: 'env' | 'hostname' | 'pathname' | 'default'; rawEnv?: string; hostname?: string }`
- `export function resolveChannel(input?: { envChannel?: string; hostname?: string; pathname?: string }): ChannelResolution`
- `export function getChannel(): SyntaxChannel`
- `export function getChannelLabel(channel: SyntaxChannel): 'Dev' | 'Beta' | null`
- `export function logChannelStartup(): ChannelResolution`
- `export function resetChannelLogForTest(): void`

Order inside file: types, private network regexes, `resolveChannel`, `getChannel`, `getChannelLabel`, startup-once guard + `logChannelStartup`.

### `src/site/theme/colorMode.ts`
- `export type ColorModePreference = 'system' | 'light' | 'dark'`
- `export type ResolvedColorMode = 'light' | 'dark'`
- `export function readColorModePreference(): ColorModePreference`
- `export function resolveColorMode(pref: ColorModePreference): ResolvedColorMode`
- `export function applyColorMode(pref: ColorModePreference): ResolvedColorMode`
- `export function useColorMode(): { preference: ColorModePreference; resolved: ResolvedColorMode; setPreference: (next: ColorModePreference) => void }`

Order inside file: types, storage key, read/resolve/apply helpers, `useColorMode` hook.

### `src/site/slots/registry.ts`
- `export interface SlotEntry { id: string; slot: string; label: string; order?: number; Component: ComponentType<Record<string, unknown>> }`
- `export function registerSlot(entry: SlotEntry): () => void`
- `export function getSlotEntries(slotName: string): readonly SlotEntry[]`
- `export function subscribeSlots(listener: () => void): () => void`
- `export function clearSlots(slotName?: string): void`

Order inside file: types, module store + snapshot cache, `registerSlot`, `getSlotEntries`, `subscribeSlots`, `clearSlots`.

### `src/site/slots/Slot.tsx`
- `export interface SlotProps { name: string; props?: Record<string, unknown>; className?: string }`
- `export function Slot(props: SlotProps): JSX.Element | null`

Order inside file: `SlotErrorBoundary` class component, `Slot` function component.

What is deliberately left out of `src/site/slots/` in slice 1: manifest loading, dynamic ES module import, permission or lifecycle hooks, persistent disable toggles, and safe-mode boot orchestration (these belong to the extension system milestone).

### `src/site/components/SyntaxMark.tsx`
- `export interface SyntaxMarkProps { channel?: SyntaxChannel; targetPath?: string; onNavigate: (path: string) => void; compact?: boolean }`
- `export function SyntaxMark(props: SyntaxMarkProps): JSX.Element`

### `src/site/components/SearchField.tsx`
- `export interface SearchFieldProps { inputRef: RefObject<HTMLInputElement>; value: string; onChange: (next: string) => void; mode: 'global' | 'library' | 'add'; showShortcutHint: boolean; onNavigate: (path: string) => void; onOpenGlobalSearch?: () => void }`
- `export function SearchField(props: SearchFieldProps): JSX.Element`

### `src/site/frame/routeState.ts`
- `export type FrameArea = 'main' | 'course' | 'settings' | 'lesson'`
- `export type MainTab = 'home' | 'library'`
- `export type PhoneTab = 'home' | 'library' | 'profile'`
- `export type SettingsTab = 'settings' | 'extensions' | 'add'`
- `export interface SettingsOrigin { path: string; label: string; phoneTab: PhoneTab }`
- `export interface RouteState { cleanPath: string; area: FrameArea; pageKey: string; screenTitle: string; mainTab: MainTab | null; phoneTab: PhoneTab; settingsTab: SettingsTab | null; courseId: string | null; courseName: string | null; lessonId: string | null; isNotHere: boolean; showSearchInPhoneTop: boolean }`
- `export function parseSiteRoute(location: string, resolveCourseName?: (id: string) => string): RouteState`
- `export function nextSettingsOrigin(prev: SettingsOrigin, route: RouteState): SettingsOrigin`
- `export function getSlideDirection(fromPath: string, toPath: string): -1 | 0 | 1`

### `src/site/frame/DesktopBar.tsx`, `PhoneFrame.tsx`, `SiteFrame.tsx`
- `DesktopBarProps`: `{ route, settingsOrigin, searchRef, searchValue, onSearchChange, onNavigate, account, channel, logoTargetPath, onTabScrollTop }`
- `PhoneTopBarProps` and `PhoneBottomBarProps`: same minimal frame props plus `keyboardOpen` and `onTabScrollTop`.
- `SiteFrameProps`: `{ route, settingsOrigin, onNavigate, account, channel, logoTargetPath, startedWithoutExtensions, children }`

### `src/site/SiteApp.tsx`
- `export function SiteApp(): JSX.Element`

## Key algorithms and edge cases

- **A page that fits stays still** (N117). `useStillPage.ts`, called once by `SiteFrame`, puts `data-fits` on the root element while the page is no taller than the window, measured when the page or the window changes size, never while scrolling. `html[data-fits]` turns off the browser's pull at the page's ends, so iPhone Safari no longer drags the whole screen, its bars with it, on Home or an empty Library. A long page has no mark and keeps its scroll and its pull to refresh. Tested in `still-page.test.tsx`.

1. **Channel detection**: Check `import.meta.env.VITE_SYNTAX_CHANNEL` first (trimmed, lowercased). If valid (`stable`, `beta`, `dev`, `local`), use it. If set to an unknown value, log a warning with `scope: 'channel'` and fall back to hostname/pathname detection (`localhost`, `127.0.0.1`, `[::1]`, private LAN IPs -> `'local'`; `dev.` host or `/dev` path -> `'dev'`; `beta.` host or `/beta` path -> `'beta'`; otherwise `'stable'`). Log once at boot via `logChannelStartup()`.
2. **Settings-area origin tracking**: Whenever the learner is on Home, Library, Profile, or a Course page (never a lesson and never inside `/settings`, `/settings/extensions`, `/add`), record `{ path, label, phoneTab }`. When they enter the settings area, the desktop back bubble reads that label (`"Profile"`, `"Library"`, `"Home"`, or the course name) and keeps it while moving between Settings, Extensions, and Add. Direct entry by link defaults to `{ path: '/', label: 'Home', phoneTab: 'profile' }`.
3. **Course 3rd tab**: When `route.area === 'course'`, the desktop main capsule renders `"Home"`, `"Library"`, and the course name (clamped around 20 characters with ellipsis, full title in `title` and `aria-label`). Leaving the course removes the 3rd tab.
4. **Search shortcut (`Ctrl K` / `Cmd K`)**: Global `keydown` listener focuses the active search input unless a lesson is open or focus is inside a lesson answer input (`[data-lesson-answer]` or inside `.sx-fullscreen-lesson-layer`). On `/library`, placeholder is `"Search your Library"` and typing does not open the global stub popover. Pressing `Escape` clears text if non-empty, or closes the popover and restores focus.
5. **Phone virtual keyboard hide**: Track `window.visualViewport` height drops (> 150px below `window.innerHeight`) alongside focused text inputs (`input`, `textarea`, `[contenteditable="true"]`). When either a lesson is open (`route.area === 'lesson'` or `isFullscreenLesson`) or the keyboard is up, the floating phone bottom bar is hidden.
6. **Phone bottom bar active press**: Pressing the already-active phone tab scrolls the window to `top: 0` (smooth normally, instant under reduced motion).
7. **Unusual situations**:
   - Offline: `online`/`offline` listeners show a quiet strip under the bar (`"You're offline. Courses on this device still work."`) and log `network.offline` / `network.online`.
   - Started without extensions: strip under the bar with `"See extensions"` link and structured log.
   - Page crash: per-route `SitePageErrorBoundary` keeps the bar and phone tabs intact, displays plain message + `"Try again"` + `"Go Home"`, and logs `page.error`.
   - Slot entry crash: per-entry `SlotErrorBoundary` isolates the crash, displays `"{label} couldn't load."` + `"Try again"`, keeps sibling entries and page working, and logs `slots.entry_error`.
   - Unknown route: renders the Not here page inside the frame and logs `route.not_found`.

## Dependencies

- **Depends on**: `react`, `react-dom`, `wouter`, `framer-motion`, `lucide-react`, `@fontsource-variable/plus-jakarta-sans`, and existing legacy integration points (`src/core/account`, `src/core/clerkAuth`, `src/core/hostSlots`, `src/core/community`, `src/mpm2d/storage`, `src/stages/CourseStageHost`, `src/packages/courseMeta`).
- **May depend on this**: Slices 2 and 3 (Home, Library, Profile, Settings, Extensions, Add, Search) will import tokens, `Slot`, `registerSlot`, `useColorMode`, `getChannel`, and `log`.

## Alternatives considered

1. **CSS-only tab indicator (`:has()` / fixed pixel offsets) instead of Framer Motion `layoutId`**: Rejected because the desktop main capsule dynamically adds a variable-width third tab when a course is open, and settings tabs have varying widths. Framer Motion is already in `package.json` and `layoutId` measures exact bounds cleanly with zero manual ResizeObserver plumbing and respects `MotionConfig reducedMotion="user"`.
2. **Duplicating `AppShell` route logic inside `src/shell/` instead of clean `src/site/`**: Rejected because `src/shell/` carries legacy top-bar Sema, sound/theme toggles, three-line menu, and underline nav that conflict directly with `SITE.md` section 4. Building `src/site/` cleanly from scratch and mounting `CourseStageHost` directly inside it keeps the new UI system free of legacy leaks while preserving every existing course and lesson screen.

## Original behaviour preserved

- Opening any built-in or installed course (`/course/mpm2d-analytic-geometry`, `/course/thinking-in-code`) renders `CourseStageHost` cleanly inside the new frame.
- Opening a lesson (`/course/:courseId/lesson/:lessonId`) hides the entire frame so the lesson owns the full viewport, matching the original app.
- Legacy `#lesson=<id>` hashes redirect cleanly to `/course/mpm2d-analytic-geometry/lesson/<id>`.
- Hash routing (`useHashLocation`) stays compatible with subpath deployments (`VITE_BASE`).
- Changing Color mode updates `document.documentElement.dataset.theme` and syncs the legacy theme storage key so original course and lesson pages match light and dark mode.

## Tests

### Unit and DOM tests (`src/site/__tests__/frame.test.tsx`, Vitest + jsdom)
1. `resolveChannel` handles `VITE_SYNTAX_CHANNEL` (`dev`, `beta`, `stable`, `local`), unknown env fallback with structured warning log, and hostname fallbacks (`localhost`, `dev.syntax.org`, `beta.syntax.org`, `syntax.org`).
2. `SyntaxMark` renders `"Syntax;"` + `"Dev"` with rainbow class on `dev` and `local`, `"Beta"` with rainbow class on `beta`, and plain mark without rainbow class on `stable`.
3. `Slot` renders registered entries in order, isolates a throwing entry into a plain notice naming it while sibling entries keep rendering, and emits a structured JSON log line.
4. `parseSiteRoute` and `nextSettingsOrigin` track main, course, settings-area origin (ignoring lessons), and Not here routes.
5. `SiteApp` smoke checks: clicking Library moves active tab pill; pressing `Ctrl+K` focuses search; unknown route renders Not here page inside the frame; lesson route hides the frame.

### Browser verification and screenshots (`scripts/verify-site-frame.mjs`, Playwright + Google Chrome)
1. Desktop (`1280x800`): pill moves to pressed tab; `Ctrl+K` focuses search; settings back bubble shows origin; throwing slot in `frame.bar.end` shows notice without crashing frame.
2. Phone (`390x844`): floating bottom bar shows below 640px and hides on a lesson route (`/course/mpm2d-analytic-geometry/lesson/slope-basics`).
3. Channel builds / query overrides: Dev mark shows `"Dev"` + rainbow class; Beta mark shows `"Beta"` + rainbow class; Stable shows plain mark; `prefers-reduced-motion: reduce` stops the rainbow animation (`animationName === 'none'` or `animationPlayState === 'paused'`).
4. Screenshots saved to `/home/tjninja/syntax-web-work/D1/` at `1280x800` and `390x844`, light and dark, for Home, Library, Settings, and Dev and Beta marks.

## Tab intent and browser history

A press moves the tab indicator immediately. The intent is valid only while
the route is still at the point of departure. Back, Forward and other route
changes return control to the route. Repeated presses before a render use the
last requested destination, so only reselecting the settled page scrolls it
to the top. A keyboard shortcut on a phone focuses Search once its input
has mounted.

The Profile menu trigger reports whether its menu is expanded. The standalone
signed-out Profile link still reports when it points to the current page.

## Create on a phone

Owner, 2026-12-13: on a phone the Create button leaves the top bar and goes into
the menu. Owner, 2026-12-19 (N105): opening Profile is what must stand out in
that menu, so Create became quieter.

- Create is the first row of the list under the four place tiles: "Create" with
  a pen on the left, the three AIs small on the right. It is always there.
- Pressing it closes the menu and opens Create. Closing Create puts focus back
  on the menu's button.
- The menu always ends at least 12px above the tab bar, measured in `dvh`, and
  scrolls inside itself when it is taller than that (320 by 568).
- The phone bar is then the mark, Search and your picture. From 640px wide
  Create is in the top bar as before and not in the menu.
- Rejected: the raised key above everything else (2026-12-13 to 2026-12-19),
  because it competed with you at the top of the menu.
