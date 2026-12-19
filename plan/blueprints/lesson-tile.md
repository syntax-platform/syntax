# Blueprint: the lesson button, and the Library laid out with it

## Purpose

How a lesson looks wherever a learner picks one: the Library, Community and the arrival screen (DECISIONS N100). It replaces the collector card in those places, which is kept for Accolades only, and the flat cover.

## What the person sees

- **The button.** A raised key in the lesson's own colour, built on Home's Next Up: its pixel picture in a rounded window, then a darker floor with how far along it is (the steps), the name in white, and one quiet line (its subject, or "by" its maker on Community). The whole key is what you press. Nothing inside it is a second button.
- **Under the pointer, or reached with the keyboard.** The key lifts and its name glints (the shared key), the picture comes forward a little and starts to move, and the quiet line rolls up to what comes next, such as "Next: Is One Wire Enough?". Finished lessons have no next line.
- **Marks on the picture.** A tick when it is finished; Added on Community; an extension's badge at the top left.
- **Large.** The lessons you are doing are the same key, two columns wide, with a wider window (16 by 10) and bigger words.
- **The Library.** Looking at everything in the usual order, it stands in sections: Continue (the large keys), Not Started, Finished. Every section sits on the same columns, edge to edge (six on a wide desk, four on a narrow one, two on a phone), so a row lines up with the rows above and below it. On a phone Continue is a row you swipe along, the next lesson peeking in. Searching, filtering or another order shows one flat grid.
- **The Library's bar.** One row: the search, then Filter (Progress, Subject, From, Bundles, whichever there are) and Sort at the right end. The progress row of buttons is gone: the sections already say it.
- **Browse All**, the Library's one key at the top: a compass, its name and an arrow. Under the pointer the compass turns and the arrow steps on. It opens Community in Settings.
- **The picture alone** (`LessonPicture`), for item pages and the arrival screen: the window and its picture with a short side under it.

## Files

| File | Why |
|---|---|
| `src/site/pixelCards/LessonTile.tsx` | `LessonTile` and `LessonPicture`. |
| `src/site/pixelCards/lessonTile.css` | Its colours, shape, sizes and how it answers the pointer. |
| `src/site/pixelCards/pixels.css` | A pixel picture drawn crisp, for every picture. |
| `src/site/home/lessonSteps.css` | The steps, shared with Home's lead. |
| `src/site/library/LibraryItem.tsx` | A Library lesson: the button, its quiet line, its next line, and its menu. |
| `src/site/library/YoursView.tsx`, `yours.ts` | The sections and the one grid; progress as a Filter question. |
| `src/site/library/library.css` | The shared columns and the phone's Continue row. |

## Key lines

- `LessonTile({ lesson, line, next, large, corner, progress, muted, justAdded, href, onClick, testId })`. `next` shows only when the lesson is not muted. `progress` shows the steps.
- `arrangeYours` returns `groups` only when nothing narrows the list and the order is In Progress First.
- `.sx-library-grid` holds `--library-columns`; `.sx-library-continue > *` spans two of them.

## Edge cases

- One lesson in progress on a phone: it is as wide as the screen, not a peeking row.
- A long name takes two lines; the quiet line stays at the bottom so a row lines up.
- Reduced motion: no zoom, no roll, no drop-in; the key still lifts by the shared key's rule.
- A muted lesson (an extension holding it back): grey picture, no next line, no zoom.
- The menu's dots are drawn over the floor's bottom right but are not part of the key: they are their own button, after it in the page's order.

## Tests

`library.test.tsx`: the sections show while looking at everything; Progress in the Filter menu narrows to Finished and the sections give way; Any Progress lets go. `f2-home-dashboard.test.tsx`: a Library lesson takes focus and holds its window. `community-states.test.tsx` and `library.test.tsx` open Community lessons by pressing the button itself.

## Other ways

1. **The collector card in the Library.** The owner: cards are for Accolades.
2. **A Continue pill inside the large keys.** The owner turned it down: the whole key is already what you press.
3. **The object standing on a wall, with no window.** Turned down as worse than the window.
4. **Sizes by auto-fill.** Rows of different sizes did not line up and left a gap at the right; one set of columns does.

## From the product study

Nothing. The grid follows the public Atsumaru browse page only in idea: one even grid, edge to edge.
