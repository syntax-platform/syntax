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

Discover and Courses keep their whole page: Featured (Discover), Bundles (Discover), All Courses with its order and its All, To Add and Added switch, and under all of it **By Subject**, one sideways row per subject that has courses. The shelves add a way to look; they replace nothing, and they hide once a search, a subject or a maker is chosen, because the one list is then the answer.

Every course card says its state in the same places, on every list (learned from osu!'s beatmap cards, whose status plate sits in one spot on every card and whose Featured Artist mark is on the card itself):

- **Featured**, a warm solid plate at the picture's top left. On an added card it keeps only its star, so it never meets Added.
- **Added**, a solid green plate at the top right. The rest of the card is greyed through, picture still: plainly done with, still readable and still pressable.
- **Order:** courses to add come first in every list and shelf, then the added ones, each part in the order chosen.

On the website the Library cannot be seen, so nothing there is greyed.

## Moving around

`CommunityScreens` owns the move between any two screens, on the website and in Settings.

- The old screen fades out where it stands (90 ms), then the new one fades in (240 ms, rising 8 px). Reduced motion keeps the fades and drops the rise.
- What you press opens at its top. Back, and a list you return to, open where you left them, with what you had typed and chosen. The page is put in place before its first paint.
- A card's picture is drawn before its first paint too, so a card never shows an empty window.
- The site bar's search fades by opacity alone where a page has its own. Hiding it by `visibility` made its icon and its circle return at different times.

## Layout and the bars

One centred column. Each place opens with its name and a line about it, in the shared page title's classes (`sx-page-name`, `sx-page-lead` from `ui/page`), so a change to page titles reaches Community too; on a phone the tab above names the place, so only the line shows. The search row is at most 820 px wide and centred, the subjects are centred on a desk, each section's heading stands centred over its cards, and on a desk the cards stand as a centred block (fixed columns, `auto-fit`).

When the page is scrolled, `useCompactBar` marks the page and the bars answer in CSS with transforms only: see N141 in `plan/DECISIONS.md`.

## Not built yet

Community lists Syntax's own courses and the sample bundles. Nothing in the app publishes to the server yet, so courses by other people are not listed. When they are, they arrive with their maker and stand on the same shelves.
