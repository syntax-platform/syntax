# The Library

Written 2026-12-20 (N150). The owner: "When you hover over a course on Library, there's a weird glitching issue", and with only four or five courses, "Continue, Finished and Not Started were on different levels ... we could probably just fit them onto the same level", with no search or filter row while there are so few, and the tools out of sight until wanted, as Atsumaru's reader does. The Profile and its menu are the standard (`profile-menu.md`); they are not changed.

## What a person sees

- **The title's row.** Library on the left. At its right end, Browse All: flat, on the soft grey plate of the profile menu, a compass and its name (on a phone, the compass and the one word Browse). Before it, once there are tools, one grey plate holding the search (a white field), Filter, Sort and Official Only. Official Only is the check alone, as on every official cover, named under the pointer and read out.
- **A few courses (up to 6, `FEW_COURSES` in `yours.ts`).** No tools at all. If the covers fit on one row of the grid at this width (6 on a wide desk, 4 between 640 and 1099 pixels, 2 on a phone), every section (Continue, Not Started, Finished) sits side by side on that one row, each with its quiet name above it, all covers one size, a little more air between sections than between covers. The row is filled edge to edge, but one to three covers are never stretched past a third of a row each.
- **More courses.** Each section has rows of its own, as before. Continue's covers are large for one row (three on a wide desk); more than that join the row below at the usual size. A phone swipes along one row of large ones.
- **Section names** are quiet labels in muted ink, the way the Profile names what it counts: the covers are what you look at.
- **The tools on a desk rest out of sight**, leaving Browse All to mark the corner. They come in (a fade and an 8 pixel slide) when the pointer reaches the title's row, when the keyboard reaches them, while one of their menus is open, and while a search or a filter is at work. They go 400 ms after the pointer leaves, so passing by does not flicker. A touch screen, or any window under 640 pixels wide, always shows them, on their own line under the title. A screen reader always finds them.
- **A card's menu button** (the three dots) shows on a desk when its card is pointed at or reached with the keyboard; a touch screen always shows it.
- **Changes that reshape the page** (removing a course, Undo) cross-fade from the old page to the new with the browser's view transition, which moves only opacity. Without it, or with reduced motion, the page simply changes.
- The empty state sits right under the page's head, with no empty band (`page-heads.md`).

## Why the rule is "fits on one row"

A fixed number would put five courses on one row at 1440 pixels and spill them over two rows at 1024. Fitting the grid's own columns means the shared row is always one clean row of same-size covers, and the switch to sections on their own rows happens exactly when one row would no longer hold them. The tools use a fixed number instead (more than 6), so they do not come and go as a window is resized.

## The hover glitch, and its three causes

Filmed at 4x CPU slowdown, sweeping slowly and quickly across neighbouring cards and onto a card's menu button.

1. **The menu button was outside the card's hover.** It is a sibling laid over the card, so moving onto it dropped the whole hover (the picture shrank back, the underline and the Next line went) while the pointer was still on the card. It is now marked `data-press-keep`: `PressFace` keeps the face as it is until the pointer leaves both, and `LessonTile` keeps `data-held` for the CSS.
2. **The picture started over on every hover.** Being looked at was part of the picture's setup, so entering or leaving a card set the picture up again and painted its resting frame for a moment before the moving one. `setLooked` in `pixelClock.ts` now only moves a running picture between full speed and taking turns; it keeps its place in its loop.
3. **The face and the picture changed layers at each end.** They now sit on their own layers from the start (`will-change: transform`), so their words and pixels are not drawn again as a hover starts and settles.

## Not copied

Atsumaru's code is not public; its reader was only looked at running. What was seen: a narrow column of quiet icon buttons in the top right, each named only under the pointer, and the reader's title and chapter panel kept out of sight (opacity 0) until wanted. Nothing of its look, code or words is used.
