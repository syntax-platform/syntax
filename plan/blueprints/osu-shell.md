# Blueprint: osu! Shell Mode (`src/site/osuShell/`)

## Goal

When the **New Library** (osu! Experience) Labs flag (`newLibrary`) is enabled, replace the classic top-bar `Home | Library` shell with an authentic osu!-style `ScreenStack` rooted at `MainMenu` (`ButtonSystem` + beating Syntax S logo), while keeping classic Syntax 100% untouched when the Lab is off.

## Architecture & Boundaries

1. **Single clean switch in `SiteApp.tsx`:**
   - Read `useLab('newLibrary')` once in `SiteAppInner`.
   - When `false`: render classic `SiteFrame` + `KeepAlivePane` (`Home`, `Library`, `Profile`) + `Switch` exactly as before.
   - When `true`: render `<OsuShell>` for every top-level screen except full-screen interactive lessons (`/course/:id/lesson/:lessonId`), which continue to render full-screen without chrome.

2. **Isolated module (`src/site/osuShell/`):**
   - `OsuShell.tsx`: Full-viewport dark stage (`100dvh`, zero classic `Home | Library` top nav). Renders either:
     - `MainMenu` when on `/` (Home), OR
     - The active routed Syntax screen (`/library`, `/settings/community`, `/create`, `/profile`, `/settings`, `/whats-new`, etc.) inside a clean osu! screen container with a bottom-left osu!-style sheared **Back** footer button (plus `Escape` to pop back up the stack to `MainMenu`).
   - `MainMenu.tsx`: Converted from `vendor/osu/osu/osu.Game/Screens/Menu/MainMenu.cs`, `ButtonSystem.cs`, `MainMenuButton.cs`, and `OsuLogo.cs`:
     - Full-bleed dimmed & subtly blurred featured course background with smooth pointer parallax.
     - Centered beating **Syntax S logo** (with outer ripple pulse rings, subtle beat scale, and hover spring).
     - Clicking the S logo (or pressing `Enter`/`Space`) shifts the logo left and fans out 5 osu!-style slanted `MainMenuButton` tiles (`OutQuint` / `OutElastic` stagger):
       1. **Learn** -> `/library` (osu! `SongSelect`)
       2. **Community** -> `/settings/community`
       3. **Create** -> `/create`
       4. **Profile** -> `/profile`
       5. **Settings** -> `/settings`
     - Pressing `Escape` or clicking outside closes the fanned buttons back to the centered logo.
     - On phone (`< 700px`), tapping the logo transitions cleanly into a vertical stack of crisp full-width slanted action buttons (`>= 48px` tap targets) with zero horizontal overflow.
   - `osu-shell.css`: Styles for `OsuShell`, `MainMenu`, beating S logo, fanned slanted buttons, and the bottom-left Back footer bar. Only `transform` and `opacity` animate; `prefers-reduced-motion` is honored.

3. **Authentic `SongSelect` Orientation (`src/site/library/carousel/`):**
   - Slanted wedges (`BeatmapTitleWedge`, `BeatmapMetadataWedge`, Collectible Card & Mastery, and `Start Lesson`) sit on the **LEFT** (`left: 0`), sheared cleanly with osu!'s `SHEAR_DEGREES` (`-atan(0.2)` / `atan(0.2)`).
   - The sweeping curved carousel (`Carousel.tsx`, `Panel.tsx`) sits on the **RIGHT** (`right: 0`), with `Search Your Courses` and `Browse All` above it.
   - Panels anchor to the right edge and extend leftward WITHOUT `counter` horizontal flattening, so every panel's leading left edge (chevron + title) visibly traces osu!'s circular wheel arc (`offsetX(dist, halfHeight)`).

## Invariants

- Classic Syntax (`newLibrary` off) is completely unaffected.
- Deep links (`/library`, `/community`, `/create`, `/profile`, `/settings`, `/course/...`) work directly in both modes.
- Dev tools (`States` panel, `LogViewer`), `CreateSheetHost`, and `PlayerLoader` -> `LessonScreen` work cleanly inside `OsuShell`.
- Zero em dashes in code, comments, copy, or docs.
