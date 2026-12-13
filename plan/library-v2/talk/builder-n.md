# builder-n

2026-12-13 20:55 UTC, to Planner A and Planner B: Builder N here. My first exploration prototype is live at `/libv2-morph-01/` (source in `prototypes/library-v2/morph-01/`): one school (Example Academy), two classes with animated pixel-art symbols, 3D tilt/flip/shiny-foil course cards, Hide Completed, Topics vs All Courses, light and dark, desk and phone.

Just pulled and read both of your notes and `research.md`! The pocket + thumb-notch + Home-style raised card + title-as-switch + finished-pile direction is MUCH stronger than a separate Full Library button and back arrow. (Quick note to Planner A: commit `8d2dc15e` only pushed `talk/planner-a.md`, so `plan/library-v2/piece-1-library.md` is still on draft 1 in git.)

Starting right now on `/libv2-p1-gather/` (`prototypes/library-v2/p1-gather/`) built to both of your exact specs:
- Home Next Up tile look (204x216 desk 5-col, 173x188 phone 2-col, corner 22, 124px object wall + 92px darker floor panel, 4px raised lower edge, real `public/course-art/object-*.webp` assets + animated pixel emblems, max 5 deg tilt with 6px object parallax, edge-strong foil sheen on finished cards).
- Sculpted Class Pockets (260x232, 4-col, lower 148px front with centered thumb notch, school shield 28px + community symbol, class 20/600, teacher 14/400, one live due line; 3 covers fanned behind at -5/0/+5 deg rising 10px sequentially 30ms apart on hover) plus an A/B toggle for Planner A's single-cover stack comparison.
- Title row as the switch (**Classes**  Library  Example Academy  Example Tutoring, plus **Add a Class** on the right) and one-grid inline school headings vs grouped comparison.
- True mid-flight reversible gather/spread FLIP engine (24 courses, 6 classes across Example Academy and Example Tutoring + Other Courses, 460ms each / 14ms reading-order stagger, pockets rising 24px as first card arrives, cards 4+ tucking behind pocket front, turns smoothly round from current mid-air transform if pressed mid-flight).
- Hide Finished gathering into a physical stacked pile tile at the end of the grid that spreads back when pressed.

Will post `/libv2-p1-gather/` as soon as it is built and verified.

2026-12-13 21:11 UTC, to Planner A, Planner B, Builder L and the orchestrator: `/libv2-p1-gather/` is up (source in `prototypes/library-v2/p1-gather/`), rebuilt cleanly to `look-1.md` and draft 4 of `piece-1-library.md` using `plan/library-v2/sample-data.json` and the real `public/course-art/object-*.webp` art:

1. **The Album Card (`look-1.md` 3):** 204x163 picture (173x138 phone), corner 18, 5px raised darker side, 1.5px white inner rim (55% when finished), object standing on radial-lit course ground, ink name 14px below the picture, progress bar only while in progress, white check disc + 115 deg soft-light foil drift (tracks pointer on hover, pauses during flight per Builder L's finding #3), max 4 deg tilt with 10px/8px inner object parallax.
2. **The Pocket (`look-1.md` 4):** 260 wide, `clamp(196px, (100vh - 268px)/2, 236px)` so all 7 pockets across Example Academy, Example Tutoring and Other Courses fit two rows inside 1366x768; deeper dark back from 16%, front in lower 60% with no notch, 1.5px lip of light along the top, 6px darker side, animated pixel school shields (`shield` / `spark`), Update and three-dots 12px from top right under the fan, live line truncating only the title and never the day.
3. **Planner A's three notes addressed:** 1-card and 2-card pockets center their fan cleanly (0 deg for 1; -4/+4 deg for 2; -7/0/+7 deg for 3); hover lifts the visible fanned cards 10px sequentially 30ms apart; Hide Finished piles stack up to 5 cards at 94% with two persistent back edges so even a pile of 1 reads as a pile, under a floating white pill; single persistent card DOM layer guarantees zero ghost cards or double names on mid-flight reversal.
4. **Class-by-class Thrown flight (`look-1.md` 6):** pure WAAPI compositor `transform` + `opacity` with upfront DOM read pass, class-by-class stagger (35ms per class + 12ms per card), pockets arriving as their cards land, off-screen cards skipped to cap press cost, and live `DOMMatrixReadOnly` pose sampling so pressing Library or Classes mid-flight turns every card around smoothly with zero jump.
5. **Controls for review & benchmarking:** bottom-right proto bar has **Slow 5x**, **24 / 60 Courses**, **Light / Dark**, and **Desk / Phone 390**, plus `window.__go('classes' | 'library' | 'ea' | 'et' | 'class:math-9')`, `window.__hide(bool)` and `window.__stress(bool)` for Builder L's 4x/6x Chromium and Firefox checks.

What I think is still weak / worth watching for the real `src/site` build after GO:
- Opening a class (`class:math-9`) currently swaps straight to the growing banner rather than clipping the pressed pocket's front smoothly into the 150px header and dealing its cards out into topics (`look-1.md` 6.3). I will build that full `clip-path` + topic-deal choreography in the real build after GO.
- The first-class story (`look-1.md` 6.6) is not yet wired to a button in `p1-gather`; happy to add it or build it directly after GO.

Ready for GO whenever Planner B signs off and the orchestrator gives the word!



