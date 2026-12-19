# Unified page and overlay motion (U6)

This blueprint defines one shared entrance choreography, one shared overlay enter and exit pair, and a complete set of motion tokens across `src/site/` (excluding `src/site/sema/`, which is unchanged).

## 1. Motion inventory before U6

Every entrance, overlay animation, loop, and transition in `src/site/` outside `src/site/sema/`:

| File | Selector | Property / keyframe | Duration | Easing | Delay | When it runs |
|---|---|---|---|---|---|---|
| `src/site/theme/tokens.css` | `.sx-pressable` | `transform`, `background-color`, `border-color`, `color` | `var(--sx-dur-press)` / `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Hover and active press |
| `src/site/theme/tokens.css` | `.sx-mark:hover .sx-mark-rainbow` | `sx-rainbow-flow` (`background-position`) | `5.5s` | `linear` | 0 | Pointer hover on channel mark |
| `src/site/frame/frame.css` | `.sx-skip-link` | `transform` | `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Keyboard focus |
| `src/site/frame/frame.css` | `.sx-search-wrap` | `border-color`, `background-color` | `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Hover and focus |
| `src/site/frame/frame.css` | `.sx-phone-settings-pill[data-ready='true']` | `transform` | `240ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` (literal) | 0 | Settings subbar tab change |
| `src/site/frame/frame.css` | `.sx-phone-tab` | `color` | `120ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` (literal) | 0 | Phone dock tab active change |
| `src/site/frame/frame.css` | `.sx-phone-tab-pill[data-ready='true']` | `transform` | `240ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` (literal) | 0 | Phone dock tab switch |
| `src/site/frame/frame.css` | `.sx-phone-tab-icon` | `transform` | `90ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` (literal) | 0 | Phone dock tab press |
| `src/site/frame/frame.css` | `.sx-page-enter` | `sx-page-fade-in` (`opacity: 0.4 -> 1`) | `120ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` (literal) | 0 | Every route mount AND every keep-alive tab return |
| `src/site/frame/frame.css` | `.sx-pancake > span` | `transform`, `opacity` | `var(--sx-dur-base)` / `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Site menu open/close |
| `src/site/frame/DesktopBar.tsx` | `.sx-desk-settings-group`, `.sx-desk-main-nav` | `opacity`, `x` (framer-motion) | `240ms` (`0.24`) | `[0.2, 0.8, 0.2, 1]` | 0 | Switching between main bar and settings bar |
| `src/site/home/home.css` | `.sx-home-streak-num.is-rolling` | `sx-streak-roll` + `sx-streak-fade` | `600ms` / `300ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` / `ease-out` | 0 | Streak counter increment |
| `src/site/home/home.css` | `.sx-home-streak-day-mark` | `transform`, `outline-color` | `120ms` (literal), `90ms` on active | `cubic-bezier(0, 0, 0.2, 1)` / `cubic-bezier(0.2, 0.8, 0.2, 1)` | 0 | Streak day hover and press |
| `src/site/home/home.css` | `.sx-home-tile-link` | `transform` | `90ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` | 0 | Tile press |
| `src/site/home/home.css` | `.sx-home-lead-card`, `.sx-home-lane-card` | `outline-color`, `transform` | `150ms` / `90ms` (literal) | `cubic-bezier(0, 0, 0.2, 1)` / `cubic-bezier(0.2, 0.8, 0.2, 1)` | 0 | Hover and press |
| `src/site/home/home.css` | `.sx-lead-lesson-title.is-rolling-in` / `-prev` | `sx-lead-roll-in` / `sx-lead-roll-out` | `300ms` (literal) | `var(--sx-ease-out)` | 0 | Lesson completion transition on Home |
| `src/site/home/home.css` | `.sx-lesson-step.is-done.is-animating` | `sx-step-in` (`scaleX: 0 -> 1`) | `360ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `var(--i) * 35ms` | Lesson completion transition on Home |
| `src/site/home/home.css` | `.sx-lead-filled-word`, `.sx-home-lane-more` | `background-color`, `color` | `150ms` (literal) | `cubic-bezier(0, 0, 0.2, 1)` | 0 | Hover |
| `src/site/home/home.css` | `.sx-lead-spinner` | `sx-spin` (`rotate(360deg)`) | `650ms` | `linear` | 0 | While opening a lesson |
| `src/site/library/library.css` | `.sx-lib-strip-btn`, `.sx-lib-strip-arrow`, `.sx-lib-strip-arrow-disc` | `color`, `opacity`, `background-color`, `transform` | `150ms` (literal), `var(--sx-dur-press)` | `var(--sx-ease-out)` | 0 | Hover, press, scroll cue visibility |
| `src/site/library/library.css` | `.sx-lib-menu-chev` | `transform` (`rotate(180deg)`) | `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Sort/filter menu open |
| `src/site/library/library.css` | `.sx-lib-grid.is-updating` | `sx-lib-grid-settle` (`opacity: 0.45 -> 1`) | `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | On sort/filter change |
| `src/site/profile/profile.css` | `.sx-profile-hero` | `sx-profile-hero-in` (`opacity: 0 -> 1`, `translateY(12px)`) | `320ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` | 0 | Profile mount (contradicts shared entrance) |
| `src/site/profile/profile.css` | `.sx-profile-avatar-shell` | `sx-profile-avatar-pop` (`opacity: 0 -> 1`, `scale(0.92)`) | `280ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `80ms` | Profile mount (contradicts shared entrance) |
| `src/site/profile/profile.css` | `.sx-orbit-rings-layer` | `sx-profile-orbits-in` (`opacity: 0 -> 1`) | `360ms` (literal) | `ease-out` | `140ms` | Profile mount (contradicts shared entrance) |
| `src/site/profile/profile.css` | `.sx-orbit-planet-btn` | `sx-profile-planet-in` (`opacity: 0 -> 1`, `scale(0.6)`) | `240ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `180ms + i*40ms` | Profile mount (contradicts shared entrance) |
| `src/site/profile/profile.css` | `.sx-profile-enter-tab` (`.sx-profile-enter-1..3`) | `sx-profile-tab-in` (`opacity: 0 -> 1`, `translateY(10px)`) | `260ms` (literal) | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `120ms / 170ms / 220ms` | Profile mount (contradicts shared entrance) |
| `src/site/profile/profile.css` | `.sx-orbit-ring-2`, `.sx-orbit-track-1..3`, `.sx-orbit-upright-1..3` | `sx-orbit-spin-ccw`, `sx-orbit-drift-1..3`, `sx-orbit-counter-drift-1..3` | `72s`, `18s / 24s / 30s` | `linear`, `ease-in-out` | 0 | Continuous while visible (`data-paused` off-screen or hidden) |
| `src/site/profile/profile.css` | `.sx-profile-avatar-img`, `.sx-profile-avatar-sema`, `.sx-orbit-planet-btn`, `.sx-donut-segment` | `border-color`, `opacity`, `transform` | `150ms` / `180ms` (literal) | `cubic-bezier(0, 0, 0.2, 1)` | 0 | Hover and highlight |
| `src/site/search/search.css` | `.sx-search-outline-edge`, `.sx-site-search-icon`, `.sx-search-input` (desk bar) | `transform`, `opacity` | 360ms | `cubic-bezier(0.32, 0.72, 0, 1)` | 0 to 120ms | Search open and close (N73) |
| `src/site/search/search.css` | `.sx-search-panel` | `sx-search-drop` (`opacity: 0 -> 1`, `translateY(-4px)`) | `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Search panel open (no exit) |
| `src/site/ui/menu/menu.css` | `.sx-menu-panel` | `sx-overlay-in` (`opacity`, `translateY(-6px) scale(0.94)` from the button's corner), its rows `sx-menu-rows` (`opacity`, `translateY(-3px)`) 50ms later; closing `sx-overlay-out` to `scale(0.97)` | 240ms open (slight spring, `cubic-bezier(0.2, 0.9, 0.25, 1.06)`), 130ms close | spring / `var(--sx-ease-in)` | 0 / 50ms | Menu open and close on a desk |
| `src/site/ui/menu/menu.css` | `.sx-menu-sheet .sx-menu-item` | `transform` (`scale(0.98)` while pressed) | 140ms | `var(--sx-ease-out)` | 0 | A row pressed in a phone menu |
| `src/site/ui/dialog/dialog.css` | `.sx-dialog` | `sx-dialog-in` (`opacity: 0 -> 1`, `translateY(6px) scale(0.985)`) | `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Dialog open (no exit) |
| `src/site/ui/sheet/sheet.css` | `.sx-sheet-dialog` | `sx-sheet-dialog-in` (`opacity: 0 -> 1`, `translateY(6px) scale(0.985)`) | `var(--sx-dur-fast)` | `var(--sx-ease-out)` | 0 | Desk sheet open (no exit) |
| `src/site/ui/sheet/sheet.css` | `.sx-sheet-content[data-vaul-drawer]`, `.sx-sheet-overlay[data-vaul-overlay]` | `transform`, vaul enter/exit | `0.38s` / `0.32s` (literal) | `cubic-bezier(0.32, 0.72, 0, 1)` (literal) | 0 | Phone sheet open/close/snap |
| `src/site/ui/activity/activity.css` | `.sx-activity-stack` | `sx-activity-bar-grow` (`scaleY: 0 -> 1`), `block-size`, `opacity` | `260ms` / `200ms` (literal) | `cubic-bezier(0, 0, 0.2, 1)` | `var(--bar-index) * 20ms` | Activity chart mount and range switch |
| `src/site/ui/activity/activity.css` | `.sx-activity-square` | `background-color` | `150ms` (literal) | `ease` (literal) | 0 | Hover/active |
| `src/site/ui/activity/activity.css` | `.sx-activity-placeholder` | `sx-activity-waiting` (`opacity`) | `2s` | `ease-in-out` | 0 | Loading state |
| `src/site/components/progressDonut.css` | `.sx-donut-segment`, `.sx-donut-legend-row` | `opacity`, `transform`, `background-color` | `180ms` / `90ms` (literal) | `cubic-bezier(0, 0, 0.2, 1)` / `var(--sx-ease-out)` | 0 | Slice/legend hover and highlight |
| `src/site/components/courseCover.css` | `.sx-lib-cover`, `.sx-lib-prog-fill` | `outline-color`, `transform` | `var(--sx-dur-fast)`, `var(--sx-dur-press)`, `300ms` (literal) | `var(--sx-ease-out)` | 0 | Hover, press, progress fill update |
| `src/site/components/courseCover.css` | `.sx-lib-cover.is-just-added` | `sx-lib-added-outline` (`outline-color`) | `1.6s` | `var(--sx-ease-out)` | 0 | Newly added course highlight |
| `src/site/ui/tabs/glide.ts`, `tabs.css` | `.sx-plate`, `.sx-tab-window` | `transform`, `opacity` | `280ms`, one clock | `cubic-bezier(0.28, 0.84, 0.14, 1)` | 0 | The pill, the desk bar's outline and the lesson tab ([tabs.md](tabs.md)) |
| `src/site/pages/devSema.css` | `.sx-dev-sema-chip`, `.sx-dev-sema-btn` | `border-color`, `color`, `background-color` | `120ms` (literal) | `ease` (literal) | 0 | Dev page hover |
| `src/site/ui/state/state.css` | `.sx-loading-block` | `sx-loading-pulse` (`opacity`) | `1800ms` | `ease-in-out` | 0 | Loading block while visible |

## 2. Shared motion tokens (`src/site/theme/tokens.css`)

All UI durations and easings come from `src/site/theme/tokens.css`. No CSS file under `src/site/` (outside `src/site/sema/`) writes literal `ms` durations or literal `cubic-bezier(...)` curves for UI entrances, exits, or state transitions. Continuous ambient loops (orbit drift, loading pulse, spinner) keep their own descriptive cycle periods.

| Token | Value | Purpose |
|---|---|---|
| `--sx-dur-press` | `90ms` | Active press feedback (`scale(0.98)` / `scale(0.92)`) |
| `--sx-dur-enter` | `120ms` | Page first-visit entrance (T1 ruling: opacity `0.4 -> 1`) |
| `--sx-dur-exit` | `120ms` | Overlay exit animation |
| `--sx-dur-fast` | `160ms` | Overlay enter, hover/focus state transitions |
| `--sx-dur-base` | `220ms` | Standard interactive motion (capsule pill, donut highlight, activity bar grow) |
| `--sx-dur-nav` | `240ms` | Navigation pill slide (phone dock pill, settings subbar pill, desktop bar area swap) |
| `--sx-dur-slow` | `300ms` | Expressive state transitions (progress bar fill, Home lesson-finish roll, streak counter) |
| `--sx-dur-sheet` | `360ms` | Phone bottom sheet slide and velocity snap |
| `--sx-stagger` | `35ms` | Step delay for meaningful sequential reveals (lesson steps, activity bars) |
| `--sx-ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Primary deceleration curve for entrances, slides, and state transitions |
| `--sx-ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Crisp acceleration curve for overlay exits |
| `--sx-ease-sheet` | `cubic-bezier(0.32, 0.72, 0, 1)` | Bottom sheet drag/snap curve on phones |

## 3. One page entrance choreography

1. **First visit to any page** (cold route mount in `SiteApp`, or first time a `KeepAlivePane` becomes active): the page enters as one unit using `.sx-page-enter` (`sx-page-fade-in`, `opacity: 0.4 -> 1` over `var(--sx-dur-enter)` with `var(--sx-ease-out)`, compositor-only). Total time to fully settled is 120 ms (well under the 300 ms cap). Nothing starts at `opacity: 0` or stays hidden longer than 120 ms.
2. **Return to a kept-alive tab** (Home, Library, or Profile after it has already been shown once): no entrance animation plays. `KeepAlivePane` tracks a three-state visibility phase (`idle -> entering -> shown`). When a tab starts active or becomes active for the first time after idle pre-mount, it enters once; once hidden and later shown again, `sx-page-enter` is not applied. The page is already there.
3. **Removed contradicting per-page entrances:**
   - Profile: remove `sx-profile-hero-in`, `sx-profile-avatar-pop`, `sx-profile-orbits-in`, `sx-profile-planet-in`, `sx-profile-tab-in`, and the `.sx-profile-enter-tab` / `.sx-profile-enter-1..3` staggered classes. Profile now enters cleanly with the rest of Syntax in 120 ms, while keeping its meaningful continuous orbit drift (`sx-orbit-spin-ccw`, `sx-orbit-drift-1..3`, paused off-screen and in hidden panes).
4. **Kept meaningful state-change motion (tokenized):**
   - Activity timeline bars growing once (`sx-activity-bar-grow`) using `var(--sx-dur-base)` and `var(--sx-ease-out)`.
   - Library sort/filter settle (`sx-lib-grid-settle`) using `var(--sx-dur-enter)` and `var(--sx-ease-out)` (`opacity: 0.45 -> 1`).
   - Home lesson-finish transitions (`sx-lead-roll-in`, `sx-lead-roll-out`, `sx-step-in`, `sx-streak-roll`) only run on state change (never on initial page load) and use `--sx-dur-slow`, `--sx-stagger`, and `--sx-ease-out`.
   - Profile orbits and Sema (`src/site/sema/`, untouched).

## 4. One shared overlay enter and exit pair

All four overlay families (Menu, Dialog, Sheet, Search) share one keyframe pair defined in `src/site/theme/tokens.css`:

- `@keyframes sx-overlay-in`: `opacity: 0 -> 1` and `transform: translateY(var(--sx-overlay-y, 4px)) scale(var(--sx-overlay-scale, 0.99)) -> translateY(0) scale(1)` over `var(--sx-dur-fast) var(--sx-ease-out) both`.
- `@keyframes sx-overlay-out`: reverse of `sx-overlay-in` over `var(--sx-dur-exit) var(--sx-ease-in) both`.
- `@keyframes sx-backdrop-in` / `@keyframes sx-backdrop-out`: `opacity: 0 <-> 1` over `var(--sx-dur-fast)` / `var(--sx-dur-exit)`.

Anchored popovers (Menu, Search) set `--sx-overlay-y: -4px; --sx-overlay-scale: 1`. Centred modals (Dialog, desktop Sheet) set `--sx-overlay-y: 6px; --sx-overlay-scale: 0.985`. Phone Sheet (`vaul` drawer) uses `--sx-dur-sheet` and `--sx-ease-sheet` for its swipeable bottom drawer.

A small shared hook `useOverlayPresence(open)` in `src/site/ui/overlayPresence.ts` gives `MenuPanel`, `ConfirmDialog`, and `SearchField` the same `data-state="open" | "closed"` lifecycle as Radix `Dialog` (`Sheet` on desktop):
- When `open` flips to `false` in a browser with motion enabled and CSS animations active, the overlay stays mounted with `data-state="closed"` (and `pointer-events: none`) until `onAnimationEnd` (with a 150 ms safety fallback).
- Under `prefers-reduced-motion: reduce`, or when computed `animationName` is `none` (such as jsdom unit tests), it unmounts immediately so focus and test assertions remain synchronous.

## 5. Hover, press, reduced motion, and smoothness

- **Hover and press:** Keep existing press scale (`var(--sx-dur-press)`). No hover rotation anywhere.
- **Reduced motion (`prefers-reduced-motion: reduce`):** Every entrance and exit becomes an instant show/hide (`animation: none !important`), interactive transitions disable, press transforms disable, and continuous loops (orbits, loading placeholders, spinners) stop.
- **Smoothness:** Every entrance and overlay animates only `transform` and `opacity`. No new `backdrop-filter`. No layout reads in scroll handlers or rAF loops. Scroll Paint stays near 0 ms/s at 4x CPU slowdown.

## 6. Verification plan

- Unit tests (`npx vitest run`): update `tab-switch.test.tsx` to assert `KeepAlivePane` applies `sx-page-enter` on first visit (both initial mount and after idle pre-mount) and omits `sx-page-enter` on keep-alive return; add coverage for `useOverlayPresence` and reduced motion.
- Typecheck and production build: `npx tsc -b` and `VITE_SYNTAX_SAMPLES=1 VITE_SYNTAX_CHANNEL=dev VITE_BASE=./ npm run build`.
- Browser proof at `390x844` and `1440x900` at 4x CPU slowdown (before and after):
  - 16 ms frame strips for the first 400 ms on Home, Library (first and return), Profile (first and return), Home return, Settings, Course, and opening Search.
  - CLS 0 on each first visit.
  - Tab switch longest task and max rAF gap no worse than before.
  - Scroll traces on each touched page with Paint near 0 ms/s.
