# Performance: what was measured, what changed, and why

The owner asked for a site that loads and moves far more smoothly, above all on a phone, with no change to how anything looks (2026-12-19). This blueprint records how it was measured, what the measurements found, what changed, and what was found and left. The decision is N109.

## How it is measured

- A production build with the six sample courses (`VITE_SYNTAX_SAMPLES=1`, removed since, DECISIONS N143), served gzipped by a plain static server, as a real host would. Vite's own preview server does not compress, so it overstates every download.
- Chrome through Playwright at 390x844 (device scale 3, touch), CPU slowed 4x, and a slow mobile network (150 ms round trip, 1.6 Mbit/s down). The address carried `?homePreview=forty-samples` (removed since; a check now saves real courses first, `scripts/fill.mjs`), so the pages were full.
- The Dev feedback tool of the time (Agentation, since removed, DECISIONS N120) was blocked in every run: it was never on the public site. It was blocked through the browser's own request blocking, because Playwright's request routing turns the browser cache off and makes every second visit look cold.
- Per page: first paint, the moment the real page replaces the start-up screen, a second visit with the cache warm, bytes downloaded before the page shows and in the first 15 seconds, long tasks, the time from a tap to the next frame, canvas draws per second while the page sits still, a scroll trace, and screenshots at 1440x900 and 390x844 in light and dark with reduced motion on, compared pixel by pixel.
- The scripts live in the planning folder (`perf-2026-12-19/`), not in the repository.
- Wall-clock times on the shared laptop move with its load: during this work the load average went from about 5 to over 400. Before and after are therefore loaded at the same moment, in pairs, and bytes, draws per second and pixel fingerprints, which do not depend on load, carry the weight.

## What the measurements found

1. **The first screen is mostly bytes.** About 490 KB of compressed JavaScript and 47 KB of CSS before Home shows. The largest parts: Syntax's own eight course files (46 KB), React (60 KB), the validation library (28 KB), the motion engine (38 KB), Sema (26 KB) and Clerk (25 KB).
2. **Every visit downloaded 2.6 MB in its first 15 seconds.** The idle preload fetched Create, whose file holds the maths engine (1.8 MB compressed, 6 MB of code), and School's pages, which are switched off.
3. **A page that only sits there keeps half of a slow phone's main thread busy**, almost all of it drawing canvases: the Sema face in the phone bar every frame, and the pixel pictures taking turns, one per frame. This is the designed motion. The cost of each frame was not: a box in a pixel picture painted every layer of its thickness in full before nearer layers painted over it.
4. **Loading had three visible jumps.** The phone's start-up bar showed the menu's lines where the real bar now has the Settings gear. A visit that started on Profile or Settings showed a second, slightly different outline after the start-up screen, which first vanished for 120 ms. And on Profile and the Library the first content vanished and faded in again 900 ms after it arrived.
5. **Smaller waste.** The Home board used the full motion component, which put the layout animation engine in the first download. A pixel picture alone on screen took a turn every frame, three times the rate of the picture being looked at (six times on a 120 Hz phone). The Profile orbit kept drawing after it was scrolled out of sight, and redrew with a style read while hidden when a lesson opened.
6. **Scrolling itself is already smooth**: 1 to 8 frames missed in about 270 at 4x, Paint 85 to 180 ms over 4.5 s of fast flicks, no long tasks.

## What changed

| Change | Where | Why it is safe |
|---|---|---|
| The calm-moment preload fetches only Profile, the lesson, Settings and Add (and School's pages only while School is on). Create's file starts loading as its pop-up opens. | `SiteApp.tsx` (`pagesToPreload`) | Create still opens; on a slow line its first opening shows its outline a moment longer. Every split page is still listed in `SPLIT_PAGES` for the tests. |
| The Home board's places use `m.div`, the light motion component. | `home/HomeBoard.tsx` | `LazyMotion` already loads the full features (`domMax`) after the first paint, long before anyone arranges the board. |
| A pixel picture takes at most one turn every 50 ms, the rate of the one being looked at, and still at most one a frame overall. | `pixelCards/pixelClock.ts` | On a 60 Hz screen three or more pictures are unchanged (each already had less than one turn in 50 ms); one or two alone now move at 20 frames a second, the rate the clock gives the picture being looked at, instead of 60 or 30. On a 120 Hz screen up to five pictures were faster than that and now move at 20. This is the one change to how fast something moves: it is the clock's own stated rate, and it can be undone alone. |
| The Profile orbit stops when scrolled out of sight, and a hidden Profile does not draw it. | `profile/ProfileOrbit.tsx` | N41: nothing loops off screen. It draws the moment it is seen. |
| A box's thickness is not shaded under its own nearer layers. | `pixelCards/stage.ts` | A pixel the next layer in, or the front face, will cover always ends up that layer's colour, because it is drawn later and nearer. `scenes.pixels.test.ts` holds every scene's fingerprint, taken before the change, in both themes, both shapes, bare and lit, at twelve moments; all fourteen are unchanged. |
| A visit that starts on Profile, Settings or a lesson fetches that page's file at once, beside the site's own. For Profile and Settings the start-up screen waits for it, at most 2.5 s. | `SiteApp.tsx` (`startPageFile`), `main.tsx` | The start-up screen already shows the page's shape, so the page replaces it in one step. The lesson keeps its own wait (`CourseLoading`). |
| The phone's start-up bar draws the Settings gear; a desk's keeps the menu. | `index.html` | Same icon, same place, as the real bar. |
| Profile's first tab and the Library's first covers have no entrance of their own; only a tab switch or a filter change plays one. | `profile/ProfileTabs.tsx`, `library/LibraryPage.tsx` and their CSS | See the trap below. |
| `tsc -b` is incremental, its record in `node_modules/.tmp`. | `tsconfig.json` | The same checks. A fresh checkout, like CI's, checks everything. |

## A trap: an entrance under the arrival plays twice

While the page arrives, `loading.css` gives the page's top-level parts the arrival's rise, which replaces any animation those parts have of their own. When the arrival ends, the browser sees their own animation appear and starts it. If it is an entrance (fade or slide in), the part vanishes and comes in a second time. A top-level part of Home, a page (`.sx-page-main > *`) or Profile must not carry an entrance that runs on its first mount; give it one only when it is replaced (a new tab, a new filter).

## Before and after

Phone, 390x844, 4x CPU, slow mobile network. Bytes and draws do not depend on the laptop's load. The times do, so the old and the new build were loaded at the same moment, in pairs, and both saw the same load (load average 30 to 100; medians of three, five for a lesson). "Shown" is when the real page replaces the start-up screen or the lesson's own wait.

| | Before | After |
|---|---|---|
| JavaScript in the first download, compressed | 508 KB | 491 KB |
| CSS in the first download | 47 KB | 47 KB |
| Downloaded in the first 15 s, Home, Library or Profile | 2600 KB | 801 KB |
| Downloaded in the first 15 s, a lesson or Settings | 2587 KB | 788 KB |
| Home: first paint / shown / shown on a second visit | 0.33 / 4.23 / 0.87 s | 0.35 / 4.18 / 0.78 s |
| Library | 0.25 / 4.01 / 0.69 s | 0.26 / 3.86 / 0.67 s |
| Profile | 0.24 / 4.79 / 0.80 s | 0.24 / 4.60 / 0.73 s |
| A lesson | 0.28 / 5.41 / 0.74 s | 0.27 / 5.33 / 0.78 s |
| Settings | 0.28 / 4.62 / 0.85 s | 0.27 / 4.65 / 0.75 s |
| Outlines seen on a cold visit to Profile or Settings | 2 | 1 |
| Times Profile's first tab and the Library's first covers come in | 2 | 1 |
| Canvas draws a second, Home at rest | 125 | 106 |
| Drawing one boolean circuits, sorting, counting, building blocks or patterns in sound picture | 1 | 30 to 55% less |
| Main thread busy over six fast flicks, Library / Profile | 2.07 to 2.52 / 2.22 to 2.43 s | 2.12 to 2.50 / 2.15 to 2.34 s |
| `tsc -b` with nothing changed | 9.0 s | about 1 s |
| `tsc -b` after editing one page | 9.0 s | about 3 s |
| `vite build` | 19.9 s of CPU | 20.4 s of CPU |

What this says plainly: the time to the first screen moved by 0 to 4%, which is within the noise, and so did scrolling and the answer to a tap. The large gains are the data a visit downloads (3.2 times less), the jumps that are gone, and the type check. The first screen will not be several times faster until less has to arrive before it: see the course files below.

## Found and left

- **Syntax's own course files are 46 KB of the first download**, and each is checked by the course core on start. A build step could ship each course's outline first and its pages with the lesson; it changes how the website reads courses, so it is its own change. Its design is in [data-second-pass.md](data-second-pass.md), "Found and left" (N116).
- **The sheet and notice libraries** (vaul, Radix Dialog, Sonner, about 20 KB) load with the first screen though no pop-up is open. Loading them on first open would touch every pop-up and the swipe-down rule (N93) for 4% of the first download.
- **Clerk** stays loaded up front (N41, item 3).
- **The Sema face in the phone bar** redraws every frame, 60 or 120 times a second. Capping it would change how it moves.
- **Opening a lesson** is one synchronous render of about 250 ms at 4x: the router's address store forces it. Most of it is the lesson itself.
- **Holding the start-up screen for Settings** shows the bar alone a little longer on a slow line (its start-up shape is the bar), and then Settings directly.

## Rejected

- Turning off Vite's compressed-size report: it costs about a third of a second a build.
- Lowering the frame rate of the pixel pictures or of Sema when several are on screen: it changes the motion the owner tuned.
- `content-visibility: auto` on the Library's covers: it needs a guessed height for each cover, and a wrong guess makes the page jump while scrolling.
