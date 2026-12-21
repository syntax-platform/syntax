# Community: subjects, the official check, and moving around

Three small designs that Community stands on (N122 to N125). The screens themselves are in `src/site/community/`.

## Who made it, and the official check

A course belongs to the account that published it. What a course's own file says about its maker is a claim, never proof.

- **The server** keeps makers. `makers.official` is a fact about an account. Only an admin changes it (`PUT /api/makers/:userId/official`), admins are the accounts named in `SYNTAX_ADMIN_USER_IDS`, and every change is logged. The answer for a course carries its maker: a public id, a name, and whether it is official. The sign-in id never leaves the server.
- **The app** draws only that. `isOfficial(course)` in `src/site/courses/maker.ts` is the one question every screen asks. It reads `course.maker`, never `course.author`.
- **Syntax's own courses** are built into the app, so they have no row on a server. They carry one fixed maker, `SYNTAX_MAKER`, given by the code that reads those built-in files and by nothing else.
- **The name Syntax is kept back.** The server refuses it to an account that is not official, and a file that claims it is shown with no maker.
- When an account gains or loses the check, courses already in a Library follow at the next sync.

Rejected: comparing the author's name; a list of official course ids in the app (it says which files are ours, not who made them, and cannot cover a second maker); a signature inside the course file (nobody needs to carry proof when the server already knows).

## Subjects

A course document's `subject` is free text, shown as it is written, so no old course is refused. `shelfOf` in `packages/course/src/subjects.ts` says which shelf it stands on: Math, English, Science, Computing, History, Geography, Languages, Arts, Business or Other. "Maths", "Algebra" and "Data" all stand under Math. No subject, or one no shelf knows, stands under Other, last. A shelf with nothing on it is not drawn.

Rejected: a fixed list in the document (it would refuse courses that exist); a shelf for each word anyone types.

## The page

Community has its own tabs, like Profile's (N158): **Discover**, **Courses**, **Bundles** and **Makers** (`CommunityTabs.tsx`). Each is its own address, and so is each subject on Courses (`/courses/<subject>`), each course, bundle and maker.

- **Discover** shows a little of each, each with the way to all of it: Featured (big cards in the course's colour, with the key to add), Subjects (a coloured card each, opening Courses at that subject), New, Bundles and Makers. Discover adapts to what is already in the learner's Library:
  - **Featured** leaves out courses already in the Library; if every featured course is already downloaded, the Featured section is hidden.
  - **New** leaves out courses already in the Library; if every new course is already downloaded, the New section is hidden.
  - **Bundles** leaves out any bundle whose courses are all already in the Library; if every bundle is already completely downloaded, the Bundles section is hidden on Discover (all bundles stay visible on the dedicated Bundles tab).
  - Searching shows what matches, in those kinds.
- **Courses** is every course as rows, subject chips and the order on one line, the makers under them: five, then All N Makers, which opens the Makers tab. Never a dropdown.
- **Bundles** and **Makers** are the full lists.
- **A maker's page** is their profile as a visitor sees it: who they are on the left, held in view on a desk, and what they made on the right, by subject, then their bundles. The top of the left card is the place for their compact header picture (drawn by the page heads, not here); until then it is their colour.

Every card says its state in the same places (learned from osu!'s beatmap cards): **Featured** is a warm star by the name; **Added** greys the card through, picture still, says Added, and waits at the end of every list. On the website the Library cannot be seen, so nothing there is greyed. A name is always a link to that person's profile, underlined under the pointer.

The cards are `CommunityCards.tsx`; a course's own page and a bundle's (`CommunityItems.tsx`, `ItemPage.tsx`) use the same rows.

## Moving around

`CommunityScreens` owns the move between any two screens, on the website and in Settings.

- The old screen fades out where it stands (90 ms), then the new one fades in (240 ms, rising 8 px). Reduced motion keeps the fades and drops the rise.
- **Pressed to**, a screen opens at the top of its own content with the bar still held: the page goes up to the bar's place if it was further down, and stays where it is if it was not. A tab change is the same.
- **Back** opens a screen exactly where it was left, with what was typed and chosen on it. The page is put in place before its first paint.
- **A pressed name** opens that person's profile at once, drawn from what Community already holds. The picture and the name that were pressed move into their places on the profile (`carry.ts`, transform only, measured once at the press and once at the arrival, never while scrolling); the rest of the profile comes up softly around them. Learned from Atsumaru, where a pressed name opens the person's card in place at once and the full profile keeps the list's place for Back.

## Layout and the bars

Inside Syntax, Community's own bar is the only one held at the top while the page scrolls (N158): the site's bar and Settings' head go up with the page. On a desk the whole row is held (search, the tabs, Open Community); on a tablet and a phone only the tabs are, across the width, and search scrolls away under them. The bar never changes height when it is held; a short fade under it appears instead. `scroll-padding-top` keeps a heading jumped to, or a control reached by Tab, clear of it. The bar marks the page with `data-community-bar` while it is shown, and the CSS that lets the other bars go is in `community.css`, so Settings and the frame do not know about Community.

On the website its own bar holds the tabs and stays; Community's row there is only the search, centred under the place's name and its line.

What shows without scrolling: at 1440 by 900, the tabs, search, Featured and Subjects, and the top of New; at 390 by 844, the tabs, search and the first featured course. A maker's profile shows who they are and their first courses at both.

## Not built yet

Community lists Syntax's own courses and the sample bundles. Nothing in the app publishes to the server yet, so courses by other people are not listed. When they are, they arrive with their maker and stand on the same shelves.
