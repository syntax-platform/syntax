# Display Scaling and Responsive Sizing System

## Why

Syntax was tuned for laptops (`1440x900`) and phones (`390x844`). On larger desktop displays (`1920x1080`, `2560x1440` iMac, and 4K/ultrawide), three fixed constants keep the entire interface looking small and stranded in empty canvas:

- `--sx-content-max: 1160px` leaves over half of a `2560px` screen empty.
- `--sx-text-*` and `--sx-bar-height` stay fixed at laptop sizes (`15px` body, `64px` bar).
- Home's Board unit `--u` caps at `0.0625rem` (`1px`), preventing the Board from growing on tall displays.

## Goals

- Keep `390x844` phone word sizes, spacing, and touch targets unchanged (N182).
- Keep `1024x768` and `1440x900` visually identical to the hand-tuned baseline.
- Scale stage widths, gutters, bars, type roles, reading columns, and Home's Board comfortably on `1920x1080` and `2560x1440+`.
- Avoid `zoom` and `transform: scale()` entirely so hit-testing, fixed positioning, portal pop-ups, scrollbars, and crisp text rendering never break.
- Honor browser font-size settings, user zoom, and reduced motion.
- Keep zero merge conflict with `src/site/lesson/parts/` by exposing clean CSS variables from `tokens.css` that lesson parts can inherit later.

## Rejected Approaches

1. **CSS `zoom` or `transform: scale()` on root:** breaks fixed positioning, popover coordinates, `getBoundingClientRect()` hit-testing, and text sharpness on non-integer DPI ratios.
2. **Unbounded `vw` root `font-size`:** overrides browser font-size preferences and explodes on ultrawide short windows (`2560x800`).
3. **Per-screen magic breakpoints:** duplicates numbers across files and causes screens to resize out of sync when dragging a window across widths.

## Architecture

One source of truth in `src/site/core/theme/tokens.css`, gated by both **width and height** so short ultrawide windows never blow up text vertically:

| Token | Phone (`<640px`) | Narrow Desk / Laptop (`640px` to `1599px`) | Desktop (`>=1600px` and `>=860px` tall) | Large Display (`>=2200px` and `>=1100px` tall) |
| --- | --- | --- | --- | --- |
| `--sx-scale` | `1` | `1` | `1.125` | `1.25` |
| `--sx-stage-max` | `1160px` | `1160px` | `1380px` | `1600px` |
| `--sx-content-max` | `var(--sx-stage-max)` | `var(--sx-stage-max)` | `var(--sx-stage-max)` | `var(--sx-stage-max)` |
| `--sx-read-max` | `720px` | `720px` | `780px` | `840px` |
| `--sx-gutter` | `16px` | `24px` | `32px` | `40px` |
| `--sx-shell-pad` | `var(--sx-gutter)` | `var(--sx-gutter)` | `var(--sx-gutter)` | `var(--sx-gutter)` |
| `--sx-bar-height` | `56px` (phone bar) | `64px` | `70px` | `76px` |
| `--sx-control-height` | `44px` | `44px` | `46px` | `48px` |
| `--sx-text-display` | `1.75rem` (28px) | `1.75rem` (28px) | `2rem` (32px) | `2.1875rem` (35px) |
| `--sx-text-title` | `1.375rem` (22px) | `1.375rem` (22px) | `1.5625rem` (25px) | `1.71875rem` (27.5px) |
| `--sx-text-item` | `1rem` (16px) | `1rem` (16px) | `1.125rem` (18px) | `1.25rem` (20px) |
| `--sx-text-body` | `0.9375rem` (15px) | `0.9375rem` (15px) | `1.03125rem` (16.5px) | `1.125rem` (18px) |
| `--sx-text-meta` | `0.8125rem` (13px) | `0.8125rem` (13px) | `0.90625rem` (14.5px) | `0.96875rem` (15.5px) |

All existing consumers of `--sx-content-max`, `--sx-gutter`, `--sx-bar-height`, and `--sx-text-*` automatically scale together.

## Screen Integration

- **Tokens (`src/site/core/theme/tokens.css`):** Define `--sx-scale`, `--sx-stage-max`, `--sx-read-max`, `--sx-shell-pad`, `--sx-control-height`, and the two width-and-height desktop tiers. Keep `--sx-content-max` aliased to `--sx-stage-max`.
- **Frame & Shell (`frame.css`, `shell.css`):** Use `--sx-shell-pad` for bar/main horizontal padding, keep `max-width: calc(var(--sx-stage-max) + var(--sx-shell-pad) * 2)`, and scale desktop bar controls cleanly.
- **Shared UI (`ui/page/page.css`, `ui/lane/lane.css`, `ui/action/action.css`, `ui/dialog/dialog.css`, `ui/sheet/sheet.css`):** Use `--sx-read-max` for narrow reading pages, scale cover-grid track minimum and lane card width with `--sx-scale`, and use `--sx-control-height` for primary buttons.
- **Home (`home/home.css`):** Raise Home Board's `--u` ceiling from `0.0625rem` to `calc(0.0625rem * var(--sx-scale))` and scale the Board's column/gap proportions so it stays crisp and non-scrolling at `1920x1080` and `2560x1440`.
- **Profile, Settings, Community, Search, Create:** Replace fixed `720px` reading/settings/create column caps with `var(--sx-read-max)`, and scale key display headings/sidebars/banners softly with `--sx-scale`.
- **Lesson Screen (`lesson/screen/lesson.css`):** Keep `src/site/lesson/parts/` untouched. Expose `--sx-lesson-col-max: calc(540px * var(--sx-scale))` so the lesson frame and shelf scale cleanly without editing lesson part files.

## Verification Plan

Verify in a real browser (`test-syntax` skill), light and dark mode, with zero horizontal overflow and zero clipping at:
1. `390x844` (phone)
2. `1024x768` (narrow desk)
3. `1440x900` (laptop)
4. `1920x1080` (desktop)
5. `2560x1440` (large iMac display)

Also verify dynamic resizing across breakpoints and run `npx tsc -b`, Vitest tests, and `VITE_SYNTAX_CHANNEL=beta npm run build`.
