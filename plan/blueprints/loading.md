# Loading: how a wait looks

The owner asked for loading that is "massively, truly, hugely" better and "super smooth". This blueprint covers the start-up screen and every wait inside the website. The lesson's own wait (`pages/CourseLoading.tsx`, Sema and Skip Animation) is not changed.

## What a person sees

- **Starting Syntax.** Before any script runs, the bar and the shape of the page that is coming: Home's Board (greeting, Your Progress, the lesson to continue, Your Courses), the Library (title and Browse All, on a phone the row of tools, a row of large lesson buttons, a row of small ones), or Profile (cover, picture, the switch with Edit Profile and Account, the six numbers, two boxes). A newcomer sees the Welcome's shape, any other page the bar alone. Each shape is drawn at the real page's sizes, so the page arrives where its shape was.
- **When the page is ready,** it replaces the shape in one frame. The bar stays exactly where it was (the start-up bar is drawn at the real bar's sizes, with the mark's Dev or Beta word), and the page's parts rise 10px into place one after another, 50ms apart. On a phone the tab bar slides up from below. Nothing snaps.
- **A visit that starts on Profile, Settings or a lesson** fetches that page's file beside the site's own. For Profile and Settings the start-up screen stays until the file is in (at most 2.5 s), so the page replaces it in one step, with no second outline; the lesson keeps its own wait (performance.md).
- **A page that loads its own file** (Profile, Settings, the rest) waits in its shape too: Profile in Profile's, Library in the Library's, any other a title and rows. When it arrives, its parts rise in the same way.
- **A smaller wait** (Home's lead, search results, the AI connections) is one block in the size of what is coming.
- **Every wait** shows nothing for its first 120ms, so a quick one never flickers; then it fades up 6px into place, and one soft light sweeps across it every 1.6 seconds.

## The parts

| Part | Where | Does |
|---|---|---|
| The start-up screen | `index.html` | Its own small stylesheet and markup inside `#root`, chosen by `data-boot-route` from the address before the first paint. Signed out (no kept account, no demo, no sample Home) it is `sign-in`, the sign-in screen's shape (`plan/design/sign-in.md`). It turns on `data-arriving="start"`. It has no tab bar: the real one slides up instead. |
| `arrive()`, `settle()` | `src/site/core/arrival.ts` | `data-arriving` on the page lets the parts drawn now rise in (rules in `loading.css`); 900ms later it is taken off, so nothing drawn later animates. `lazyPage` calls `arrive()` when someone was looking at an outline. |
| `LoadingBlock` | `src/site/ui/loading/` | One block with its own sweep, paused off screen. |
| `PageSkeleton` | `src/site/ui/loading/` | A whole page's shape (`library`, `profile`, `page`), one sweep across all of it. |
| `lazyPage(name, load, wait)` | `src/site/lazyPage.ts` | `wait` is a shape, or for the lesson its own component told whether the page is pending. Default `page`. |

## Rules

- Only `transform` and `opacity` move (N41). The sweep is one layer per shape, not one per block. A block off screen stops.
- Reduced motion: the shape stays, nothing moves, the page appears at once.
- Light and dark from the same tokens as the page (`--sx-tint-1`, the tile lip `--sx-skel-edge`, the sweep `--sx-shine`).
- A top-level part of Home, a page or Profile has no entrance of its own on its first mount: the arrival replaces it, and the browser starts it again when the arrival ends, so the part would come in twice. An entrance plays only when the part is replaced (a new tab, a new filter).
- The start-up screen cannot read the site's stylesheet, so its sizes are written twice: once in `index.html`, once in the pages. When Home, the Library or Profile changes its layout, or the bar changes its buttons, change the shape in `index.html` and in `loading.css` in the same pull request.

## Rejected

- A spinner or a logo: it says "wait" but not what is coming, and the page then jumps.
- The old opacity pulse on every block: every block blinking at once reads as a flicker, and the shapes no longer matched the pages.
- Fading the start-up screen out above the page: for a moment both show, so words are doubled and cards ghost, and the bar changes under the fade. The owner saw it as snapping. Replacing it in one frame with an identical bar, then letting the parts rise, has neither.

## Checked by

`ui-kit.test.tsx` (LoadingBlock roles), `course-loading.test.tsx` (the lesson's own wait), screenshots of each shape beside its page at 1440x900 and 390x844, light and dark, and a timing probe of the hand-off.
