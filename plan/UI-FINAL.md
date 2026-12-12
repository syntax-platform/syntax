# UI final pass (plan, 2026-12-07 night)

The owner's list of 2026-12-07 ~23:15 (kept in the planning folder, owner-messages-2026-12-07.md) turned into slices. Each slice is one PR into `next` with a preview and screenshots. This file binds builders the same way design/screens/*.md does: a slice brief names the lines it changes, and every PR carries a conformance table against this file.

## 1. Names (use these words everywhere: code, briefs, reviews)

| Name | What it is | Code |
|---|---|---|
| Bar | Desk top bar; on phone the Top bar plus the Dock (bottom tabs) | `frame/DesktopBar`, `frame/PhoneFrame` |
| Board | Home's grid of tiles | `home/HomePage` |
| Tile | One block on the Board (Welcome, Streak, Lead course, Progress, Lanes) | `home/*` |
| Thick tab | The owner's word for the big rounded block that holds a section. Code name `Island` | `ui/island` (new home of `.sx-island`) |
| Notch | A circle cut out of a Thick tab's outline; something round (the avatar) sits in it and the outline wraps around it | `ui/island` `NotchedIsland` |
| Lane | A sideways-scrolling row of course covers (Also in progress, Not started) | `ui/lane` |
| Count mark | The small number beside a heading or nav item (Library 39, Extensions 15) | `ui/countMark` |
| Switch row | Segmented control with a sliding pill (Rolling year / 2026 / 2025, Week / Month / Year, Light / Dark / Auto) | `components/capsule` |
| Sheet | A panel that rises from the bottom on phones and is dismissed by swiping it down | `ui/sheet` |
| Planet | A category (Math, Computing, ...) drawn as a small 3D-looking sphere with its initials, on the Profile orbits | `ui/planet` |
| Orbit | The rings around the avatar on Profile | `profile/ProfileOrbit` |
| Menu | The pancake menu beside the profile button | `frame/SiteMenu` |

## 2. The Thick tab, ruled from the old site

Measured on the old site (origin/main, port 5311), Profile hero and Home cards: white (page) background, `2px solid rgba(0,0,0,.1)`, radius 22px, padding 24px, no shadow, no fill. The new site's grey filled islands with a shadow (`progressDonut.css` `.sx-island`) are what the owner rejected.

Rules:
- A Thick tab is an outline: `2px` border in a new token `--sx-tab-line` (light `rgba(0,0,0,.1)`, dark `rgba(255,255,255,.12)`), page background, radius `--sx-radius-tab: 22px`, padding 24px desk, 18px phone, no shadow.
- Never a Thick tab inside a Thick tab. Inside one, group with white space, a hairline (`1px var(--sx-border)`) or a heading, never another box.
- Space between Thick tabs: 24px desk, 16px phone. Space above a page title: 32px desk.
- Fewer of them. A page has at most 4 to 5 Thick tabs. "So much less stuff."
- Hover (only where the whole tab is a link): border goes to `--sx-ink-subtle`, no lift, no rotate.
- One shared component and stylesheet: `src/site/ui/island/Island.tsx` and `island.css` (`Island`, `IslandHeader`, `NotchedIsland`). Remove `.sx-island` rules from `progressDonut.css`. Register `Island` as a part target so a mod can restyle it.

### Notch
`NotchedIsland` draws its outline as one SVG path (not a border), so the line can bend around a circle: the top edge runs in from both corners, arcs down around the circle with a gap (default 10px) between the circle and the line, and carries on. The circle's centre sits on the top edge (half the avatar rises above the tab). The path is recomputed on resize (ResizeObserver), uses `vector-effect: non-scaling-stroke`, and the inside is the page background. Corner joins where the line meets the arc are rounded (radius 10px). Props: `notchSize`, `notchGap`, `notchAlign: 'center' | 'start'`.

## 3. Slices

| Id | Slice | Depends on | Who |
|---|---|---|---|
| CK1 | Clerk sign-in and sync; uninstall separate from delete account data | none | Iris Antigravity medium (running) |
| SM1 | Sema at every size; face variant for the avatar; Sema beside the course icon (superseded 2026-12-08 by SB1: Sema's face sits in the top bar profile button instead) | none | Iris Antigravity medium (running) |
| BH1 | Bug hunt, phone first, report only (scratch/UIF/BUGS.md) | none | laptop Codex (running) |
| U1 | UI kit: Island and NotchedIsland, Count mark, tokens; restyle every Thick tab on every page to section 2 | none | laptop Antigravity medium |
| T1 | Phone tab switching: instant and smooth (section 4) | none | laptop Antigravity medium |
| U4 | Phone search as an icon that expands; Add page (zoom fix, spacing, swipe-down Sheet) | none | laptop Antigravity medium |
| U2 | Profile overhaul (section 5) | U1, SM1, CK1 | next free slot |
| U3 | Home overhaul against Atsumaru and home.md (section 6) | U1 | next free slot |
| U5 | Fix list from BUGS.md, in batches of about 10 | BH1 | after BH1 |
| U6 | Motion pass: every page enters with the same choreography, checked frame by frame | U1 to U3 | last |

## 4. Phone tab switching (T1)

Owner: "It should be fast but with super smooth switching ... feels like it's instant but smooth. This one feels jittery, like it swaps back and forth too quick."

What the code does now: `useTabIntent` sets a pending tab, the Dock pill moves with a framer-motion `layoutId` animation, and two frames later the route changes, which unmounts one page and mounts the other (Home mount is about 90 ms at 4x CPU). framer's layout animation runs on the main thread, so the mount stalls the pill mid-slide, and the re-render re-measures the pill, which can restart the slide: that is the "back and forth".

Design:
1. The Dock pill moves on the compositor: a CSS `transform: translateX(...)` with a CSS transition (about 240 ms, `cubic-bezier(.2,.8,.2,1)`), computed from the tab index. No `layoutId` for the Dock pill. A press shows at once (pressed tab icon scales to .92 for the press).
2. Keep-alive for the three Dock pages (Home, Library, Profile): once mounted, a page stays mounted and is hidden (`hidden` attribute plus `content-visibility: hidden`), so going back is a style change, not a mount. After Home settles, mount Library hidden on idle so the first switch is also instant. Each page keeps its own scroll position.
3. The incoming page fades in from opacity .4 to 1 over 120 ms (opacity only, compositor). The outgoing page disappears in the same frame. Nothing slides sideways, nothing shifts.
4. One source of truth for the active tab: the pressed tab is active from the press until the route agrees; it never flips back for a frame.
5. Proof: a frame strip (CDP screencast, 16 ms) for Home to Library to Home on 390x844 at 4x CPU, showing no frame where the pill goes backwards, no blank frame, no layout jump; longest task under 50 ms after the first visit; the owner's words checked line by line.

## 5. Profile (U2 / U2b)

Owner: "a complete master overhaul", "highlight the user, just the big icon with the profile picture", "circle outlines and the big thick tabs but with a cutout for the circle ... rounded around the edges ... flowy and creative", "make the planets 3D as well and rotate them", "separate the thick tabs on the profile page: Lessons over time, Sessions a day, Learning activity", "two thick tops ... like a half semicircle with the indent for the cutout".

- Hero: its own section at the top with name, sync status, account actions, and the 3D Orbit stage. Avatar 144px desk, 120px phone, at the centre of the orbits: the person's Clerk picture when signed in, otherwise Sema's face (SM1 `variant="face"`, stretchable, grey border visible).
- 3D Orbits: three tilted elliptical rings (shared 64 deg tilt from face-on with a -14 deg roll), drawn in the same pixel-art style as Sema in separate back (behind the avatar) and front (in front of the avatar) passes. Each ring turns at its own speed (36s, 54s reverse, 80s). Planets travel along their ring in 3D, shrinking and dimming behind the avatar and crossing over it in front. Reduced motion stops the turning and the spin.
- 3D Planets: one per category the person has studied (Math, Computing, Logic, Data, Physics, ... and any category a mod adds), with its initials drawn upright on top, size growing with lessons finished, colour from the category. Each planet is a spinning pixel-art sphere with a seeded surface texture (bands, craters, or spots) scrolling across Sema's lit sphere shading pipeline, rendered from one shared scheduler (`ui/planet/scheduler.ts`) that pauses when the page is hidden (`usePageVisible`). Hovering a Planet or a donut slice highlights the other; tapping pins; pressing outside or Escape clears.
- Two split notched Thick tabs below the Hero: on desk, two side-by-side `NotchedIsland` cards (`notchAlign="top-right"` and `"top-left"`) whose top inner corners curve around the orbit circle (diameter 360px, gap 24px) to form one semicircle-shaped indent across the 24px gap. On phone they stack and only the first carries the centered semicircle indent (diameter 288px, shrunk on narrow phones until it fits). The left/first tab holds "Your progress" (donut and metrics); the right/second holds "Learning summary" ("Lesson progress", "Study rhythm", "Finishes by course").
- Separate chart Thick tabs below, 24px apart (16px phone): "Learning activity" (the "Finishes by day" heatmap grid with the year Switch row beside the title), "Lessons over time" (Week / Month / Year stacked bar chart), and "Sessions a day" (weekday study rhythm bar chart and average finishes per active day). All share data code in `src/site/ui/activity/`.
- Bottom Thick tabs: "Your courses and tools" and "Account and this device" (storage meter, backup, uninstall vs delete account data from CK1).

## 6. Home (U3)

Owner: Home "still just needs improvement", the "Not started" lane, "things rotate when you hover", "the middle one doesn't look that good", the streak tile "looks terrible", "so much interactivity missing", the resume item lacks "the text underlining or the outline thing", Lanes should snap on phones and covers clip at the edge (and their hover outline), Sema beside the course icon (superseded 2026-12-08: the owner moved it to the top bar profile button). "Take from Atsumaru."

- No rotation on hover anywhere. Hover: outline (2px `--sx-tab-line` to ink-subtle) and the title underline as on the old site (origin/main's cover hover underline and mark, restored exactly).
- Lanes: `scroll-snap-type: x mandatory`, each cover `scroll-snap-align: start`, `scroll-padding-inline` equal to the page gutter, and enough inner padding (block and inline) that a hover outline is never clipped.
- Streak tile: rebuilt after the product study's streak element.
- More interactivity: every tile answers hover and press; the board follows home.md for what each tile does.
- Thick tabs per section 2.

## 7. Search and Add (U4)

- Phone and narrow desk (under 640px): search is a 44px icon button in the Top bar. A tap expands it into the full field across the bar (logo and Menu step aside, already done in #117), focuses it, and opens the panel; Cancel collapses it back. The Add page search works the same.
- Add page: 24px between the bar and the "Search courses and tools" field.
- Inputs on phones are at least 16px font (stops iOS zooming in on focus); controls use `touch-action: manipulation`. Pinch zoom stays available (accessibility).
- From a file / From a link open in a Sheet: rises from the bottom, follows the finger, dismissed by a swipe down or a tap outside, with velocity-based snap. Use `vaul` (MIT) unless the product study's reader shows a better-fitting library; match the reader's sheet feel (radius, handle, drag resistance, timing) from the captures.
- Recent: never list the course the person is in. Inside a course, the empty panel first shows that course's lessons (next lesson first), then Recent.

## 8. Small rulings

- Count mark: no pill. A small outline shape in the Thick tab language: 1.5px `--sx-tab-line`, radius 7px, height 20px, padding 0 6px, 12px tabular numbers, ink-muted.
- Turned-off extension: its card goes greyscale and 55% opacity on the icon and text, an "Off" label, the switch off; hover lifts opacity to 80%.
- Code: shared parts live in `src/site/ui/<part>/` with their own CSS, a short README line in `src/site/ui/README.md`, and a part target in `slots/targets.ts` so mods can replace them. No page keeps its own copy of a shared look.
