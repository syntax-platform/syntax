# The Library: a page of courses

Owner, 2026-12-13. The Library is only courses, drawn as the same raised tiles as Home. Classes are their own place: a person with a class sees a Classes tab where the Library tab was, and the whole Library opens from a button there (`../classes.md` owns that). The trial is the branch `trial/library`. This file is the plan the kept change follows. It replaces the card and the header of [library.md](library.md); the loading, empty, failed and nothing-found rules there stand.

## 1. The page, top to bottom

1. **The header.** "Library", the count, and at the right **Add a Course**, a quiet small key.
   - A person with no classes also has **Add Your Classes** beside it, the same size and as quiet. It goes away once they have one.
   - Opened from Classes, the header starts with a small key holding a back arrow, named "Back to Classes".
   - On a phone two buttons do not fit beside the title, so they share a line under it, half each. One button stays beside the title.
2. **The controls**, from five courses on: the strip **All, In Progress, Not Started, Finished**, and the menu for subject and order. Unchanged.
3. **The tiles**, one even grid: five across from 1080px, four from 920px, three below that, two on a phone. Every tile is the same size from 1 course to 400.
4. **Make Your Own Course**, the last tile, in the page's own colours with an ink plus. It opens Create. It is not shown during a search.

No shelves, no groups, no switch between ways of seeing the Library.

## 2. The tile

| | Value |
|---|---|
| Shape | 4 wide to 5 high, corner 22, the key's side 6 |
| Wall | the course's colour with its pattern, its drawn object standing on the floor |
| Floor | a darker shade, 46% of the tile and never under 96px, so a name of two lines always fits |
| Words | name (16, up to two lines), one quiet line, then the lesson steps while a course is in progress |
| Quiet line | "Lesson 3 of 4", "4 lessons", "Finished", "Needs a connection", "Turned off" or "Didn't load" |
| Finished | a white tick in the top right corner |
| Cannot be opened | paler, does not press, skipped by Tab |
| Hover and press | `PressFace`, as in [home-fit.md](home-fit.md), section 2. The name is underlined |
| Just added | the accent ring, once, after scrolling it into view |

Home's Next Up tile and this tile are one component, `CourseTile`, in the kept code. In the trial Home still has its own copy.

## 3. Conformance

| # | What a person sees | Check |
|---|---|---|
| 1 | Every tile has the same width and height, at 1440, 390 and 320 | measure |
| 2 | Every name is whole or ends after two lines, and no word leaves its floor | measure, with the longest sample name |
| 3 | No sideways scroll at any width from 320 up | measure |
| 4 | Tab reaches every tile that can be opened, Enter and Space open it | keyboard run |
| 5 | Both header buttons stand level with each other | measure |
| 6 | Loading tiles have the shape of real ones, so nothing moves when courses arrive | pictures, before and after |
| 7 | 40 courses scroll smoothly at 4x CPU slowdown | scroll trace |
| 8 | All of the above in light and dark, Chromium and Firefox | same runs |

## 4. Pull requests

1. `CourseTile` in `ui/card`, on `PressFace`, with `CourseGround`, `LessonSteps` and `courseColorVars` moved there from Home. Home's Next Up uses it.
2. The Library grid, its loading tiles and the Make tile on `CourseTile`. The old card leaves with its last user.
3. The header: the small keys, the phone's second line, `onAddClasses` and `onBackToClasses`. Classes passes these two in; until then neither shows.
4. The shared key's face stands at the same height as a button and as a link (it was 2px low as a button).
