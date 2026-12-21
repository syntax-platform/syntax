# The Library

Written 2026-12-20 (N150) and updated 2026-12-21 for information hierarchy. The owner: "When you hover over a course on Library, there's a weird glitching issue", and later: "if i just made a course with a ai it should be the first thing i see on libary ... its hard to tell what i last played, it shouldnt be at the same level anymore on libary when not a lot of coures i chnage my mind". The Profile and its menu are the standard (`profile-menu.md`); they are not changed.

## What a person sees

- **The title's row.** Library on the left. At its right end, Browse All: flat, on the soft grey plate of the profile menu, a compass and its name (on a phone, the compass and the one word Browse). Before it, once there are tools (more than `FEW_COURSES`, which is 6), one grey plate holding the search (a white field), Filter, Sort and Official Only. Official Only is the check alone, as on every official cover, named under the pointer and read out.
- **Vertical hierarchy at every course count.** Even with 2 to 6 courses, sections always stack vertically on their own panels rather than sharing one flat row. Primary sections (Just Made, Continue) stand clearly above Not Started and Finished with stronger titles and larger covers.
- **Just Made first.** Any unfinished course made with AI that was added within the last 7 days or has not been opened yet sits first at the very top of the Library in a prominent **Just Made** section with large covers and a "Just Made" badge. Courses shown in Just Made are not repeated in Continue or Not Started below.
- **Last Played unmistakable.** Inside **Continue**, the single most recently played course (first in activity order) carries a clear **Last Played** badge and lead visual emphasis: wider on a wide desk (three of six columns, with a wider window so it stays level with neighbouring covers) and a larger title, so the learner can tell at a glance what they last played. Other Continue covers in the first row are large (two columns); more than that join below at the usual size. A phone swipes along one row of large covers with Last Played first.
- **Section names.** Primary sections (Just Made, Continue) use full ink and bold weight; secondary sections (Not Started, Finished) stay quiet in muted ink so the eye lands on what to open next.
- **The tools on a desk rest out of sight**, leaving Browse All to mark the corner. They come in (a fade and an 8 pixel slide) when the pointer reaches the title's row, when the keyboard reaches them, while one of their menus is open, and while a search or a filter is at work. They go 400 ms after the pointer leaves, so passing by does not flicker. A touch screen, or any window under 640 pixels wide, always shows them, on their own line under the title. A screen reader always finds them.
- **A card's menu button** (the three dots) shows on a desk when its card is pointed at or reached with the keyboard; a touch screen always shows it.
- **Changes that reshape the page** (removing a course, Undo) cross-fade from the old page to the new with the browser's view transition, which moves only opacity. Without it, or with reduced motion, the page simply changes.
- The empty state sits right under the page's head, with no empty band (`page-heads.md`).

## Why sections always stack vertically

Putting Continue, Not Started and Finished side by side on one row flattened the hierarchy when a learner had only a few courses: what they were actively doing looked no more important than what they had not started or had already finished. Stacking sections vertically at every count keeps the Library's order of attention consistent from two courses to fifty, while keeping the header tools hidden until there are more than 6 courses so a small Library still feels calm.

## The hover glitch, and its three causes

Filmed at 4x CPU slowdown, sweeping slowly and quickly across neighbouring cards and onto a card's menu button.

1. **The menu button was outside the card's hover.** It is a sibling laid over the card, so moving onto it dropped the whole hover (the picture shrank back, the underline and the Next line went) while the pointer was still on the card. It is now marked `data-press-keep`: `PressFace` keeps the face as it is until the pointer leaves both, and `LessonTile` keeps `data-held` for the CSS.
2. **The picture started over on every hover.** Being looked at was part of the picture's setup, so entering or leaving a card set the picture up again and painted its resting frame for a moment before the moving one. `setLooked` in `pixelClock.ts` now only moves a running picture between full speed and taking turns; it keeps its place in its loop.
3. **The face and the picture changed layers at each end.** They now sit on their own layers from the start (`will-change: transform`), so their words and pixels are not drawn again as a hover starts and settles.

## Not copied

Atsumaru's code is not public; its reader was only looked at running. What was seen: a narrow column of quiet icon buttons in the top right, each named only under the pointer, and the reader's title and chapter panel kept out of sight (opacity 0) until wanted. Nothing of its look, code or words is used.
