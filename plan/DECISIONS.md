# Decisions

The decisions that still bind, each in a few lines, with its number. A new decision goes at the bottom with the date, what was decided, why, and what was rejected. When one replaces another, both say so.

The full text of every decision up to N115, with the owner's words, the reasons and what was rejected, is in the git history of this file and in the planning folder (`../syntax-next-planning/plan-archive-2026-12-19/DECISIONS.md`). A number missing below was replaced or finished; the list at the end says by what.

## How we work

- **N1. `next` is a rebuild** that began at the tag `baseline-original`. `main` and the live sites are left alone until `next` replaces them.
- **N2. The four earlier extension systems are evidence only**, never a starting point.
- **N3, N22. Understand, design, prove, build**, inside each piece of work, with a throwaway trial early (`trial/` branches never enter `next`). The owner sees a real thing early and often, and what runs is judged before what is written. Councils have a size and a stop: about twenty seats for what is costly to undo, five otherwise, two rounds at most, a finding is serious only if it shows its case. PROCESS.md has the method.
- **N4. The plan lives in `plan/`.** Private material, raw owner messages and working notes live in the planning folder beside the checkout.
- **N5. Private material never enters a repository.** The owner's captures guide layout, hierarchy, spacing and states only.
- **N6, N35, N36 item 8, N38.** The owner sets how many agents run at once (STATE.md gives today's). One model plans and writes kept code; a faster one does research, ideas and testing, and a second agent checks its reports.
- **N9. The repository's public face** (READMEs, issue pages, agent instructions) uses a slot only when the core work is waiting.
- **N16, N19, N23, N24, N25. Every ready pull request into `next` is reviewed** by the review service on the owner's always-on machine, against `REVIEW.md` read from `next`. Only pull requests from this repository, posting as a read-only account, at most two reviews per pull request, a probe of the sealed reviewer before each review, and no stored token. No bought stars. `plan/blueprints/review-service.md` has the design.
- **N17. VISION.md is the shared picture** and wins over a single remark. The owner's words are read for what they were after.
- **N18, N20. Every line is planned, reviewed and proved.** Every part of all code (product, scripts, services, workflows) has a blueprint. A part others build on has it merged first; a leaf part has it in the same pull request.
- **N21. One instruction file for agents**, `AGENTS.md`, loaded by `CLAUDE.md`. Skills point at PROCESS.md and REVIEW.md and never restate them.
- **N26. A look counts only if it could see.** A judgement of how something looks names its pictures and comes from a tool that proved in the same call that it saw them (PROCESS.md section 7).
- **N30. The orchestrator writes no tooling** and does no analysis an agent can be briefed to do. Research the next step depends on always has an agent.
- **N36 item 18. Agents write for the owner** in plain words: what a person would see, no inside names.
- **N76. Before any merge:** checks green on the exact commit; every screen it touches looked at in Chromium and Firefox, light and dark, desk and phone; every button pressed; a second agent's review. Lessons further along a course stay locked until the one before is finished.
- **N72 item 3. A change that takes away a screen the owner approved** is never merged on a helper's word.

## What ships

- **N10. Only our own work or openly licensed work ships**, with its notice kept (THIRD-PARTY-NOTICES.md). The original's fonts, catalogue, captured lesson text, sounds and animations do not carry forward.
- **N11, N32, N36 item 12, N83. The product study** is a private comparative study of one leading learning product. Its findings, in our own words, may shape Syntax. A piece of its own rebuilt code may be a first draft only after its origin check, with the study's commit, its code origin list entry and the checking agent's thread in the blueprint. The other company's code, stylesheets, text, pictures, sounds, fonts and name never come in. Agents designing Syntax may open the study and look at it running, never read its code.
- **N31, N36 item 4.** The product study is the bar for the lesson page, its components and a course's own page. The website's own screens are judged against the rules of the look.
- **N12, N13, N36 item 5. Nothing the owner tuned may get worse**, proved against the original side by side. The code is written fresh. The lesson page is the exception: it is rebuilt to a higher bar, keeping only the graph with its slider.
- **N39, N42.** The original's app and its leftover documents are not on `next`; they stay on `main` and at `baseline-original`.
- **N43.** Issue forms live in the organisation's `.github` repository; security problems go through private vulnerability reporting.
- **N115. The website, docs and addresses.** The landing page and changelog are a small Astro app in `website/` and the docs are blume from `docs/`, both adapted from T3 Code's MIT website code. The changelog is the app's What's New list. One setting, `ADDRESS` in `address.ts`, decides every address: a path keeps the app in `<path>app/`, a bare domain puts it on `app.<domain>`. When a domain comes, the old address keeps serving and hands saved progress over (docs/running/addresses.md). Rejected: a landing page inside the React app; setting the custom domain on this repository's Pages. The page and the docs: changed by N126.
- **N126. The landing page in few words** (`plan/blueprints/landing.md`). Big headings with no explaining sentence, the line-drawn sky from the December landing page (our own), the app's picture tilted back and standing up on scroll, and one real question to answer. Signed in, the button says Continue Learning and opens the unfinished lesson. The docs are kept but not built into the site. A build clears `dist/` first, because a build that stopped halfway left the old app to be served. Links into the app are a path when it shares the website's host, because a full address sent a local preview to the live app. Rejected: downloading a Node for the website's tool (a newer one on the computer is used); a page that lists features; showing recent changes on the home page (the changelog has them).

## Speed and motion

- **N41. Smooth before fast.** Animate only `transform` and `opacity`; nothing loops off screen; no backdrop blur over scrolling content; no layout reads in scroll handlers or animation loops; a change to a page shows a scroll trace at 4x CPU slowdown.
- **N45. Speed never removes motion the owner can see.** A speed change that stops, shortens or removes visible motion needs the owner's yes first.
- **N103. A wait looks like the page that is coming**, appears only after 120ms, and the page settles in.
- **N109. Faster loading with nothing looking different** (`plan/blueprints/performance.md`).
- **N116. The data layer's second pass** (`plan/blueprints/data-second-pass.md`, MCP next in `plan/arch/MCP.md`). An older saved shape is read only if a served build wrote it (`olderShapes.test.ts`); when a course was last opened lives in its progress only; a course file is read only by the course core, and the original's format is refused like any other file; what an AI reads is small (`list_kinds` a line each, `read_kind` for one kind, a change answers only the change).

## The course system

- **N55. The lesson is the graph that was designed**, with its slider. Replaces N49 to N54.
- **N56.** The course page and the lesson screen follow the original's, driven by course data, under Syntax's names; the original's content does not come back.
- **N57, N60, N101. One course core** (`packages/course`): the course document, one store, named checked edits and a registry of views. Every change to a course, from any door, is one of those edits. The server's actions are written once (`packages/course/src/actions.ts`), run through one door (`server/src/door.ts`), and the app calls them with one client (`src/site/core/server.ts`). The MCP's tools are those actions. Progress lives in its own store, never in the course document.
- **N58. A course file ends in `.syntax`**; `.syntaxcourse` and `.json` still open.
- **N61, N62.** Course work only: a feature stays if it can serve authors or learners once reshaped, the rest is cut. The course core lives in this repository.
- **N64. The server** is one small Node service in `server/`: Hono, Postgres through drizzle, PGlite in tests, Syntax's Clerk only. Learners download none of the editor's code. Doop's code is never copied, only its ideas (`plan/research/editor/doop-server.md`).
- **N67. One lesson loop.** Every kind of page plugs into the same loop: one thing to do, Check, the answer with the reason, Continue, and a missed page comes back near the end. A kind supplies only how it is drawn and how it is judged.
- **N70.** The site reads a course only as the course core's document. An edited lesson keeps the place of every page that did not change.
- **N71, N73, N78 item 3.** A course's lessons have four layouts; only the Map is switched on today (`COURSE_LAYOUT_CHOICE_OPEN`), and a learner's saved choice is kept. A column of stops swaying side to side is rejected. Lesson pictures are placeholders for pixel art. The course page shows no Sema.
- **N74. Create shows how to connect an AI** and writes no message to paste. The connect link is `VITE_SYNTAX_CONNECT_URL`; with none set, the step says it is not switched on.
- **N81. Only a person publishes.** The server refuses publishing from every AI and command line token. Learners only get numbered releases.
- **N128. Syntax's courses live in the official course repository** (`plan/blueprints/official-courses.md`). `courses/official.json` names one commit and each file's hash; `npm ci` downloads and checks them, and keeps a copy per machine. Rejected: a git submodule (the release workflow does not fetch it); loading courses in the browser (the Library would depend on GitHub, and tests would not see a change).
- **N129. Beta is one chosen commit**, pushed to the branch `beta`, built by `.github/workflows/beta.yml` to `syntax-platform.github.io/syntax-beta/` (`plan/blueprints/beta.md`). One Railway course server for every channel. Rejected: a third channel in `release.yml` (not to be edited); a second server.
- **N130. The MCP's tool list is about 6 KB.** A page's `input` is left to `read_kind`, an edit is named with its arguments on one line, and `requestId` is not shown (`plan/arch/MCP.md`). Rejected: every kind's whole schema in three tools (77 KB before the AI does anything).
- **N131. The command line is made for an AI first** (`plan/blueprints/command-line.md`): the same actions as the MCP, named in the help, `--json` printing each action's answer, exit codes 0, 1 and 2, and no questions. A person at a terminal gets it drawn with motion, and a passing check tells the AI the line to give the person to try it (the drawn view is put away by N139). The thought is T3 Code's: its command line calls the tools its MCP gives agents. Rejected: a second command for AIs; JSON by default; a client of the course server, which would need an account for a first course; a terminal UI framework in the course core.
- **N133. The course tool is on npm as `@syntax-platform/course`** (`plan/blueprints/publish-course.md`), with its AI skill inside it, published by `publish-course.yml` when a pull request raises its version, with no stored token. The owner chose Apache 2.0 for this package (2026-12-19, first MIT, then changed); the rest of Syntax's licence is still open. Rejected: an unscoped `syntax-course` name (a rename or a second package); a separate repository; a token secret; publishing on a tag.
- **N139. The command line has no drawn view** (changes N131; `plan/blueprints/command-line.md`). The owner: a person will not use it, so focus on the core tool. A person tries a course in Syntax with Add from a file; the drawn terminal lesson is kept on the branch `put-away/terminal-view`. Rejected: keeping both, which split the effort and the tests.
- **N82. A preview link on every pull request**, from GitHub Pages at `pr-<number>/` (`plan/blueprints/pr-preview.md`).

## The website's screens

- **N46, N47, N48. Signing in.** Sign In lives on Profile, prominent, and in the Sign In window (Sign In and Sign Up tabs with Clerk's form inside, and Demo on the Dev site). Signed out, the profile button is a grey outline with an accent dot.
- **N68. A tab is where you are.** The address alone decides which tab is lit.
- **N75. Nothing in the top bar jumps.** The Create button never changes size; search rests as a round button.
- **N77 item 2. Words on colour read easily**: small text at least 4.5 to 1.
- **N78, N88, N95. Home is the Board**, the same for a new account, kept in shape at every window height, and the learner can move, resize and put away its cards (`syntax.home.layout.v1`). Nothing is ever left blank.
- **N79. Every icon button is one round piece of glass** (`IconButton`), and a press moves nothing.
- **N80. The Profile planets only turn.** Nothing on the orbit is grabbed; pointing at a planet greys out nothing.
- **N85. A lesson draws with the site's own colours**, read from the site's tokens.
- **N86. One page shape:** every screen uses `Page` from `src/site/ui/page` (`plan/blueprints/page-layout.md`). One raised key per screen.
- **N87, N108. School and classes are put away.** One switch, `schoolIsOn()` (`VITE_SYNTAX_SCHOOL=1`); saved schools and classes are never rewritten. The code is in `src/site/deprecated/`. Onboarding is three screens.
- **N89, N92, N94, N99, N102. Community** is a website of its own (`community.html`) that adds courses to Syntax through an arrival screen (`#/get/course/<id>`), and a tab of Settings inside Syntax. It is the one way to add a course. Every course shows once, marked Added when it is in the Library.
- **N90, N97. What's New** opens once on Home after each update, one update at a time; its list is `src/site/whatsNew/changes.ts`.
- **N91. Folders are named for what they hold**, and code nothing uses is deleted.
- **N93. Every pop-up closes with a swipe down on a phone**: use `Sheet`, `MenuPanel`, `Dialog` or `ConfirmDialog`. `popups-swipe.test.ts` fails otherwise.
- **N96. Profile** has a head on every tab (banner with the orbit, picture, name, badges), Edit Profile kept on the device (`syntax.profile.v1`), and no figure said twice.
- **N98. One tab library** (`src/site/ui/tabs`, `plan/blueprints/tabs.md`); the lesson's tab leaves by itself.
- **N100, N113, N114. A lesson is a raised button** with its pixel picture. The Library stands in sections (Continue, Not Started, Finished) with one tool row and Official Only. The official check leads the quiet line under a name (N114).
- **N104, N105, N107. On a phone** your picture opens the one menu, which starts with a large card for you; Create is a row; Settings is its own gear in the bar.
- **N106. A course has one picture**, its pixel picture, everywhere.
- **N110. One on/off control**, the shared `Switch`, on in ink.
- **N111. Your picture is your choice, Sema by default**, decided in `src/site/profile/profilePicture.ts`.

- **N117. A page that fits stays still.** A page with nothing to scroll is marked (`data-fits`, `useStillPage.ts`) and Safari's pull is off there only. Home gives way down to the least its cards can stand in, pictures first, then scrolls rather than cut words; `scripts/check-home-fits.mjs` checks it. Rejected: shrinking words; turning the pull off on every page.
- **N122. The official check belongs to an account.** (`plan/blueprints/community.md`) An admin gives it to a maker on the server; the app draws what the server says, and Syntax's built-in courses carry one fixed maker. The name Syntax is kept back. Rejected: trusting the author's name in a file (the owner: "a sign of a bad system"); a list of official course ids in the app.
- **N123. Community has shelves by subject, at the bottom** (changed by N132: they were first the whole list, which the owner rejected). The subject stays free text in the course and one table in the course core says which shelf it stands on; unknown or missing is Other. Rejected: a fixed list in the document.
- **N132. Community's page, as the owner asked:** Featured, Bundles and All Courses as before, then By Subject at the bottom, one sideways row per subject, shown only while nothing is searched or chosen. A featured course says Featured on its own card. A course already in the Library is greyed through and waits at the end of every list and shelf, its Added plate solid green. The subject chips stay: they narrow the whole list in one press, which the shelves cannot. Rejected: replacing the list with shelves; hiding added courses.
- **N124. Course is the word for the whole thing** in Community, the Library and the arrival screen, in addresses too. Older links that say `/lesson/<id>`, `/lessons` or `#/get/lesson/<id>` open the same screens.
- **N125. Community's moves are one piece** (`CommunityScreens`): out, then in; pressed opens at the top, Back where you left it. Rejected: each page scrolling for itself, which opened items at their bottom.
- **N1xx. Scrolled down, the bars grow calmer, never cut** (`useCompactBar.ts`, one IntersectionObserver marker, no reads while scrolling). The phone's bar keeps its height and its buttons, and only the page's name shrinks; Settings' held tabs rise 3 px into the bar's spare room, and their ground reaches the screen's sides and under the bar's soft foot, so no card peeks around them. On a phone the bar's foot softens over 4 px, not 8, so its buttons have room above it. On the Community website the mark shrinks, and on a phone its two rows close up. Rejected: sliding the bar and its buttons up (the owner saw them cut at the top and sitting on the fade).
- **N1xx. Community reads as one centred column:** the place's name and one line (the shared `sx-page-name` and `sx-page-lead`, no title style of its own), the search and subjects, then each section's heading centred over its cards, and the note last.
- **N120. Agentation is removed** (the owner: "completely"). Builds are laid out exactly as the public site. Dev's States panel opens from the menu, or Ctrl and the full stop. Ends N44.
- **N121. The phone's tabs answer the finger** and keep their look at rest: the pill sets off as the finger lands and can be dragged, and the page slides in already half seen (`plan/blueprints/tabs.md`). Rejected: a small centred capsule; see-through blur.
- **N127. On Dev and Beta the top bar itself is space**, as T3 Code paints its own (the owner: "the whole actual top sticky bar", "clone it"): near-black space with stars and soft clouds, violet on Beta and teal with a draughtsman's faint lines on Dev (the owner: "a lot cooler", "a lot more blacks"), on every bar, lessons and Community included. Their way of building it is adapted under its MIT licence (THIRD-PARTY-NOTICES.md); their trademark policy keeps back their look, so the drawings and colours are ours. Readability comes first: white words, controls as dark glass with a hairline in the channel's colour (the owner: the rings were "way too intense"), no drawing behind a page's name. The mark's second word drifts as the rainbow did, through shades of the channel's one colour, sharp (the owner: "spectrums of one colour", no blur). The sky softens only in its own last 8 pixels (the owner: the fade was "too much"). Dev's drawings sit only in the empty middle of a wide bar, never under a button. Still, and no bar changes size. The channel comes from `core/channel.ts` alone (`plan/blueprints/channel-sky.md`). Rejected, each built and judged: a strip above the bar (the owner: "completely wrong"); pixel-art planets and stars (the owner: hard to read); a bright blue blueprint for Dev (the owner: not cool enough).

- **N134. The tabs answer the press on both bars** (`plan/blueprints/tabs.md`): the desk bar uses the phone's press too; the move and the lift are heard on the window, so a quick flick off the bar picks nothing (it opened the tab in Safari on iOS 18); the click after a press is swallowed only when it came from a pointer, with no clock. Rejected: capturing the pointer; a time window for the click.
- **N135. One plain menu, each group on a rounded plate** (`plan/design/profile-menu.md`), on a desk and, larger, on a phone; the profile menu has one form, with your chosen picture and one line of progress. Your Courses has an open book and Edit Home a house with a cog. Replaces the looks of N104 and N105. Rejected: tiles and cards (the owner: "looks terrible"); hairlines between groups (the owner: "they should be curved"); the card with two large numbers.
- **N136. Edit Profile shows each change on the profile behind it** and saves nothing until Save; leaving any other way (Cancel, X, Escape, Back, a swipe, the page hidden) puts the saved profile back (`tryOnProfileCard` in `profileCard.ts`). It opens as an `aside` sheet so the profile stays in view.
- **N137. Pop-ups keep Tab inside and fade out.** A desk menu walks its rows round with Tab; a phone sheet takes focus when it opens so its trap holds; desk sheets and menus fade on closing (`useOverlayPresence` now waits for the closed state to be on screen). Rejected: Tab closing a menu.
- **N138. The sign-in screen** (`plan/design/sign-in.md`) has Back to Website and, on a desk, three of our own pixel pictures without Sema that fade one to the next every 8 seconds or at a press. Rejected: Sema in the pictures (the owner); the wall of lesson pictures.

## Sema

- **N28, N36 item 9, N112. Sema** is kept and polished, as true pixel art, cute and reading as a semicolon. One source for the learner's look (`semaLook.tsx`); the eyes stay a pair; lit as one solid body. Each new version is compared blind with the one it replaces. `plan/design/sema.md` has the account.
- **N118. Sema's face is the engine's turning face.** Eyes and mouth are shapes on the head's sphere, placed by the gaze each frame, as in bloub. A stamped face was tried, judged "cursed" by the owner, and reverted. Rejected: moving a stamp with the gaze (a second face model).
- **N119. Sema to the touch** (`plan/design/sema-touch.md`): still at rest, eyes aimed every frame, a squish on press, one delighted face while carried, and a swipe that starts on Sema scrolls the page. Rejected: angry moods while held; blocking scroll on interactive Semas.

## Replaced or finished

N7, N8: by N18 and N22. N14, N15: by N17 and N36. N27, N34: by N28 and N36. N29, N49 to N54: by N55 and N67. N33, N37: by N35, N36 and N38. N40: the extension system's design waits in the archive until that work starts. N59, N63, N65, N66: by N62 and N67 (the old Canvas left the repository; making a course is part of the website). N69: work records of one day. N72 items 1 and 2, N77 item 1: by N78. N84 was never used. N44: by N120.
