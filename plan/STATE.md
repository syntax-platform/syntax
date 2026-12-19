# State

Last updated 2026-12-19. This file says where things stand now. The history is in `git log -p plan/STATE.md`, the reasons in `DECISIONS.md`, the milestones and their checks in `ROADMAP.md`, and everything left to do, in order, in [ALL-WORK.md](ALL-WORK.md).

## Alongside (2026-12-19): the website, the docs and one address setting (N115)

On its own branch for the orchestrator. A landing page and changelog (`website/`, Astro) and docs (`docs/`, blume), both on T3 Code's MIT website code, in Syntax's look. `address.ts` decides every address: today the website is `/syntax/`, the docs `/syntax/docs/` and the app `/syntax/app/`; with a domain the app goes to `app.<domain>`. One `npm run build` makes all three in `dist/`, and `npm run preview` serves it. Old links with `#/` reach the app. How progress is carried to a domain is in `docs/running/addresses.md`, not built yet. Not deployed; the Pages settings, `release.yml` and `main` are untouched.

## Alongside (2026-12-19): one data layer, ready for the MCP (N101)

On `arch/data-layer`, for the orchestrator to merge. Every key saved in the browser is named once (`src/site/core/storage/saved.ts`); the course server's actions are written once (`packages/course/src/actions.ts`) and run through one door (`server/src/door.ts`) with a code on every refusal; the website has one client for the server (`src/site/core/server.ts`); the starter course is a course file. The board is [arch/BOARD.md](arch/BOARD.md), the hosting advice [arch/HOSTING.md](arch/HOSTING.md) (Railway and Neon; the owner ruled out Fly.io). Next: an independent council once Gemini Neon has quota, then hosting, then progress on the server.

## Alongside (2026-12-19): loading and smoothness (N109)

Merged into `feat/core-app`. A visit downloads 0.8 MB in its first 15 seconds instead of 2.6 MB, pages arrive once and in one step, and an unchanged type check takes about a second. The time to the first screen is about the same as before; the next step for it is shipping course outlines first ([blueprints/performance.md](blueprints/performance.md), "Found and left").

## Now (2026-12-19): the core app, with School put away (N87)

The owner put School and classes away and asked for the core app to be refined until it is excellent: Home, the Library, Community, Profile, Settings, the Create pop-up, sign-in and onboarding. The work is on `feat/core-app` (made from `feat/v3-layout`), served on the owner's home network on port 5192 as the real build, which opens about six times faster there than the development server did (0.6 s against 3.6 s, N109). It does not update itself: build and swap it in after each change. The development server is on 5193.

- **School is off by one switch.** `src/site/core/schoolSwitch.ts`; start the dev server or build with `VITE_SYNTAX_SCHOOL=1` to bring it back. The code is in `src/site/deprecated/school/` and `src/site/student/`, its tests turn the switch on for themselves (`src/site/__tests__/schoolOn.ts`), and saved schools and classes are never rewritten.
- **Onboarding** is three screens: welcome, a few lessons, the end.
- **Home is the Board again** (N88), fitted to the window, and can be arranged: drag a card to move it, pull the line between two cards to resize them, put a small one away (N95). `scripts/check-home-fits.mjs` proves it never scrolls, leaves no blank space and cuts no words, in 1176 views.
- **Community is a website of its own** (N99), `community.html`, built beside Syntax, with Discover, Lessons, Bundles and Makers and a page for each item. Its Add to Syntax opens Syntax's arrival screen (`#/get/lesson/<id>`), where the lesson drops into the Library. Inside Syntax it is the Community tab of Settings, adding straight to the Library. The `syntax-community` repository publishes the website only once the public Syntax has the arrival screen. Lessons are added only through Community; Add keeps tools and files (N92).
- **Lessons are raised buttons with pixel pictures** (N100) in the Library and on Community; collector cards are for Accolades only. The Library stands in sections (Continue, Not Started, Finished) on one set of columns, and its bar is one row.
- **Tabs are one library** (N98); the lesson's tab leaves by itself.
- **Profile** has a banner with the orbit, badges, six figures and Edit Profile (N96). Its tabs and Settings' are centred. **Settings** says its name at the top, and General stands in two columns on a wide desk.
- **The menu, What's New, the Library's filters and Create's first page** were redone at the owner's word (N97).
- **What's New** (N90) opens once on Home after an update, and from the menu.
- **Phones:** every pop-up is the shared sheet and closes with a swipe down, menus and confirm boxes too (N93, kept by `popups-swipe.test.ts`). Tap targets are 44px, nothing runs off the side at 360 wide, and the dev feedback button sits beside the phone bar instead of over it. The Home no-scroll script now checks 360x740 too. A page never shows its name twice: a sheet drops a group label that repeats its title, and the course page's bar shows the course name only after the panel's own name scrolls under it.
- **Onboarding and sign-in** show a wall of Syntax's own lessons beside their words (chosen from three mockups; the reason is in the planning folder, `rebuild-2026-12-18/mockup-choices.md`).
- **The code base** (N91): `v3/` is `student/`, `settings/v3/` is `settings/tabs/`, and code nothing used is gone.
- **Next:** the owner's look at the core app on port 5192.

## Now (2026-12-13, late evening): the owner's new order

The owner answered the site link. Their ratings: the lesson player and Profile are right; Home is almost right (the signed-out welcome's spacing, and Sema should be larger, higher in the order and welcome you with motion); the Library with classes, Syntax Create and onboarding are unfinished; the course journey is poor; the landing and the MCP come last.

The classes design (draft #424) is turned down ("everything I asked for and nothing I wanted"): it did not turn the Library into classes, add a class, hold several schools, hide finished work, or show a school's whole library with sorting, and an opened assignment looked like a news feed. Every earlier classes preview is dropped. The new order, one piece at a time, each with one link:

| Order | Work | Who | Where it stands |
|---|---|---|---|
| 1 | The Library, turning into classes | Two Opus High planners who talk to each other, one Opus High builder, one Gemini Neon High builder on the review machine | Planning on `feat/library-v2`, in `plan/library-v2/` (the talk files are there). The orchestrator says go on each piece after checking it against the owner's list |
| 2 | Getting your school and classes in | Same team, after piece 1 | Waiting |
| 3 | Swapping and adding classes | Same team | Waiting |
| 4 | Doing a class's courses | Same team | Waiting |
| Alongside | Onboarding from zero: full screen, no app behind it, a welcome animation, sign up first, no questions a person may not know, with the sign-in window and the signed-out Profile reworked as one | One Opus High helper | Started on `feat/onboarding-v2`. Sign up first replaces step 4.4's "a lesson without an account"; the decision is recorded in its pull request |
| Alongside | Sema in 3D: a movement library, a real shadow, light from one side, and a big burst when a course is finished | One Opus High helper | Started on `feat/sema-3d`. The product study may be read for how its motion is made; none of its code, files, art or names enter this repository |
| Done | The Create button starts on "Create" and turns into the larger AI icons; it rests sharp, with a shimmer on the streak | Helper, reviewed here | Merged (#468); the wrong first try (#465) was reverted (#467) |
| Done | Pull request previews on the Infra site, kept after merge | Orchestrator | Merged (#466) |

After these: the course journey, then the landing and the MCP.

## The finish plan, checked against `next` (2026-12-13 evening)

Read from the code on `next` at 1ffdbc92, step by step of the private finish plan of 2026-12-12.

| Step | Where it stands | Evidence |
|---|---|---|
| 1.1 One course shape | Done | The Library's courses come from `realCourses()` through `siteCourseFromDoc` (`src/site/courses/samples.ts`); picture, colour and three facts are fields of each course file |
| 1.2 Progress by lesson and page id | Done | `src/site/courses/progress.ts` keeps progress by course and lesson id, and page answers by page id |
| 1.3 Made courses on one host | Waits on the owner | `server/` is complete and tested (54 tests), but putting it on a host is an outside step the owner decides. Second device proven 2026-12-13 with the server run on this machine: a course made by paste and added to the Library in Chromium was saved to the server (version 1), then appeared in Firefox's Library, signed in as the same throwaway Clerk test user, and opened with its lesson; 0 page errors. The test user was deleted afterwards |
| 1.4 Exact undo, problems by id | Done | Exact undo for every op, undo kept with its maker (#436), every problem has a code and a fix (#437) |
| 1.5 Publish on the edit queue | Done | `publishCourse` runs on the same per-course queue as edits (#441) |
| 2.1 An interactive kind an AI can write | Done | `packages/course/src/kinds/plot.ts`; 32 plot pages across five courses |
| 2.2 Paste message from the kinds, with a repair loop | Done | `kindGuide` builds from `kindReference` (`src/site/create/message/guide.ts`); `askAgain` writes the follow-up (`read.ts`) |
| 3 Eight real courses | Done | Eight `.syntax` files in `courses/`, each with 4 lessons (33 to 36 pages) |
| 4.1, 4.2 Lesson loop, Create by paste | Done | Milestone A |
| 4.3 Library | Redone by the owner's order | The owner turned down draft #424 on 2026-12-13; the Library and classes are rebuilt piece by piece (see above) |
| 4.4 Signed out | Done, now being replaced by sign up first | Checked 2026-12-13 on `next`, signed out, in Firefox and Chromium, desk 1440 and phone 390: Profile's Sign In button opens the real Clerk sign-in (in the profile menu by the owner's ruling of #202, not the top bar), and "Add and Start" plays Circuits lesson 1 with no account; 0 page errors |
| 4.5 Landing | Waits on the owner | The landing (#336) is the owner's to merge |
| 4.6 Style clean-up | Done but the file moves | One palette (#462, N85: the lesson parts read the site's colours), one green for right on every lesson page kind (#459) and one layer scale for every overlay (#460), each checked in Firefox and Chromium, desk and phone, light and dark. Left: the file moves, which the finish plan runs "only when nothing else is open"; #429 (Library and Home tiles) is open and held for the owner and would collide with them |
| 5 Proof | Partly waits on the owner | Every screen in both browsers done 2026-12-13 on `next`: 8 screens in Firefox and Chromium, desk 1440 and phone 390, light and dark (64 views), 0 page errors, 0 side scroll, looked at by eye. Paste in Firefox with the real Windows clipboard done 2026-12-13: a ChatGPT-style reply (chat around it, curly quotes, trailing commas) put on the system clipboard, then Ctrl V on the waiting screen, and also the Paste button, which falls back to the paste box when Firefox will not hand the clipboard over; both read "Follow a River" (3 pages) with 0 page errors. A ChatGPT round trip needs a real account, which no agent may use |
| 6 The link to the owner | Sent | 2026-12-13: the site preview of `next` (the address is in the planning folder's LINKS.md), with five things to try: a lesson with no account, Sign In on Profile, Create by paste, one green for right, and the Library's eight courses. The classes preview (#424) and its one question stay open. The MCP waits for the owner's word that the site is right |

## Now (2026-12-13, morning, N84)

The owner is asleep and asked for the work to go on end to end. Merged overnight, each built, checked in both browsers where a screen changed, and green:

| Pull request | What it does |
|---|---|
| #425 | Create sits in the phone menu, and the menu scrolls to its last row on a short phone |
| #426 | The wordmark: the tabs and the right side compact first, then "Syntax" goes and only the rainbow word stays, then that word goes too |
| #430 | A friendly page for an address that does not exist |
| #431 | Create step 1: only the person can publish, never an AI or the command line |
| #432 | Create step 2: one `page.move`, and a test that op names are unique |
| #433 | A course title on a 320 wide phone breaks between words |
| #434 | With reduced motion, a finger presses a raised tile in level |
| #435 | On a phone, Continue stays joined to the bottom, above the tabs, at every scroll position |
| #436 | Create step 8: runs across courses, undo stays with its maker, a whole AI job can be taken back, and a course it made goes to Removed for 30 days |
| #437 | Create step 4: every problem has a code and a fix |
| #438 | Create step 3: `course.set` for colour, picture, subject, author and level size, with exact undo |

Waiting for the owner, not to merge without them:

| Work | Where |
|---|---|
| Classes and the Library as one page of shelves (N84) | Draft #424, with the text first design and a clickable mockup |
| The course page, One at a Time | Draft #419 |
| The Library's course tiles on Home's raised tiles | #428 and #429, held: the owner asked for a calm Library with pixel art |
| The Create button trial | Never to merge |
| #336, #255 and #400 | Only with the owner |

Merged later that morning: #440 (Create step 5: the server works out keypad and tiles answers) and #441 (Create step 12: numbered releases, maker names, a daily publish limit and the public check, narrowed so big numbers, dates and code are not mistaken for phone numbers or links).

**Building is paused.** Both Codex builders reached their weekly limit, which resets on 2026-12-18 at 23:11 Toronto time. Step 6 (a repeated request changes nothing twice) was finished by the orchestrator and merged as #444, with migration 0004 and an upgrade test on existing rows. The orchestrator then built steps 9 to 11 itself, one pull request each, every one with HTTP tests and green checks: #446 (one owner never holds two courses with the same short id), #447 (a reference an AI can write from, and `POST /api/check-course`) and #448 (a course read as an outline, then one lesson at a time).

What is left of the build order waits on the owner. Steps 13, 14, 16 and 18 build classes, and the classes design (draft #424) waits for the owner's look and one question: may a class made by someone under 16 be stored at all. Steps 7 and 17 change screens (keeping your version as a copy after a clash, and the Allow screen for connecting an AI), which the owner judges. Step 15 (one code path for courses and classes) only pays off once classes are approved. The owner decides whether to wait, add Codex credits, or let a Claude helper build. The classes design (draft #424) took a hard review in the meantime, and all 15 findings are in it.

## Now (2026-12-13, N78)

The owner's message of 2026-12-13 (N78) sets the work. Only these, then the owner approves, then an extensive bug audit:

| Work | Who | Where it stands |
|---|---|---|
| Home is the Board, built in the site | Opus High helper (the designer of the Board) | Started |
| The Library to the same quality | Same helper, after Home | Waiting |
| The details: Map only, icon buttons, text size, profile button, notices, Create button, the Map's lesson buttons | Opus High first, then a Codex builder | Map only (#377), round glass icon buttons (#381), profile button (#384), notifications inside lessons (#385), bigger lesson text (#386) merged. The Create button, a follow-up to #385, the Map's round lesson keys and the "nothing at this address" page are with the Codex builder |
| Home's coloured Next Up tiles, swipe row on a phone, no blur behind the lead title | Orchestrator | Merged (#382, #383) |
| Bugs across the site (the list lives in the private planning folder) | Codex builder | Profile fixes merged (#387); Settings tabs and save messages next |
| Plot pages in Charts and Sorting | Orchestrator | Merged (#378, #380); CI now runs on course-only changes (#379) |
| The AI tab ("Syntax Create") | Opus High designer | The owner rejected three new-look mockups. Their ruling: before an AI is connected Create stays the original pop-up exactly; once connected it opens Syntax Create with tabs (a swipe-down sheet on a phone); the button says Create at rest with the AI icons only on hover. A trial built from the site's own parts is on `trial/create-space`, never to merge, waiting for the owner |
| Trials waiting for the owner, never to merge | Opus High designer | `trial/create-space` (the owner loved it, then asked for fixes, which are in), `trial/library`, `trial/home-hover` (tiles press in under the pointer, softened after the owner found it too strong; Home fits the desktop screen within limits, otherwise scrolls). Next: Create in the phone menu, then one Add place |
| Classes | Opus High planner | The owner looked at the third pass (#394): the look is good, the layout must be far simpler. The fourth pass is drawn and waits for the owner to look: a class opens on its work, with one Next Up tile, and **Show** compares three layouts ([design/classes.html](design/classes.html)). Google Classroom is not being worked on |
| Profile rework | Opus High planner (Profile is off the Codex list) | The plan is [design/profile.md](design/profile.md). The owner judged the trial mergeable, so it goes to `next` in the plan's small steps: the ring (#401), the planets (#404), the keys (#406), the tabs with Overview (#415), Statistics (#417) and Account (#420) are merged. Classes (PF5) waits for classes stage 1 |
| The chat mockup | Orchestrator | What making a course by chat could feel like, played through in both browsers. On the private preview, waiting for the owner |
| The Create system (making a class and its courses with your AI, checked, shown and published) | Opus High planner | Planned in [design/create-system.md](design/create-system.md), with one build order of 44 steps in [design/create-build-order.md](design/create-build-order.md). Steps 1, 2, 4, 5 and 17 can start today |
| The unit circle component | Opus High planner | Design and mockup merged (#389); seven build steps for Codex wait until after the audit |

Since 2026-12-13 the Opus High helpers plan and design only, and Codex (GPT-6.3 Astra, medium) builds. Both Codex builders stopped on their usage limit and restart at 02:50 on 2026-12-13.

After the audit: components (AGENTS.md), a trigonometry component first (designed in [design/components/unit-circle.md](design/components/unit-circle.md)), then the connect pages, then the MCP. What the server and the course core still need before the MCP is planned in [design/mcp-data-layer.md](design/mcp-data-layer.md), and the questions only the owner can settle are in [design/open-questions.md](design/open-questions.md). How the command line tool and the MCP lead an AI through making a course, one checked step at a time, is planned in [design/agent-guide.md](design/agent-guide.md), waiting for the owner. Classes and the school sign-in, from the owner's message of 2026-12-13, are planned in [design/classes.md](design/classes.md), with a mockup. The rest of the finish plan (second device proof, plot pages for the five older courses, signed-out site, landing, style clean-up, the proof in both browsers) waits behind these, by the owner's order.

## Now (2026-12-12, end of the night, N77)

The lesson screen, the course page, the one-ring drag and the Create button are on `next` (cc097572) and on the private preview `web-next`. The owner has almost no usage left: no helper is running, and nothing new starts until the owner asks.

| Work | Where it stands |
|---|---|
| Lesson screen (#371) | On `next`. Plays start to finish in Chromium and Firefox, 91 checks pass. Every kind of page opens. |
| Course page (#370) | On `next`. Only the Map is shown (N78); the other three layouts are kept behind one switch. The three dots menu, later lessons locked. |
| Profile rings (#372) | On `next`. The drag is removed (#404, N80): the planets only turn, nothing greys out, and a planet behind Sema shows through it. |
| Create button (#369) | On `next`. Clean edges, still at rest. |
| Two courses sharing an id (#368) | On `next`. |
| Home: the Stage and the Board | Mockups only, on `plan/home-library` (`plan/design/home-library/view.html`, what is left in `LEFT.md`). On the private preview as `home-next`. Waits for the owner's look, then it is built. |

The Map uses the shared raised button above the phone tabs, including at 320 px. Returning from a finished lesson draws attention to the next stop. A locked address uses the Map's check and offers Back to Course.

Owed on these, smallest first:
1. The rest of the in-course plan, PR 2: hint, look back, "See Your Card" at the end.
2. Not tried for lessons: a reload halfway, keyboard only, reduced motion. Not tried for the rings: a real touch screen.
3. `clerk-auth.test.tsx` can fail a run by a notice timer firing after the test ends. Running it again passes.

Then, in the owner's order: build Home, the Library to the same quality, Settings so things are easy to find, Profile, course cards with our own shimmer, the bug audit, the trig course, the rest of the finish plan. Create (#344) still cannot connect anyone's AI: the server side is not built.

## Now (2026-12-12 evening, N73)

Working through the owner's goal of 2026-12-12, in the order of the finish plan (planning folder). The owner said the lesson and the course page are the most important screens, so they come before the rest of step 4.

| Step | Where it stands |
|---|---|
| Milestone A | Done: the lesson loop (#332), real courses (#333), Create by paste (#334) |
| 1. Data layer | Done: one course shape (#338), exact undo and queued publish (#339), made courses on the course server (#340). Being finished: 18 glue fixes between Create, the Library, accounts and the server (#352) and Dev logging (#353), both moved onto `next` by a helper, then reviewed and merged here. Second device proven 2026-12-13 (Chromium to Firefox through the server on this machine). Owed: the server on a host, which the owner decides. |
| 2. The language | Done: the plot kind (#342), plot lines in the message and asking again for left-out pages (#343) |
| 3. Courses | Done: eight real courses for everyone, the pretend ones removed, 4 lessons each. Plot pages where a graph teaches better: 32 across five courses (Springs 8, Orbits 9, Sound 11, Charts 2, Sorting 2); Circuits, Counting and Clocks teach without one. No course uses the old `graph` kind; it is kept only so older answers upgrade (`packages/course/src/upgrade.ts`). |
| 4. Website | Library for the eight courses: done (7 in the demo Library by design, the eighth, Charts That Fool You, offered on Add; one picture each). The course page and lesson engine are merged. Create works on a phone (swept at 390 in both browsers); by the owner's word the Create button is not shown on a phone. Waiting on the owner, by the order of 2026-12-13 (classes and the Library first): the Library and classes redesign (#424), the landing (#336), and the file moves (the rest of the style clean-up is done: #459, #460, #462). The signed-out site is done (Sign In on Profile, a lesson without an account). The top bar wordmark is done (#426, merged 2026-12-13): the full mark at every desk width, "Syntax" goes first when room runs out, then the rainbow word. |
| 5. Proof | Every screen in both browsers: done 2026-12-13 (64 views, 0 errors, 0 side scroll). Paste in Firefox with the real clipboard: done 2026-12-13 (Ctrl V and the Paste button). Owed: a full ChatGPT round trip (needs a real account) |
| 6. The link, then the MCP | Waits for the owner's word that the site is right |

Repositories (N73): `next` is on `main` (#354). Every README is rewritten with the 12-05 banners and black badges. `syntax-canvas`, `syntax-course` and `syntax-infra` moved out of the organisation, not deleted. No repository was renamed.

Kept for later on `wip/*-2026-12-12` branches: Sema's face (#262).

## Milestones

| Milestone | Where it stands |
|---|---|
| M0, M0b. Fresh start, the original running as the reference | Done |
| 1. The map of every screen | Done 2026-12-08 (#187) |
| 2. The rules of the look, and the library | In progress. Superseded in practice by `plan/UI-FINAL.md` for the website. |
| 3. Every main screen | In progress. Home, Library and Profile are built on `next`. |
| 4. The website, in code we keep | Built on `next`. Waits only on the owner's walk of `web-next`. |
| 5. Every kind of component, counted | Done 2026-12-07 (PR #98) |
| 6. The lesson player and the first three components | In progress in the product study. All three kinds are built (choose one, build from tiles, a keypad), and a second agent has run the origin check and the side by side. Owed: the five seats, the council on the shared shape, the owner's look at the workbench. |
| 7, 8. One real lesson; every kind of component rebuilt | Not started |
| 9. Sema | In progress. Back to the PR #103 version the owner liked (PR #174); fixes go in small steps from there. |
| 10 to 14. Extensions, author's kit, skills, MCP | Wait (N36). The MCP waits until the owner says the website is right. |
| A, B. Organisation page and repositories | Banners done and with the owner. README, issue forms, templates done. Owed: the reorganisation (proposal R2 shown, nothing moved), other READMEs. |

## The foundation (N60, `plan/design/foundation.md`)

- F1 done 2026-12-11 (syntax-canvas #16): a course is a canvas, its pages are frames drawn by the new course renderer, and only the course core changes them. A change sent to the server showed in two open tabs without a reload. There are 8 server tests, and a raw HTML write is refused (409).
- Next: F2, prune Canvas area by area. The note on Canvas's slow tests and weight is at the end of the foundation plan.

## The website on `next`

Preview: `web-next` on the private preview server, with `?homePreview=forty-samples` (the address is in `LINKS.md` in the planning folder; rebuilt after #190; the Dev mark's tooltip and `<meta name="syntax-build">` now name the commit).

What landed, in short:
- Frame, Library, Home, Search, Welcome, Settings (#84 to #93); old app removed (#95); old-site look restored (#99); Home dashboard (#101).
- `plan/UI-FINAL.md` (#118) and its slices: Clerk sign-in and sync (#119, styled in #157), Sema sizes (#120), Thick tab UI kit (#121), phone search (#122), kept-alive tabs (#123), planets (#124), Home to spec (#125), Profile (#132, #151), the 73-finding audit in eight batches (#135 to #151).
- Motion and speed: scroll lag (#130), page entrance (#159), every tab switch fades and slides (#167), rainbow Dev mark flows (#167). Rule N45: speed never removes visible motion.
- Profile: the notch wraps the whole set of rings (#169); planet highlight clears on leave, rings turn on their own (#170, #172).
- Lag after load (#173): deferred work waits until the person stops scrolling (`src/site/whenCalm.ts`), Sema's eye table is built lazily. At 4x CPU, pauses over 50 ms while scrolling fell from 17 to 6. Still open: Home's first render (about 0.7 s at 4x) and Clerk's script. No loading page needed.
- Onboarding with Sema (#162). Sema back to #103 (#174), keeping the lazy eye table, the 24px minimum, the face avatar and the off-screen pause. #176 made pixels finer; the owner preferred the #103 pixel size, so #178 restored it, keeping the centred Profile face and eyes that no longer shear when stretched.

- Judge J2 (2026-12-08, private `scratch/J2/REPORT.md`): every page at 1440 and 390, light and dark, keyboard, the five journeys. Top findings fixed in #188 (Add shows covers and opens Course pages, one search, Course page lead is one control, lesson state marks, Sema off the course cover, Close on the lesson page), #189 (Profile's numbers from one list of finished lessons, the orbit centre back to f980f19 as the owner asked, 120 px avatar on phones, progress title instead of "Guest learner", one left edge, a highlighted planet slows the orbit to a quarter speed instead of stopping it) and #190 (five text sizes on Home and Library, neutral "days in a row" tile, Library strip with subjects and glass arrows, Profile marked in the Settings area on phones, Logs in the Menu, build commit shown). Still open from J2: the lesson page is the "being remade" page until milestones 6 and 7.

## 2026-12-11: the owner's new order (N56, N57)

The owner's message of 2026-12-11 set a new order, in `plan/design/course-core-and-canvas.md`. No subagents for now: the owner asked for the work to be done in the main conversation to save usage.

- Slice 1, done (#264): inside a course is the original's path again. Course card on the left, lessons in levels of four, winding medallions with a trophy per level, the docked Start card with rings. The old list and Island lead are gone. Preview `path`.
- Slice 2, done (#266): a lesson opens in the original's shell (Close, page arrows, progress track, Sema and Sounds, one bordered surface, the raised button). Finish marks the lesson finished and returns to the path; before this a lesson could not be finished. Preview `lesson`.
- The plan (#263, #265): one course core of four primitives (document, store, checked operations, view registry) shared by Syntax, Syntax Canvas, the CLI and later the MCP. Courses and extensions are separate systems.
- Slice 3, started: `syntax-platform/syntax-course` exists (public, no licence until the owner picks one). It holds the four primitives: the document (`Course`, levels worked out in fours), the checker (every problem with where and what to write), the checked edits (`applyOp`, ten ops, each returns its undo and is refused if it adds a problem; `listOps()` is the MCP's tool list), the store and progress interfaces with memory stores, the view registry, JSON Schema and a kind reference built from the kind declarations (text and choose-one to start), and the CLI (`new`, `check`, `apply`, `ops`, `schema`, `kinds`). Syntax's first export (`body` on a lesson) opens through `upgradeCourse`. 12 tests pass.
- Syntax reads course files through the core (#269): a file naming `schemaVersion` is upgraded and checked when added, broken files are refused with where and what to write, and lessons with pages play them in the lesson shell (text, choose-one; Check, Try again, Continue, Finish). Preview `pages`, with a real course file (now `.syntax`, N58) imported through Add from a file.
- `syntax-sdks` is archived (2026-12-11) with a README pointing at `syntax-course`. Its uncommitted drawing workspace work on the laptop was saved first to the branch `wip/draw-workspace-2026-12-11` without touching the local folder.
- Slice 4, started: `syntax-platform/syntax-canvas` exists (public, AGPL-3.0 as GitHub reads it). Its `main` is Doop's full history (990 commits) plus one commit holding the syntax-canvas work that was uncommitted on the laptop (Syntax course pages and lesson graph inside Doop, the course bar, the account surface linking back to Syntax, course scope, the AI brand marks). The README opens with the credit to Doop. Three font files from private reference material were left out and the stylesheet uses Syntax's own font stack instead; nothing private is in the repository. The laptop's Doop checkout keeps its uncommitted work as it was (its history was fetched in full so the push could carry it).
- Slice 4, sign-in done: Canvas signs in with Syntax's Clerk application itself, in Syntax's Sign In window (N59, `plan/design/canvas-sign-in.md`, syntax-canvas #14). Its server checks the Clerk token with public keys and opens Canvas's own session for that Clerk person; Log Out signs out of both. Screens checked locally in light and dark, desk and phone. Owed: a live sign-in with an agreed Clerk test user, and the profile menu becoming Syntax's with Canvas settings under Your Account.
- Slice 5, both halves merged: Syntax opens Canvas in a full-window layer with a back arrow and "Loading Syntax Canvas" (#272); a broken or silent Canvas gets a plain message and Try Again; a build without `VITE_SYNTAX_CANVAS_URL` says Canvas is not set up. The Library ends with "Make Your Own Course". Canvas announces itself, follows Syntax's theme and sends saved courses (syntax-canvas #12); Syntax checks them with the core and adds them to the Library. Canvas lessons are the core's new `graph` kind, which Syntax draws with the designed graphs (#274). Proved end to end on 2026-12-11 on the laptop (Canvas server with its embedded database, Canvas web, Syntax dev with `VITE_SYNTAX_CANVAS_URL`): Make Your Own Course opens Canvas, Canvas answers, a throwaway local account signs up, Canvas starts the course by itself (syntax-canvas #13, Syntax sends an opening id), Syntax checks it with the core and adds it to the Library, and a reload inside the layer makes no second course. Not yet at a shared preview: that needs Canvas hosted where the preview can reach it. The AI button (three AI marks and a plus, opening Canvas to connect an AI) is in the Dev and local top bar (#276); Canvas does not act on that request yet.
- The lesson's top row has a pancake menu (Sounds, Start Over, Close Lesson) instead of the On/Off switch the owner questioned (#273). The product study was not read for it: no Syntax agent reads the other company's code before the origin check.
- Slice 7, tabs (#277): every capsule switch scrolls when its row is too narrow, with acrylic arrows that page it, and comes in three sizes. The Library's subject strip uses the same overflow. The top bar's own row keeps its room logic.
- Slice 8, site bugs, started. Profile (#278): on a phone the orbit spans the screen edge to edge and fits whole (it was cut off on the right); a dragged planet stays under the finger instead of trailing it; the Account card's buttons wrap. Sign in (#279): on wide screens the window is two columns, 760 by 399 instead of 440 by 474. Still owed: icons and the other bugs on the owner's list.
- Slice 3, the question parts (#281, syntax-course #1, this change): keypad and build-from-tiles are course page kinds. Their declarations and the maths checker live in `syntax-course` (`/parts` with no maths library, `/work` with it); Syntax's copies are now re-exports, so each file exists once. An author writes the question without an answer and runs `syntax-course work <file>`; a page never worked out is refused with that command. In the lesson shell the part's own button is hidden and the shell's Check and Try Again drive it. Preview `parts`. Still owed in slice 3: `LevelPath` into the core as the path view; the drawing and maths pieces when a kind needs them.
- The owner's schema research was searched for on 2026-12-11 (planning folder, repositories, Downloads, T3 threads) and is not on this machine. When it turns up, it wins where it disagrees with the core.

## Running now

- The Sign In window is on `next`: the first CRT, Sema in the bar, Sign In and Sign Up with Clerk's form inside. On Dev, a small centered Syntax Dev seat sits under the window. Clicking it shows a Demo tab. Choosing Sign In or Sign Up shrinks that tab away with the highlight. The seat stays that size.
- Notices stay Sonner's toasts (the owner likes that card). The close and the action sit in the row at 40px, in the site's button shape, instead of Sonner's 20px corner circle.
- Resizing the window no longer throws while the profile rings repaint. The ring pixels are read from the view the browser returns, and the hero measures a width probe instead of the orbit box it is sizing.
- Pressing the Syntax Dev mark dims the whole word. Syntax and Dev no longer move apart.
- A grab starts on a planet and slides it along its own ring, so the drag stays on the orbit. Letting go keeps that flick as a prepared spin: a slow glide, a middle orbit, or a fast globe, and it winds down. The planet does not leave the screen to chase the pointer. The rings are not highlighted. A planet shows a small gray outline while the pointer is on it or holding it, and a dragged planet comes in front.
- On a wide desk the Profile's right column is Your Progress and the account again, as in #132 to #170. The activity and its charts stay on the left. On a phone the orbit fits the screen width (#278) and a click pins a planet. A short press does not throw the orbit off its axes.
- The Syntax Dev seat starts the demo at once. It does not open a Demo tab, and Sema does not smile for it. Sema smiles when a real sign-in finishes.
- A tap still pins a planet. On a phone the rings stay at least 360px across so they stay apart, and the line is a little stronger. The picture is still drawn every frame.
- A course's More menu can take it out of the Library. The progress stays, and a sample course can be added again. Under Saved on This Device, that course's row says it is not in the Library yet, and pressing the row opens the course so it can be added back with that progress. Copy link stays off until a link to a course that is on no list is decided.
- Profile can restore a backup. The file is checked first. A Syntax backup asks once, then replaces what is saved on this device and reloads. Any other file is refused and nothing is changed.
- Delete on a saved-progress row asks once. The dialog says the progress is deleted for good. Cancel leaves it.
- The Course page lead is the next lesson: its name, then the course and its place, and one word (Start, Continue, Review, or Add and start). Under that, one quiet line says the subject and who made it ("Math, by Syntax"). (Replaced on 2026-12-11 by the original's path, #264.)
- A lesson in Search uses the same four marks as the course list: Finished, In progress with Page 1 of 1, Next, and Not started. The old "Next up" line is gone.
- On a phone, Add's search is the one field in the top bar, in the place of the screen name. Typing narrows that list where it stands. Settings and Extensions keep the name.
- A lesson is the graph that was designed (N55). Curves in Motion has one graph per lesson, starting with the distance slider. The course cover is not on the lesson. The graph is centered and the page is one screen. The study player is not the page. Milestone 6 is not done. Preview `web-next`.
- The dark acrylic top bar, the Syntax Dev press, the font and button restyles, and the orbit loading disc stay off. The pixel planets stay.
- Next after this window holds on a desk and a phone: the website screens, then the lesson, then the extension system. The MCP waits until the owner says the website is right.

Merged on 2026-12-09 (rulings in N47): #202 (Sign in out of the top bar, streak off Home, bigger Welcome, Title Case, flat back arrow, signed-out profile icon), #203 (tests 5.4 times faster), #204 (tabs keep their width, Dev opens in the demo), #205 (E1: the eye glitch class ended; drawing 1.6 to 2.2 times faster), #207 (D1: the profile button opens a designed dropdown; the account rows left the Menu), #208 (P3: Profile with a right-hand column, a centred orbit with real depth that shrinks on scroll, planets you can drag and rings you can spin), #209 (L1: round glass arrows on the Library strip), #210 (notices on Sonner, top right, swipe to dismiss).

## Next

0. The nine slices of `plan/design/course-core-and-canvas.md`, in order, from slice 3. Open PRs #261 (B1 top bar) and #262 (S11 Sema) still wait for review and merge.
1. Merge S11, C1 and B1 when they report, checking real screenshots; rebuild the snapshot preview.
2. The top bar Sema: a finer ball with the face unchanged, once S11 is merged.
3. Milestone 6: the five seats and the council on the shared shape, then the owner's look at the workbench; then 7 and 8.
4. Course then Home navigation: not reproduced on desk or phone; watch for it in every walk.
5. A remade streak tile, if the owner wants one back.

## Waiting on the owner

Nothing blocks work.
- The walk of `web-next` (milestone 4).
- A licence for the public repositories, and what to do with another product's material in the public history (`ROADMAP.md`, "For the owner").
- Whether "stuff WILL be copied" reaches further than our own rebuilt code after an origin check (N32, N35).
- Syntax's screens inside an AI chat (N37, item 7): the owner wants to think about it.

## How work is checked

- Every pull request into `next` is reviewed against `REVIEW.md` (N19). The review service on the review machine reviews ready PRs by itself (`.review-service/HOW-IT-RUNS.md`).
- The orchestrator merges `next` into each branch, runs `tsc -b` and the whole `vitest` suite, looks at screenshots of a real build, then squash-merges.
- Speed work is proven on real screens, never only in jsdom (#165 was reverted for that).

## Where things live

- Planning folder beside the repository: `../syntax-next-planning/` (briefs in `scratch/orchestrator/briefs-1208/`, research in `research/`, private material in `private/`).
- Previews: one folder per name on the private preview server (address in `LINKS.md` in the planning folder), milestone previews `ms1` to `ms6`.
- The product study is private and stays out of this repository (N11, N32).
