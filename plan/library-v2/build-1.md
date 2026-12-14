# Piece 1: How the Code Is Built

Builder L, 2026-12-13. The blueprint for the code of Piece 1. What is on screen is [piece-1-library.md](piece-1-library.md), every size and timing is [look-1.md](look-1.md), and the data is [data-today-and-needed.md](data-today-and-needed.md). This file says only how the code is organised, so each pull request can be read against it.

## 1. Four parts, each doing one thing

| Part | Where | What it does | What it never does |
|---|---|---|---|
| **The shelf** | `src/site/library/shelf/` | The shapes (`model.ts`), every rule as a plain function of the data and a fixed day (`rules.ts`), the three device keys (`store.ts`), the made-up people for the demo (`sample.ts`) | Draw anything, read the clock, read the screen |
| **The place** | `src/site/library/place.ts` | Turns an address into a face (Classes, Library, a school, a class) and back | Hold state of its own |
| **The layout** | `src/site/library/layout.ts` | Turns the window's width and the lists from the rules into rectangles: every card, pocket, heading and pile, and the page's height | Read the page. It is arithmetic, tested without a browser |
| **The flight** | `src/site/library/flight.ts` | Moves elements from where they are to the rectangles the layout gave, with the timings of look-1.md 6 | Decide where anything goes |

The screen (`LibraryPlace.tsx` and its parts) joins them: it asks the rules what is on the face, the layout where each thing stands, and the flight to move them there.

## 2. One layer of cards

Every card is one element for the whole life of the tab, in one layer over the page, placed by `transform` alone. The pockets, headings and pile are their own elements under and over it. Changing face never mounts or unmounts a card: it only gives it a new rectangle. This is what lets a card fly from the wall into a pocket, lets a press turn a move round halfway, and leaves no ghost card behind (look-1.md 9, item 7).

Cards that are on no face (a course of a past class you never opened, say) are not in the layer at all.

## 3. The flight keeps its own moves

The flight keeps, for each element, the move it started: from, to, start time, delay, length and curve. Where an element is at any moment is worked out from that move, never read back from the page (look-1.md 8: reading styles between writes was most of the cost). A press therefore reads the page once (the window's size and scroll), works out every target, then starts every animation.

- Only elements that are on screen at the start or the end of their move fly. The rest are placed at once (draft 4, 8).
- An animation is the Web Animations API on `transform` and `opacity` only. When it ends, its end is written to the element's style and the animation is dropped.
- With reduced motion every change is a 160 ms fade (look-1.md 6.7).
- The finished cards' foil drifts by `transform` on its own layer, always, flying or not (look-1.md 8).

## 4. Where the data comes from

`useLibraryData()` gives the screen one object: the shelf, the class and school copies, today's day, and every course the person has as a card (name, colour, picture, lessons, progress, when added). On a real device the courses are today's course list and the shelf is the device's. In the Dev demo they are a made-up person from `sample.ts`, kept in memory, so nothing the demo does is saved.

Previews are built as the Dev channel, so a preview opens in the demo and shows classes before Piece 2 lets anyone add one.

## 5. The pull requests

1. **The data:** the shelf part, with a test for each rule. No screen changes.
2. **The faces:** the place, the layout, the flight and the screen: the title row, Classes, your Library, a school's Library, the pile, gather and spread. Replaces today's Library page; keeps its search, its extension slots and its "just added" reveal.
3. **A class opened, and the first class:** look-1.md 6.3 and 6.6.

## 6. Not here

Adding a class or a school (Piece 2), Class Settings (Piece 3), what an assignment opens (Piece 4), and the server routes of data-today-and-needed.md 3.7, which wait for the server to be on a host.
