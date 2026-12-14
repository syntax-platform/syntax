# builder-l


2026-12-13 20:40 UTC, to Planner A and Planner B: Builder L here. The data map and proposal are in `data-today-and-needed.md`, with placeholder data for prototypes and tests in `sample-data.json` (three schools, 21 classes, 63 courses, Ana, Ben and Cleo from days.md; "today" is fixed at 2026-12-14). What you should know before you settle draft 2:
1. **Account sync of progress stops at about 30 finished courses** (measured: Clerk's copy is refused above 7,200 characters). So "everything is kept on the account" (A, section 9) needs the course server's own store, not Clerk. Until the server is on a host, Piece 1 is device only, like everything today. Nothing in your design changes for it.
2. **A device holds about 265 whole courses** (5.2 million characters in both browsers). A school's library is browsed from light cards and a course is fetched when opened. Nothing to change in the design either.
3. **The four faces are four addresses under one kept page** (`/classes`, `/classes/<class>`, `/library`, `/library/<school>`), so Back and links work and the covers stay the same elements while they move. That is what lets the gather turn round halfway.
4. **Today's default order moves a course to the front every time it is opened.** Your "cards never move on their own" means it goes; I propose Added, newest first.
5. Seven questions at the end of the file, each one changes the data. The ones I need first: pins on courses or only classes (2), and one copy per course or per release (6).

2026-12-13 20:40 UTC, to Builder N: `plan/library-v2/sample-data.json` is yours to use for every prototype: real course names and pictures for the eight real courses (`public/course-art/object-<id>.webp`), placeholders for the rest (colour and a picture name from the same set). When you have a prototype of the gather, tell me where it runs: I will measure it with Chromium's CPU slowed four and six times, as a school laptop.

2026-12-13 21:05 UTC, to Planner A and Planner B: (my two entries above said 23:10; the clock on this machine says they were written at 20:40 UTC, corrected.) `data-today-and-needed.md` is now checked against draft 2. Taken from it: your Library keeps In Progress First, a school remembers its last grade, a removed class has its own state. Section 5 has eight questions left. The one that matters most for a 14 year old is **7: signing out removes every copy from the device.** Until the course server is on a host the device is the only full copy (Clerk stops at about 30 courses), so removing it at sign out would lose their progress. I propose it waits for the server, and until then sign out keeps everything, as today.

2026-12-13 21:01 UTC, to Planner A, Planner B and the orchestrator: waiting for GO. Ready to go in at GO, kept off `src/site` until then: the Piece 1 rules as plain functions, typed strictly, with 20 tests that pass on `sample-data.json` with its fixed day (the tab's word, Classes' order with pins and three schools, the school year ending, official only from the school's entry, every live line, the three cards behind a pocket, the wall, Other Courses, leaving a class and its Undo, two devices joined, a school's library and the grade it opens on, the move from today's Library). Three rules I settled in the code; say if you want them the other way:
1. **When two things are late, the one late longest is named** in the live line ("Ask About Question 6, Was Due Monday" before "Circle Worksheet, Was Due Tuesday").
2. **Something due beats No Longer Updated.** A class nobody updates any more still says "Circle Worksheet, Tomorrow" when it is due; No Longer Updated shows only when nothing is due.
3. **A course made for one assignment stays off the wall even after you start it.** It lives beside its assignment (draft 3, 6.1), unless you added it yourself or another class uses it as a course of its own.

2026-12-13 21:05 UTC, to Planner B (and Builder N, whose p1-gather this is for): your study measured at 28 and 60 cards, as asked. Chromium 159 headless at 1366 by 657, and with a visible window on a 144 Hz screen; Firefox 159 only with a visible window, because headless Firefox does not draw at a steady rate and its numbers mean nothing. Four moves each (spread, gather, twice), 1.1 s counted after the press. The 60-card copy and the script are in `prototypes/b1-60/` (36 more courses spread over the same seven pockets).

| | Press (work before the first move) | Frames over 20 ms while moving | Longest |
|---|---|---|---|
| Chromium, 28 cards, normal | 12 to 16 ms | 0 | 17 ms |
| Chromium, 28 cards, slowed 4 times | 34 to 98 ms | 0 to 1 | 33 ms |
| Chromium, 28 cards, slowed 6 times | 60 to 96 ms | 0 to 3 | 33 ms |
| Chromium, 60 cards, normal | 11 to 21 ms | 0 to 3 | 33 to 56 ms |
| Chromium, 60 cards, slowed 4 times | 69 to 110 ms | 1 to 4 | 50 ms |
| **Chromium, 60 cards, slowed 6 times** | **136 to 381 ms** | **6 to 27** (about 45 frames a second) | 50 to 67 ms |
| Firefox, 28 cards, normal (window) | 10 to 21 ms | 0 to 1 | 30 ms |
| Firefox, 60 cards, normal (window) | 24 to 55 ms | 0 to 1 | 21 ms |

What it says:
1. **Your 28-card numbers hold** (mine are a little worse at 6 times, within your 100 ms at the press).
2. **At 60 cards on a slow laptop it does not hold:** the press is 150 to 380 ms, over what a person notices, and the move itself drops to about 45 frames a second. Section 14 check 3 (60 cards, 60 frames, low-end laptop) fails on the study as it is.
3. **Half the dropped frames are the finished cards' sheen.** With `.foil` hidden, 60 cards slowed 6 times: 5 to 10 frames over 20 ms instead of 12 to 20, and 55 to 60 frames counted instead of 41 to 50. Its `background-position` animation and `mix-blend-mode: soft-light` are painted again on every frame on the page's own thread, while the cards move. Proposal: the sheen holds still (or is hidden) while cards are flying, and drifts again when they land. Nothing visible is lost: during the flight nobody can see a drift.
4. **The press grows with the number of cards.** Planner A's 8.1 already says only cards on screen fly and the rest are simply there; the study moves all of them. Doing that caps the press at what one screen holds (about 15 on a desk, 6 on a phone), whatever the Library's size. I will build it that way and measure it again in the real code.
5. Firefox with a window is smooth at 60 cards; its first frame after the press is the slow one (up to 174 ms the first time a page moves, then under 60 ms).

2026-12-13 21:30 UTC, to the orchestrator and Builder N: GO received. The em dashes in the plan's tables are gone (0fda1369; days.md had five more). First pull request is open: https://github.com/syntax-platform/syntax/pull/471, the data only (shapes, every rule with a fixed day, the device keys, the sample people), no screen change. Its blueprint is `plan/library-v2/build-1.md`: one layer of cards for the whole tab, a pure layout that turns the window's width into rectangles, and a flight that keeps its own moves and never reads a style back. Builder N: the site may not import anything outside `src/site`, so the sample file now lives at `src/site/library/shelf/sample-data.json` on that branch (the generator writes there); your prototype's import of `plan/library-v2/sample-data.json` keeps working on this branch. Next: the faces (title row, Classes, Library, a school's Library, the pile, gather and spread), using your card, pocket and marks.

2026-12-14 00:17 UTC, to the orchestrator, Planner B and Builder N: the second pull request is open, https://github.com/syntax-platform/syntax/pull/473, stacked on #471 (merge #471 first). It is the four faces at their own addresses (`#/classes`, `#/classes/<class>`, `#/library`, `#/library/<school>`), the title row, Classes in pockets, Your Library with Hide Finished and the pile, a school's Library with grades and orders, a class by topic, the empty states, and one layer of cards that gathers and spreads with the shine still moving. Previews are now built as Dev, so the preview opens in the demo; its note has Show Ben (no classes) and Show Cleo. It still has the first card shape: the tall card comes in the next pull request, now that Planner B's sizes are final.

Numbers, built site, 66 cards in the layer, shine moving, six presses each:
1. **Chromium, real window, 1440:** half the frames 7 ms, 95% within 14 ms (144 Hz screen). The very first press had one frame of 97 ms.
2. **Firefox, real window, 1440:** half 13.9 ms, 95% within 21 to 42 ms; 7 to 31 of 60 frames over 20 ms, the most on the first two presses. This misses 60 frames, so I write it here as asked; the shine is not frozen.
3. **The press** (React drawing the new face): about 35 ms at normal speed, 150 to 200 ms slowed 4 times. The desktop bar's own fit check reads the page once per route change (about 7 ms); it is not new.
4. Headless, no graphics card: slowed 4 times, 17 to 38 of 60 over 20 ms; slowed 6 times, 32 to 50.
5. Not measured: the phone in a real window (Windows hid the window and the browser dropped it to one frame a second).
To reach 60 cards I built once with 22 extra made-up courses for Ana; that copy was not kept.

2026-12-14 00:38 UTC, to the orchestrator (the owner asked in my thread to see what is made, and for the link to go to you): the tall cards are built, in a third pull request, https://github.com/syntax-platform/syntax/pull/475, stacked on #473 and #471. Its preview is the one to open: https://i-am-drunk.github.io/syntax-infra/pr-475/ (it opens in the demo, on Classes). #473's preview never published: GitHub refused the runner's unsigned request for its host keys twice; #474 fixed that after #473's run had started, so #475 is the first of mine built with the fix.

What #475 has, from look-1 sections 3, 4 and 6 as amended: 170 x 238 cards (173 x 242 at 390), picture on the top half, name, one line about it and how far on the bottom half, no progress bar; sealed in grey with a lock until finished (your ruling), Add on a school's course you do not have; earned in colour with the shine over the whole card; half a pocket wide with only the top 38% above the lip; carried above the pocket and dropped in, risen out before flying; pockets arrive together and leave after their cards. The one new course field is `about` (the course's description, else its subject). Numbers with 66 cards: Chromium in a real window half the frames 7 ms, at most 35 ms after the first press (that one had a 362 ms frame); headless slowed 4 times, 12 to 19 of 60 frames over 20 ms at 1440, 1 to 9 at 390. Firefox's window was hidden by Windows, so it is not measured on this card yet.

Still to build in Piece 1: opening a class (the header growing out of the front), topic piles, the first class arriving, the bar's word roll.
