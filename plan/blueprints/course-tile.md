# Blueprint: CourseTile, one course as a raised tile

## Purpose

One course drawn as a raised tile in its own colour: its object on the wall, its name and one quiet line in white on a darker floor. Home's Next Up already draws courses this way. The Library draws them as flat covers with a caption under them, so the same course looks like two different things on two screens. The owner asked on 2026-12-13 for the Library to feel like Home. This part is the one tile both screens use, so a course looks the same wherever it is.

It is not a course card for every place. `CourseCard` (a flat cover with a caption) stays for Profile, Add and the course page, which this change does not touch. It does not size itself: the screen that uses it gives it a width and a height, as `PressFace` asks (`press-face.md`).

## What the person sees

- **A course:** the tile of Home's Next Up, unchanged on Home. Its colour as a wall and a darker floor, its object standing on the floor, its name in up to two lines, one quiet line under it.
- **A course with no object** (every course a person makes): the same wall and floor, with its cover standing on the wall as a small picture. Home used to fill the whole tile with the cover, which put white words on a pale cover in light mode.
- **In progress:** the lesson steps under the line, white on the floor.
- **Finished:** a white tick in the top right corner. Only the Library shows one: Home's rows never hold a finished course.
- **Hover, press, keyboard, touch, reduced motion:** `PressFace` with `feel="ready"`, exactly as on Home today. The name is underlined under the mouse and on keyboard focus.
- **Cannot be opened** (offline, and the course needs a connection): paler, does not press, skipped by Tab, and its line says "Needs a connection".
- **Just added** (the Library after Add): a 2px ring in the page's ink around the tile and its side, shown for 1.6 seconds and then gone. Only its opacity changes, so it stays under reduced motion: it is the one sign that the course arrived, and it does not move.
- **An extension's badge** (`library.card.badge@1`): top left of the tile, where it was on the cover.

**The plus tile** is the quiet tile at the end of a row that is not a course: Home's "Add a Course" and the Library's "Make Your Own Course". Page colours, the page's line as its side and outline, a plus in a small square, a centred name and line. It is Home's Add a Course tile today. On the Library it replaces the dashed outline with a round ink plus, so the two screens end the same way.

## Files

| File | Why |
|---|---|
| `src/site/ui/card/CourseTile.tsx` | `CourseTile`, `PlusTile`, and the three pieces moved from `home/HomeDecor.tsx`: `courseColorVars`, `CourseGround`, `LessonSteps`. |
| `src/site/ui/card/courseTile.css` | The tile, its ground, its words, the steps, the tick, the badge, the just-added ring and the plus tile. Moved from `home.css`, renamed from `sx-home-up*` to `sx-course-tile*`. |
| `src/site/ui/card/index.ts` | Exports the new names. |
| `src/site/home/HomeDecor.tsx` | Deleted: everything in it moves. Home's lead imports `CourseGround`, `LessonSteps` and `courseColorVars` from `ui/card`. |
| `src/site/home/HomePage.tsx` | Next Up and its Add a Course draw `CourseTile` and `PlusTile`. |
| `src/site/home/home.css` | Keeps only what Home decides: the list, the tile's height in `--u`, the phone's sideways list. The lead keeps its own ground colours. |
| `src/site/library/LibraryPage.tsx` | The grid draws `CourseTile` and, at its end, `PlusTile`. |
| `src/site/library/library.css` | The tile's shape in the grid (4 wide to 5 high), row gaps that leave room for the 6px side, loading tiles of the same shape. The caption and dashed make tile rules go. |
| `src/site/library/LibraryStates.tsx` | A loading tile is one block in the tile's shape, with no caption lines under it. |
| `src/site/core/dev/UiKitPage.tsx` | The raised link section shows a `CourseTile` in each state and a `PlusTile`. |
| `src/site/ui/README.md` | The `card/` line names both parts. |
| `src/site/__tests__/course-tile.test.tsx` | The tests below. |

## Exports

- `CourseTile(props: CourseTileProps)`:
  - `course: CourseCoverCourse`: the course. Its own numbers decide the steps and the tick.
  - `href?: string`: where it goes. Left out when it cannot be opened.
  - `onOpen: () => void`: a plain click, Enter or Space. A click with a modifier key is left to the browser.
  - `line: string`: the quiet line. Each screen words it.
  - `ariaLabel: string`, `testId?: string`, `isOffline?: boolean` (mutes the cover of a course with no object that needs a connection), `justAdded?: boolean`, `showBadgeSlot?: boolean`, `ref?: Ref<HTMLAnchorElement>`.
- `PlusTile(props: PlusTileProps)`: `name: string`, `line: string`, `href: string`, `onOpen: () => void`, `testId?: string`.
- `courseColorVars(hue)`, `CourseGround({ courseId })`, `LessonSteps({ total, done, animate? })`: unchanged, moved.

## Order inside `CourseTile.tsx`

1. `courseColorVars`, `CourseGround`, `LessonSteps` (the pieces, as they were in `HomeDecor.tsx`).
2. `openOnPlainClick`, the one click and Space handler both tiles share.
3. `CourseTile`, then `PlusTile`.

## Key lines

- **State from the course.** `finished` is `totalLessons > 0 && completedLessons >= totalLessons`. In progress is not finished and (`completedLessons > 0` or `hasOpenedLesson`), the rule Home and the Library already use. The tile shows steps when in progress and the tick when finished. No prop says either, so a screen cannot show them wrongly.
- **Opening.** `openOnPlainClick(onOpen, canOpen)` returns the click handler: with no `href` it prevents the click; with a modifier key it does nothing, so a new tab still works; otherwise it prevents the browser's jump and calls `onOpen`. Space calls `onOpen` too, because a link answers only Enter. A tile that cannot be opened has `aria-disabled` and `tabIndex={-1}`.
- **The extension hook.** The tile sits inside `Part id="ui.card@1"` with the model `{ courseId, disabled }`, the target the Library's card had, so an extension that restyles or replaces a course card keeps working, now on Home too. The badge slot `library.card.badge@1` is drawn by the tile; the cover of a course with no object is drawn with its own slot off, and its own tick hidden by `courseTile.css`, so neither appears twice.
- **Size and scale.** The tile has no width or height of its own. Its measures inside (the words' inset, gaps, the steps) are `calc(var(--u, 1px) * n)`: Home's Board shrinks them with the window, everywhere else `--u` is unset and they are pixels. The floor is `max(49%, 5.1rem, calc(var(--u, 1px) * 100))`. On Home the first two terms give what Home had before, and the last never wins (a Home tile is 208 `--u` high, so 49% is always more than 100 `--u`). On the Library's narrowest tile it keeps 100px, the room for a name of two lines, its line and its steps.
- **The ring.** `.sx-course-tile.is-just-added::after`, an outline 4px outside the face and the side, animated by opacity only (N41). `::before` is the side, which `PressFace` owns.
- **One name for one thing.** The classes are `sx-course-tile`, `-art`, `-object`, `-words`, `-name`, `-line`, `-done`, `-badge`; `sx-plus-tile` and `-mark` for the plus tile. `sx-course-ground` and `sx-lesson-steps` keep their names, because Home's lead uses them too.

## Edge cases

| Case | What happens |
|---|---|
| A course with no object | Its cover stands on the wall, above the floor; the words stay on the floor. |
| A name of three or more lines | Cut after two, with the glinting copy cut the same (`press-face.md`). |
| A course of more than 14 lessons | One continuous bar instead of steps (`LessonSteps`, unchanged). |
| Turned off, or did not load | Opens as before; its line says "Turned off" or "Didn't load". |
| 0 lessons | No steps, no tick; the line is the screen's. |
| 400 courses | Every tile the same size; each is a link with one image, nothing loops (N41). |
| An extension hides `ui.card@1` | The tile is not drawn; its grid cell stays, as for the card. |

## Depends on, and what may depend on it

It depends on `PressFace` and `PressName` (`ui/key`), `CourseCover`, `CourseObject` and `hasCourseObject`, `coursePatternUrl`, `COURSE_HUE_LINE_COLORS`, and `Part` and `Slot`. Home and the Library use it. Home's lead uses its three pieces.

## Tests

1. A course in progress shows its steps and no tick; a finished course shows the tick and no steps; one not started shows neither.
2. A click calls `onOpen` once and prevents the browser's jump; a click with Ctrl does not call it; Space calls it.
3. With no `href`: `aria-disabled`, out of the Tab order, and a click calls nothing.
4. `justAdded` adds the ring class; `showBadgeSlot` draws the `library.card.badge@1` slot.
5. The Library draws one `CourseTile` per course and a `PlusTile` at the end, and none during a search.
6. Home's tests on Next Up (names, order, Add a Course last) pass unchanged.

Measured by scripts in the planning folder and recorded in the pull request, because a test runner cannot see: every Library tile the same size at 1440, 390 and 320; every name whole or cut after two lines, and no word below its floor; no sideways scroll from 320 up; Home's fit (`home-fit.md`) unchanged at its ten sizes; both browsers, light and dark.

## Other ways

1. **A second copy of Home's tile for the Library** (the trial did this). Two copies of 170 lines drift the first time one is tuned.
2. **Teach `CourseCard` a tile look** (`look="tile"`). One component with two looks that share almost nothing is two components behind one name, and every prop would apply to one look only.
3. **Props for the steps and the tick.** The course already says whether it is in progress or finished; a prop would let a screen say otherwise.
4. **Leave the Library's make tile as it is.** Then Home and the Library end their rows two different ways.

## Against the original

The original's Library shows flat covers with captions, as `next` does today. This replaces that look by the owner's ruling of 2026-12-13, so there is no side by side to keep. What must not get worse: one press opens the course, a modifier click opens a new tab, the keyboard reaches every tile in order, a course just added is easy to find, and an extension's badge still shows.

Not done: the competing attempt PROCESS.md section 6 asks of a part others build on. The tile is Home's, already tuned with the owner, moved and not rewritten.

## From the product study

Nothing.
