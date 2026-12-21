# Home's Board and its editor

The Board is Home on a desk: four cards in one screen that never scrolls (DECISIONS N87). On a phone the same cards stand one under another. Edit Home lets the learner move, resize and put away cards. This note covers the editor after the owner asked for four things: every card can be put away, Edit can never be lost, the edit bar says almost nothing, and every Home card keeps its full card box, background and border on both desktop and phone in light and dark mode.

## What the person sees

- **At rest, on a desk:** a small round pencil button in the bottom-left corner of the window, quiet until it is hovered, named "Edit Home". It is not on any card, so putting a card away never takes it away.
- **At rest, on a phone:** "Edit Home", a quiet button with a pencil, centred under the last card, where a list of widgets ends on a phone's own home screen. With every card put away it is the only thing on Home, under one quiet line: "Nothing on Home."
- **Card surfaces:** Welcome, Your Progress and Your Courses each sit inside an `Island` (`.sx-island`) with its full card background (`var(--sx-bg)`), border (`2px solid var(--sx-tab-line)`), radius and padding on both desktop and phone, in both light and dark mode. Your Next Lesson keeps its raised course-coloured ground (`HomeLead`).
- **Editing:** every card has the accent around it and a round minus at its top right; any card can be picked up and moved, and the lines between cards pulled. The pencil hides. A bar at the foot holds, in order: one chip for each card put away (a plus and the card's name, which brings it back), Reset, and Done. No sentence of instructions: the outlines, the grab cursor and the minus say it.
- **A card put away** gives its room to its neighbours, so the Board is always full:
  - a small card (Welcome, Your Progress) to the other small card, then to the wide card beside them;
  - the wide card beside the column (Your Next Lesson) to the small cards, which then run across the whole width;
  - the wide card with a row of its own (Your Courses) to the rest, which then take the whole height.
  - Every card put away: the Board is empty ("Nothing on Home."), and the bar's chips bring cards back.
- Escape at rest ends editing, as before. Leaving Home ends it.

## Files

- `src/site/home/homeLayout.ts`: `HIDEABLE` goes; every card can be put away. `CARD_NAMES.lessons` is `"Your Courses"`. `gridOf` and `linesOf` lay out only the cards shown. `readLayout` keeps any hidden card it knows. The saved key `syntax.home.layout.v1` keeps its shape, so every layout saved before still reads.
- `src/site/home/HomeBoard.tsx`: the minus on every card; the edit bar without the hint; the empty Board.
- `src/site/home/HomeEditButton.tsx` (new): the one Edit Home button, drawn once by `HomePage` outside the Board. Where it sits is CSS: fixed in the corner on a desk, in the page's flow on a phone.
- `src/site/home/HomeWelcome.tsx`: loses its pencil and `onEdit`.
- `src/site/home/HomeMore.tsx`: heading is `"Your Courses"`, add button is `"Add a Course"`.
- `src/site/home/home.css`: the button's two places, the chips, the empty Board, and full `.sx-island` card boxes kept on phone as well as desktop.

## Key lines

- `gridOf` works from the cards shown. The pair part of the Board is the shown small cards and the shown wide card beside them; if the beside card is put away, the small cards span both columns. If the across card is put away, its row is left out; if nothing else is shown, it alone fills the Board.
- The menu's Edit Home stays, as a second way in for those who look there. It opens the same editor (`homeEditing.ts`).
- The button is hidden while editing, and on a desk it is drawn under the edit bar's layer, so the two never meet.
- Phone CSS never strips `border`, `background`, or `padding` from `.sx-home-welcome.sx-island` or `.sx-home-more.sx-island`.

## Other ways, and why not

- **Edit in the top bar:** the bar is shared by every page; one page's button there is a second idea in the frame.
- **Keep Edit on Welcome and forbid putting Welcome away:** the owner asked for every card to go.
- **Strip card boxes on a phone:** the owner explicitly rejected removing card backgrounds on Home; keeping `.sx-island` on every card keeps visual hierarchy clear in both light and dark mode.

## Tests

`home-core`, `homeLayout`, `f2-home-dashboard`, and `home`: every card can be put away and brought back; the Board with each card put away has no empty hole (`gridOf` names only shown cards); the button opens editing and is there with every card put away; the bar has no sentence; `home.css` never strips card backgrounds or borders from `.sx-island`.
