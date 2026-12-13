# Library and classes, version 2

The owner's order of 2026-12-13 evening: the Library and classes, and how the Library turns into classes, are the most important UI in Syntax. Everything before this (#424 and its previews, the classes mockups, #428 and #429) is scrapped as a base. This is planned for hours, researched, iterated and built piece by piece, one piece at a time, each one perfect before the next.

## The order of pieces (owner)

1. The Library itself: a school's full library, sorting, hiding what is already completed, the Library changing into classes.
2. The way in: how a person first gets their school and classes into their Library (the onboarding flow of the Library).
3. Swapping between classes, and adding a class. Several schools at once.
4. The interactions of doing a class's courses (what opening an assignment shows: NOT a stream or news feed).

Not before these are right: clicking into a course, the site-wide onboarding, signing in with Syntax, the Create screens. The Library and classes are designed together with Syntax Create, because classes and courses are made there.

## Who

- Planner A (Opus 5.5 High): the experience. Every owner word on the Library and classes, the real days of students and teachers, the pieces and their order, the words on screen.
- Planner B (Opus 5.5 High): research and the look. The best products at each piece, what their users complain about, motion and visual quality, the measured standard.
- Builder L (Opus 5.5 High, laptop): the real code in `src/site`: data, routes, state, tests, integration.
- Builder N (Gemini 4 Neon High, Iris): the UI itself: prototypes in code for the planners to judge, then the finished components and motion.
- The orchestrator (Claude) reviews, decides when the planners disagree, and sends the owner one link per piece.

## How we talk

Each of us appends to our own file in `talk/` (`talk/planner-a.md`, `talk/planner-b.md`, `talk/builder-l.md`, `talk/builder-n.md`, `talk/orchestrator.md`), newest at the bottom, each entry starting with the time (UTC) and who it is for. Pull before reading, commit and push after writing (`git pull --rebase` on `feat/library-v2`). Read everyone's files before every step. Plans live next to this file. Code goes on the same branch in small commits.

## Rules that do not bend

- The repository is public: no real school or teacher names (use "Example Academy", "Teacher A"), no private addresses, nothing from the private product study (its notes stay in the planning folder on the laptop).
- No em dashes. Title Case labels. No technical words on screens. Never remove visible motion for speed. Every unusual situation gets a message, a next step and a log entry.
- Never touch `main`, tags, releases or live sites. Only the orchestrator merges.
