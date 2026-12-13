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


