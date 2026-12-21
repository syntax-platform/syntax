# Loading and Page Transitions Blueprint

This blueprint defines Syntax's reworked loading states, route-chunk preloading, and page-switching motion. The goal is simple: moving between screens should feel instant when code is ready, calm when code or data is still arriving, and completely free of visual flashes or layout jumps.

## 1. Guiding Constraints

- **Compositor-only motion (DECISIONS N41):** Animate only `transform` and `opacity`. Never animate layout properties, never read layout during scroll or animation, and never place backdrop blur over scrolling content.
- **Reduced motion:** Honor `prefers-reduced-motion: reduce` everywhere. Page transitions become instant, skeleton sweeps stop, and loader exit animations drop to 0ms.
- **Zero off-screen loops:** Every animated loading shimmer uses `IntersectionObserver` to pause when scrolled out of the viewport (`data-offscreen="true"`).
- **Anti-flash discipline (DECISIONS N103):** Never flash a skeleton or loader for fast responses. Keep loading visuals invisible for the first 150ms (160ms on the course and lesson loader) so sub-150ms loads resolve straight to real content.
- **Light and dark, desktop and phone:** Every skeleton and loader uses Syntax's semantic surface and ink tokens so it reads calmly at `1440x900` and `390x844` in both themes.

## 2. Route Preloading Strategy

Most top-level screens live in lazy chunks so initial startup stays small. To eliminate skeleton flashes on click or tap:

1. **Central Route Preloader (`src/site/frame/routePreload.ts`):**
   - Registers a path-to-preloader lookup for every split route: Profile (`/profile`, `/maker/:id`), Settings (`/settings/*`), Community (`/settings/community/*`, `/community/*`), Add (`/add`), What's New (`/whats-new`), Course and Lesson (`/course/*`), Create (`/create/*`), Get (`/get/*`), and Connect (`/connect`).
   - Home (`/`) and Library (`/library`) are eagerly bundled and resolve immediately.
   - Deduplicates calls and skips preloading when `navigator.onLine === false` so hovering while offline never triggers spurious chunk errors.
2. **Intent-Based Triggers:**
   - Navigation controls trigger `preloadRoute(path)` on `pointerenter` (non-touch pointers) and `focus` (keyboard navigation):
     - Desktop tab bar (`DesktopMainNav`) and profile button (`DesktopBar`)
     - Desktop and phone menus (`SiteMenu`, `ProfileMenu`)
     - Phone settings gear, profile button, and bottom bar tabs (`PhoneFrame`)
     - Create entry button (`CreateOpenButton`), which preloads the larger Create chunk only when the user shows intent instead of during idle startup
3. **Idle Preloading:**
   - Existing `preloadWhenIdle` continues to warm common next screens (Profile, Course, Settings, Add) during the first calm window after startup.
4. **React `startTransition` for Navigation:**
   - `SiteApp`'s `navigate` wraps `setLocation` in `startTransition`. When a user clicks a route whose chunk is still downloading, React keeps the outgoing screen interactive while the next chunk settles instead of snapping immediately to a fallback.

## 3. Page-to-Page Transitions and Scroll Reset

- **Easing and timing:** Page entrance uses `--sx-dur-page: 180ms` with `--sx-ease-out-quint: cubic-bezier(0.22, 1, 0.36, 1)`.
- **Keep-alive dock tabs (Home, Library, Profile):** `KeepAlivePane` slides subtly along the X axis (`+-28px`) from the direction of the previous tab, starting at `opacity: 0.5` so no empty frame appears between tabs.
- **Secondary screens (Settings, Community, Create, What's New, Course, etc.):** `.sx-page-enter` fades in from `opacity: 0` with a subtle `6px` vertical lift (`translate3d(0, 6px, 0)`). Using `animation-fill-mode: backwards` ensures no residual `transform` remains after 180ms so `position: fixed` descendants stay anchored to the viewport.
- **Clean scroll reset:** `useTabScrollMemory` resets or restores scroll position inside `useLayoutEffect` with `behavior: 'instant'` before paint, preventing visible scroll jumps or fighting smooth-scroll rules.
- **Reduced motion:** `.sx-page-enter` disables animation completely under `prefers-reduced-motion: reduce`.

## 4. Per-Screen Loading Skeletons

`PageSkeleton` in `src/site/ui/loading/Loading.tsx` replaces the old 3-shape set (`library | profile | page`) with tailored shapes for every screen in Syntax:

| Shape | Layout Representation |
| --- | --- |
| `home` | Greeting line and 2-column bento board (hero card + stacked side cards; 1 column on phone) |
| `library` | Page head strip, overlapping tile and title, filter pills, section label, and 6/4/2-column raised course card grid |
| `course` | Back breadcrumb, course hero banner with artwork, title, progress bar, and primary key, plus a vertical path of lesson nodes |
| `lesson` | Top progress bar, centered interactive stage card with prompt lines, and bottom check key bar |
| `community` | Centered header, sub-tab pills, search bar, featured wide card, and horizontal card shelf |
| `create` | Title plate, tab bar, and 2-column course workspace card grid (1 column on phone) |
| `settings` | Title plate, centered tab bar, and 2-column island cards with setting rows (1 column below 960px) |
| `profile` | Cover banner, circular avatar, name lines, tab pills, 6-column stats strip (3-column on phone), and 2-column activity islands |
| `search` | Search input pill, filter chips, and stacked icon-and-text result rows |
| `whats-new` | Title plate and release timeline entries with date pills, headings, summary lines, and media block |
| `page` | Title plate and stacked content rows |

### Anti-Flash Delay and Lifecycle

- Both `LoadingBlock` and `PageSkeleton` accept an optional `delayMs` prop defaulting to `150`.
- While waiting for `delayMs`, the container renders with `data-visible="false"` (`opacity: 0; pointer-events: none;`), keeping the shimmer sweep paused and avoiding any visual flash on fast loads.
- Once `delayMs` elapses (or immediately when `delayMs={0}`), `data-visible="true"` fades the skeleton in smoothly over `180ms` (`OutQuint`) and starts the single compositor-only shimmer sweep.
- `IntersectionObserver` sets `data-offscreen="true"` on both `LoadingBlock` and `PageSkeleton` whenever the element leaves the viewport, pausing the shimmer animation.
- `SiteApp` maps every route to its matching `PageShape` for both `lazyPage` definitions and the `<Suspense>` fallback.

## 5. Course and Lesson Loader (`CourseLoading`)

With Sema switched off (`SEMA_ON = false`), the course and lesson loader no longer depends on Sema for its visual experience:

- **Anti-flash entry (160ms):** During the first 160ms of `pending`, the visual emblem stays hidden (`data-visible="false"`). Fast chunk loads never flash the loader.
- **Calm geometric visual:** After 160ms, a minimal 3-node geometric pulse emblem and a subtle compositor-only progress shimmer bar fade in cleanly. Animation pauses immediately when `pending` becomes `false` or when off screen, and stays static under `prefers-reduced-motion: reduce`.
- **Clear context:** Displays whether a course or lesson is opening (`Loading course` / `Loading lesson`) along with the course name when available.
- **Smooth exit (180ms):** When `pending` becomes `false` after the loader became visible, it transitions out with `data-fading="true"` (`opacity: 0` + subtle scale) over `180ms` while the ready course or lesson renders underneath, then unmounts cleanly. Under `prefers-reduced-motion: reduce`, it unmounts immediately.
- **Quiet escape hatch:** If loading takes noticeable time (`800ms`), a quiet `Back` button fades in, returning to the parent course (when opened from a course), calling `onGoBack`, or navigating to `origin.path ?? '/library'`.

## 6. Verification Plan

- Typecheck (`npx tsc -b`) and full production build (`npm run build`, including `scripts/check-build.mjs`).
- Unit tests covering `course-loading.test.tsx`, route preloading, anti-flash delay, off-screen pause, all 11 `PageSkeleton` shapes, and existing navigation and tab-switch tests.
- Real Chrome verification on desktop (`1440x900`) and phone (`390x844`), light and dark modes, exercising smooth navigation across Home, Library, Community, Create, Settings, and Profile and capturing screenshots of rendered loading states.
