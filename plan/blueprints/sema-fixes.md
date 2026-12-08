# Blueprint: Sema shadow, dragging, size, pixel resolution, and Settings switch

## Purpose

This change fixes Sema's ground shadow and mouse/touch dragging in `src/site/sema/pixel/`, makes Sema larger with slightly lower, chunkier pixel resolution across the site, and adds a persisted `Show Sema` switch in Settings that unmounts Sema completely when off. It does not redesign Sema's art palette, head lighting, or bloub expression engine, and does not add page-light sampling.

## Files added and modified

### Added
- `plan/blueprints/sema-fixes.md`: this blueprint.
- `src/site/__tests__/sema-settings.test.tsx`: Vitest unit and DOM tests for the Settings `Show Sema` switch, persistence, reset, and verifying Sema renders nothing and starts no animation loop when off.
- `scripts/verify-sema-fixes.mjs`: Playwright verification script running in both Chromium and Firefox (mouse and touch) to check the shadow position during drag, tail attachment and shape during and after drag, release outside the window, and capture screenshots.

### Modified
- `src/site/sema/pixel/art.ts`: extend `Art` color parsing to accept 8-digit hex `#rrggbbaa` so translucent pixel shadows blend naturally on both light and dark surfaces while staying crisp whole art pixels.
- `src/site/sema/pixel/tail.ts`: replace raw tip-stretching displacement with cohesive semicolon-comma motion (bounded elastic translation, gentle pendulum swing, small non-inverting flex, and bounded flick) so the tail always reads as the lower mark of a semicolon while held and after release.
- `src/site/sema/pixel/renderer.ts`:
  - Remove the lagging `this.lean` spring and hardcoded `y = 290` / `+8` offsets from `drawGround`.
  - Compute the ground shadow's center, width, and vertical placement directly from Sema's live deformed head and tail silhouette bounds on every frame, sized dynamically so it never clips, floats, detaches, lags, or gets crossed by the tail.
  - Paint the shadow with two-step translucent dark pixels (`#181826` alpha in light mode, `#000000` alpha in dark mode) so it always darkens the ground surface cleanly.
  - Size head and tail `Art` buffers so Sema never clips at larger sizes or drags and never creates horizontal page overflow.
- `src/site/sema/pixel/PixelSema.tsx`:
  - Update `chooseArtPixelSize` and default `size` (80) so Sema renders with chunkier, crisp integer CSS art pixels (`artPx >= 2`, targeting ~20 to 24 art pixels across the head).
  - Fix all pointer/touch drag faults: ignore non-primary mouse buttons, ignore concurrent second pointers while a drag is active, call `preventDefault()` on drag start, refresh element rect on `pointerdown` and `scroll`, improve tail vs head hit-testing (with generous touch slop on the tail), attach window-level `pointermove`/`pointerup`/`pointercancel`/`blur` listeners while dragging plus `onLostPointerCapture` and a mouse `e.buttons === 0` safety release.
  - Couple tail grabs with a gentle head lean and downward gaze toward the tail, keep a minimum head-to-tail gap during downward drags, and bound flick velocity on release.
- `src/site/home/HomeSema.tsx`, `src/site/home/HomePage.tsx`, `src/site/home/home.css`:
  - Increase Home Sema size (`52` -> `78`) and expand `.sx-home-welcome-sema-wrap` to match.
  - Accept `showSema?: boolean` (default `true`) on `HomePage`; omit Sema completely when `false`.
- `src/site/welcome/WelcomePage.tsx`:
  - Increase Welcome Sema size (`52` -> `88`) and accept `showSema?: boolean` (default `true`); omit Sema completely when `false`.
- `src/site/pages/CourseRemakePage.tsx`:
  - Increase course/lesson remake Sema size (`60` -> `90`) and accept `showSema?: boolean` (default `true`); omit Sema completely when `false`.
- `src/site/settings/settingsModel.ts`:
  - Add `showSema: boolean` to `SitePrefs`, `DEFAULT_SHOW_SEMA = true`, normalize it in `normalizePrefs`, and include it in `DEFAULT_SITE_PREFS` and `isAtDefaultSettings`.
- `src/site/settings/SettingsSema.tsx`, `src/site/settings/SettingsPage.tsx`, `src/site/settings/settings.css`:
  - Increase Settings Sema size (`64` -> `104`) and expand `.sx-settings-sema-stage` (`124px` x `152px`).
  - Add the `Show Sema` row (`CapsuleControl` with `On` / `Off`, `testId="settings-show-sema"`) at the top of the Sema section. When off, do not render `SettingsSema` or the appearance pickers so Sema renders nothing and runs nothing.
- `src/site/SiteApp.tsx`:
  - Pass `showSema={prefs.showSema}` to `HomePage`, `WelcomePage`, and `CourseRemakePage`.

## Exports and signatures

- `src/site/settings/settingsModel.ts`:
  - `export const DEFAULT_SHOW_SEMA = true`
  - `export interface SitePrefs { logoClickTarget: LogoClickTarget; showSema: boolean; semaShape: SemaShapeName; semaTail: SemaTailName; semaExpression: SemaExpressionName }`
- `src/site/home/HomePage.tsx`:
  - `HomePageProps.showSema?: boolean` (defaults to `true`)
- `src/site/welcome/WelcomePage.tsx`:
  - `WelcomePageProps.showSema?: boolean` (defaults to `true`)
- `src/site/pages/CourseRemakePage.tsx`:
  - `CourseRemakePageProps.showSema?: boolean` (defaults to `true`)
- `src/site/sema/pixel/art.ts`, `tail.ts`, `renderer.ts`, `PixelSema.tsx`: existing exported names and signatures stay unchanged.

## Order inside modified modules

1. `art.ts`: `RGBA` cache and hex parser (6-digit and 8-digit), `Art` class, `cleanup`, `pixelLine`, `dissolve`.
2. `tail.ts`: `SPINE` and `PIVOT`, types, `curve`, `Tail` class (history ring + cohesive `balls` solver), `tubeAt`.
3. `renderer.ts`: `RigFrame`/`Extras`/`View` types, `Layer`, `eyeSize`/`anchors`, `LitRenderer` (`draw`, `toScreen`, `drawTail`, `drawHead`, `drawCheck`, `drawEyes`, `drawMouth`, `drawGround`).
4. `PixelSema.tsx`: types, constants, `resolveSemaBehavior`, `POKE_REACTIONS`, `detectDark`, `chooseArtPixelSize`, `PixelSema` component (refs, effects, rAF loop, hit-testing, pointer/window drag lifecycle, render).
5. `settingsModel.ts`: types, keys, defaults (including `DEFAULT_SHOW_SEMA`), `normalizePrefs`, load/save helpers, `isAtDefaultSettings`, format helper.

## Key algorithms and edge cases

1. **Ground shadow tracking (`LitRenderer.drawGround`):**
   - Collect the deformed silhouette bounds on the current frame: deformed head center/half-width/bottom and deformed tail balls' minX, maxX, bottomY (taking `apply(M, x, y)` + `(r.headX, r.headY)`).
   - Shadow horizontal center `sx` is computed directly from the combined deformed horizontal bounds (`0.45 * headCx + 0.55 * tailCx` when tail is visible, else `headCx`), with zero spring lag and zero hardcoded `+8` shift.
   - Shadow horizontal radius `rx` scales directly from the deformed footprint half-width (`deformedHalfW * 0.72`), narrowing gently with lift and widening slightly when squashed or stretched horizontally.
   - Shadow vertical position `sy`: let `lowY` be the lowest deformed point of Sema (tail tip if visible, else head bottom) and `restGroundY` be the resting ground line (`272` with tail, `108` without). Let `contactGap = 8` bloub units.
     - If `lowY + contactGap >= restGroundY` (pulled down or stretched down): `sy = lowY + contactGap`, so Sema never passes through or below its shadow.
     - If `lowY + contactGap < restGroundY` (lifted up): `lift = restGroundY - (lowY + contactGap)`, and `sy = lowY + contactGap + Math.min(lift * 0.22, 14)`, keeping the shadow close under Sema while still conveying lift via subtle narrowing.
   - Dynamic `Art` dimensions (`halfW * 2` by odd `halfH * 2 + 1`, with center `cy = halfH + 0.5` and `ry >= 1.55`) prevent clipping at any size or stretch and produce a stepped, rounded pixel-art ellipse rather than a flat bar.
   - Translucent 2-step dark colors (`#18182636` / `#1818261a` in light mode, `#00000094` / `#0000004a` in dark mode) ensure the shadow is always darker than the surface in both light and dark themes.

2. **Cohesive semicolon tail drag (`Tail.balls` + `PixelSema`):**
   - On tail grab, map pointer delta through a soft elastic curve capped at `maxGrab = 32` bloub units horizontally and `[-12, 30]` vertically so the tail can never detach or collide upward into the head.
   - Inside `Tail.balls`, translate the whole comma cohesively by `0.78 * grab` while adding only a small bounded tip follow (`0.22 * grab * free`, clamped so vertical compression never inverts the spine) and a gentle pendulum tilt clamped to `[-22, 22]` degrees. Keep ball radii nearly intact (at most 6% thinning).
   - While `tailGrabbing` is active, apply a subtle linked head lean (`targetDx = pullX * 0.22`, `targetDy = Math.max(0, pullY * 0.18)`), direct Sema's gaze toward the tail, and show a reactive face (`surprised` / `giggle`).
   - On release, cap the flick impulse (`clamp(-pullX * 2.2, -110, 110)` when dragged, `160` on quick tap) so the tail wags crisply and settles as a clean comma.

3. **Reliable drag lifecycle (`PixelSema.tsx`):**
   - Ignore `e.pointerType === 'mouse' && e.button !== 0`.
   - Ignore a second `pointerdown` while `p.pointerId !== -1`.
   - Call `e.preventDefault()` on active `pointerdown` and refresh `hostRef.getBoundingClientRect()`.
   - Tail hit-testing (`isOverTail`): compute nearest distance to any deformed tail ball and distance to head center; pick tail when within ball radius plus pointer slop (`10px` touch, `6px` mouse) and not clearly inside the upper/middle head body.
   - While dragging (head or tail), listen on `window` for `pointermove`, `pointerup`, `pointercancel`, and `blur`, and on the host element for `onLostPointerCapture`. Also release immediately if a mouse `pointermove` arrives with `e.buttons === 0`. Clean up all window listeners on release and unmount.
   - During downward body drags, clamp negative `followLagY` so the head never collides into the top of the tail.

4. **Size and lower chunky pixel resolution:**
   - Sizes across the site: Home `52 -> 78`, Welcome `52 -> 88`, CourseRemake `60 -> 90`, Settings `64 -> 104`, default `56 -> 80`.
   - `chooseArtPixelSize(heightPx)` returns integer CSS pixel sizes targeting ~20 to 25 art pixels across the head: `2` for `heightPx < 120`, `3` for `120 <= heightPx < 175`, `4` for `175 <= heightPx < 235`, `5` above. Every art pixel stays a whole integer multiple on the grid with `image-rendering: pixelated`.

5. **Settings `Show Sema` switch:**
   - Stored in `SitePrefs` (`syntax.site.prefs.v1`) as `showSema`, defaulting to `true`.
   - When `false`, `HomePage`, `WelcomePage`, `CourseRemakePage`, and `SettingsPage` do not mount `Sema`/`PixelSema` at all, so zero canvases, zero `requestAnimationFrame` callbacks, and zero listeners exist.
   - `Reset all settings` restores `showSema` to `true`.

## Dependencies

- Depends only on existing `src/site/sema/bloub`, `src/site/components/capsule`, `src/site/settings/settingsModel.ts`, and standard browser DOM/Canvas APIs.
- No new npm packages.
- `SiteApp`, `HomePage`, `WelcomePage`, `CourseRemakePage`, and `SettingsPage` depend on `SitePrefs.showSema`.

## Alternatives considered

1. **CSS radial-gradient ellipse for the shadow (as in `sema-light.md`):** Simpler to blur, but breaks Sema's crisp whole-pixel aesthetic and requires a separate DOM coordinate sync path. Keeping the existing `ground` pixel canvas with 8-digit hex alpha and live deformed bounds stays 100% pixel-art and keeps all three layers on one grid.
2. **Global React context for `showSema` instead of prop threading from `SiteApp`:** Context would hide the data dependency and require every standalone page test to wrap a provider. Passing `showSema?: boolean` (default `true`) from `SiteApp` matches how `SiteApp` already passes `prefs`, `soundOn`, and `colorMode`, keeps standalone tests working unchanged, and adds zero new abstractions.

## Original behaviour preserved and verification

- Keeps Sema's approved lit pixel-art blueberry/cream/ink palette, shading bands, eye glints, rosy cheeks, and semicolon silhouette (DECISIONS N27, N28, N34).
- Verified by:
  - Vitest (`src/site/__tests__/sema-settings.test.tsx` + full `npx vitest run`): switch defaults on, hides Sema everywhere and stops rAF when off, persists across reload, resets on Reset all settings.
  - Playwright (`scripts/verify-sema-fixes.mjs`) in Chromium and Firefox (mouse + touch): shadow stays centered under Sema with no lag and never crossed by tail during drag; tail stays attached and keeps semicolon aspect/hook while held and after release; releasing outside window and window blur always restore rest pose; dark-mode shadow is darker than the card background; zero horizontal page overflow at 1440x900 and 390x844.
  - Visual inspection of before and after screenshots in `C:/Users/thetj/syntax-next-planning/scratch/SEMA/shots/`.

## Taken from the private product study

None.
