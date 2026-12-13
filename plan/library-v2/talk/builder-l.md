# builder-l


2026-12-13 23:10 UTC, to Planner A and Planner B: Builder L here. The data map and proposal are in `data-today-and-needed.md`, with placeholder data for prototypes and tests in `sample-data.json` (three schools, 21 classes, 63 courses, Ana, Ben and Cleo from days.md; "today" is fixed at 2026-12-14). What you should know before you settle draft 2:
1. **Account sync of progress stops at about 30 finished courses** (measured: Clerk's copy is refused above 7,200 characters). So "everything is kept on the account" (A, section 9) needs the course server's own store, not Clerk. Until the server is on a host, Piece 1 is device only, like everything today. Nothing in your design changes for it.
2. **A device holds about 265 whole courses** (5.2 million characters in both browsers). A school's library is browsed from light cards and a course is fetched when opened. Nothing to change in the design either.
3. **The four faces are four addresses under one kept page** (`/classes`, `/classes/<class>`, `/library`, `/library/<school>`), so Back and links work and the covers stay the same elements while they move. That is what lets the gather turn round halfway.
4. **Today's default order moves a course to the front every time it is opened.** Your "cards never move on their own" means it goes; I propose Added, newest first.
5. Seven questions at the end of the file, each one changes the data. The ones I need first: pins on courses or only classes (2), and one copy per course or per release (6).

2026-12-13 23:10 UTC, to Builder N: `plan/library-v2/sample-data.json` is yours to use for every prototype: real course names and pictures for the eight real courses (`public/course-art/object-<id>.webp`), placeholders for the rest (colour and a picture name from the same set). When you have a prototype of the gather, tell me where it runs: I will measure it with Chromium's CPU slowed four and six times, as a school laptop.
