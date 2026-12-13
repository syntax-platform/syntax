# Syntax Create once an AI is connected

Owner, 2026-12-13: they loved the trial and made it the design baseline for the site. The trial is the branch `trial/create-space`. It is throwaway code: what is below is kept, and the code is written again against it. Before an AI is connected, Create stays the pop-up that helps a person connect one (`../canvas-sign-in.md`).

## 1. The screens

Create is one layer over the site: a full page on a desk, a tall sheet on a phone that a swipe, the cross or Escape closes. Closing leaves the site as it was.

| Screen | What a person sees |
|---|---|
| Your Courses | their courses as picture cards, each with a line saying who is working on it; **New Course** first |
| A course | its picture, **Open**, **Edit**, who can open it, then its lessons as raised rows; a row opens Edit at that lesson |
| Edit | every page in a list at the left, the chosen page as one sheet. Words are changed in place. On a phone the list comes first and a page opens over it |
| Connected AIs | a row for each AI with **Disconnect**, and **Connect Another** |
| Course Components | the ready-made kinds, each a small drawing, its name and what the learner does |

## 2. The raised material

Everything that is pressed is a key: a face on a darker side. Four sizes, and no file outside `src/site/ui/key/` draws an edge.

| Part | Line | Side | Press |
|---|---|---|---|
| Big button (`Key`) | none, or grey for the quiet one | 4 | goes down 4 |
| Small button (`Key size="small"`, 44 high) | the same | 4 | goes down 4 |
| Card or row of words (to add as `sx-key-card`) | 2px | 5 | closes 3 of it |
| Picture tile (`PressFace`) | none | 6 | [home-fit.md](home-fit.md), section 2 |

The grey line at rest is `--sx-tile-line` (#c3c9d3 light, #434853 dark), and the side is `--sx-tile-side` (#8b92a0, #6d7482). Under the pointer the line turns to `--sx-control-border` (#808794, #737a87). Nothing turns white, glows or rises on hover.

## 3. The Create button

- **At a desk** it is in the top bar, is 84 by 40 and never changes size. It says "Create". Pointed at or reached by keyboard, a rainbow streak crosses it, the letters drop and the three AIs swipe in. Once a visit it does this by itself.
- **Pointed away**, it does not play backwards. A streak comes back from the right, the AIs slip away with it, and "Create" slides in from the right behind it (owner, 2026-12-13). The whole movement is one loop that only ever goes forward (`openLoop.ts`), so it never cuts off, jumps or starts again. A move that has started always finishes, and only then does the pointer get a say: at the end of the way there it stays if the pointer is on and comes back if not; at the end of the way back it rests, and goes again only on a real hover, one that began after it came to rest or has lasted 200ms. On and off quickly, it finishes the one it is doing and queues nothing (owner, 2026-12-13).
- **On a phone** it is not in the top bar. It is the first thing in the menu, the one raised key above the flat rows: "Create" at the left, the three AIs at the right. The first time the menu is opened in a visit, the streak crosses it once. Pressing it closes the menu and opens Create.
- With reduced motion there is no streak: the word and the AIs cross-fade.

## 4. What live changes need

In the trial, "Show a Live Change" is acted. For the real thing, from the course server (`../mcp-data-layer.md`):

1. Edit listens to the course's announcements and puts each change on the page it names, marked with the AI's name for a moment.
2. A change to a page the person is not looking at marks its row in the list. It never moves the person.
3. A change to the words being typed right now waits until the person leaves that box. Then both versions are kept apart: theirs stays and the AI's is offered.
4. Undo on this screen takes back the person's own last change. An AI's work is taken back as one run, with its own button. This needs pull request 4 of that plan.
5. When the connection drops, Edit says "Changes will show when you are back online" and catches up by version, not by replaying.

## 5. Conformance

| # | What a person sees | Check |
|---|---|---|
| 1 | Closing Create returns to the same place in the site, by cross, Escape and swipe | both browsers |
| 2 | Escape while typing leaves the words box, and does not close Create | both browsers |
| 3 | The button keeps its size and place in every state | measure |
| 4 | On a phone Create is first in the menu and nowhere in the bar, at 390 and 320 wide | measure |
| 5 | The whole phone menu fits on a screen 640 high, 16 clear at both sides | measure |
| 6 | Hover greys the line and changes nothing else | pictures, light and dark |

## 6. Pull requests

1. `ui/key`: the quiet, danger and small keys, `sx-key-card`, and the face level as a button and as a link.
2. The Create button at a desk, and Create in the phone's menu. The menu's height limit goes from 440 to 480 and it stays 16 clear of the right edge.
3. Your Courses, A course, Connected AIs and Course Components, on real data.
4. Edit, with its changes saved through the course server.
5. Live changes, after pull request 4 of `../mcp-data-layer.md`.
