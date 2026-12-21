# The Library

Written 2026-12-20 (N150). The owner: "When you hover over a course on Library, there's a weird glitching issue", and with only four or five courses, "Continue, Finished and Not Started were on different levels ... we could probably just fit them onto the same level", with no search or filter row while there are so few, and the tools out of sight until wanted, as Atsumaru's reader does. The Profile and its menu are the standard (`profile-menu.md`); they are not changed.

## What a person sees

- **The title's row.** Library on the left. At its right end, Browse All: flat, on the soft grey plate of the profile menu, a compass and its name (on a phone, the compass and the one word Browse). Before it, once there are tools, one grey plate holding the search (a white field), Filter, Sort and Official Only. Official Only is the check alone, as on every official cover, named under the pointer and read out.
- **A few courses (up to 6, `FEW_COURSES` in `yours.ts`).** No tools at all, so the head stays clean. Sections still stack vertically on their own panels rather than sharing one flat row, so primary sections (`Just Made`, `Continue`) always read clearly above `Not Started` and `Finished`.
- **Information hierarchy.** Sections always stack top to bottom in clear priority order:
  1. **Just Made** (first, drawn large): courses made with an AI that are unstarted or created within the last 7 days (and not finished), newest first, without duplicating them in lower sections.
  2. **Continue** (drawn large): in-progress courses sorted by most recently opened, with a crisp **Last Played** pill on the single most recently played course so you can tell at a glance what you last played.
  3. **Not Started** and **Finished** (standard cover size) below.
- **More courses.** From 7 courses onward, the search, Filter, Sort and Official Only tools appear on the head. Continue and Just Made covers are large for one row (three on a wide desk); more than that join the row below at the usual size. A phone swipes along one row of large ones.
- **Section names** are quiet labels in muted ink, the way the Profile names what it counts: the covers are what you look at.
- **The tools on a desk rest out of sight**, leaving Browse All to mark the corner. They come in (a fade and an 8 pixel slide) when the pointer reaches the title's row, when the keyboard reaches them, while one of their menus is open, and while a search or a filter is at work. They go 400 ms after the pointer leaves, so passing by does not flicker. A touch screen, or any window under 640 pixels wide, always shows them, on their own line under the title. A screen reader always finds them.
- **A card's menu button** (the three dots) shows on a desk when its card is pointed at or reached with the keyboard; a touch screen always shows it.
- **Changes that reshape the page** (removing a course, Undo) cross-fade from the old page to the new with the browser's view transition, which moves only opacity. Without it, or with reduced motion, the page simply changes.
- The empty state sits right under the page's head, with no empty band (`page-heads.md`).

## Why sections always stack vertically

Putting Continue, Not Started and Finished on one shared row hid the hierarchy between active work and waiting courses when a learner had only a few courses. Stacking sections vertically keeps Just Made and Continue unmistakable at every library size, while `FEW_COURSES` (more than 6) still governs when the search and filter tools appear so they do not flicker on resize.

## The hover glitch, and its three causes

Filmed at 4x CPU slowdown, sweeping slowly and quickly across neighbouring cards and onto a card's menu button.

1. **The menu button was outside the card's hover.** It is a sibling laid over the card, so moving onto it dropped the whole hover (the picture shrank back, the underline and the Next line went) while the pointer was still on the card. It is now marked `data-press-keep`: `PressFace` keeps the face as it is until the pointer leaves both, and `LessonTile` keeps `data-held` for the CSS.
2. **The picture started over on every hover.** Being looked at was part of the picture's setup, so entering or leaving a card set the picture up again and painted its resting frame for a moment before the moving one. `setLooked` in `pixelClock.ts` now only moves a running picture between full speed and taking turns; it keeps its place in its loop.
3. **The face and the picture changed layers at each end.** They now sit on their own layers from the start (`will-change: transform`), so their words and pixels are not drawn again as a hover starts and settles.

## Not copied

Atsumaru's code is not public; its reader was only looked at running. What was seen: a narrow column of quiet icon buttons in the top right, each named only under the pointer, and the reader's title and chapter panel kept out of sight (opacity 0) until wanted. Nothing of its look, code or words is used.
