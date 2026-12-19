# Roadmap

The rebuild is finished only when every milestone below is done. A milestone is done when its check passes and the evidence is recorded under it.

## For the owner

**Now, 2026-12-19: the core app** (DECISIONS N87 to N91, [STATE.md](STATE.md)). School is put away behind one switch, and the core screens are being made excellent on `feat/core-app`: Home is the Board again with Edit Home, Community lives in Settings with its own full window, What's New opens once after an update, phones are checked at 390 and 360 wide, onboarding and sign-in show a wall of lessons, and the folders named after old attempts are renamed. The order below still holds for what comes after; the owner's look at the core app comes first.

**What blocks the rest, 2026-12-13 late evening.** The owner set a new order after the site link (see [STATE.md](STATE.md)): the Library turning into classes, piece by piece, with onboarding and Sema in 3D alongside. Each piece comes to the owner as one link. What only the owner can give:

1. **Their look at each Library piece** as it arrives. Piece 1 (the Library itself) is being planned.
2. **A host for the course server.** `server/` is complete and tested, and a course already reaches a second device through it when it runs on one machine (2026-12-13), but putting it on a public host is an outside step. Finish plan step 1.3.
3. **The landing page** (#336) is the owner's to merge, and by the owner's order it comes last with the MCP.
4. **A real ChatGPT round trip** (step 5) needs a real account, which no agent may use.

Two other matters are yours to decide and are separate from the rebuild:

- **Material from another product in the public repository.** The original commit, which is public, contains fonts, catalogue images and data, lesson text and other assets that appear to come from another product (see DECISIONS N10). The rebuild will not carry them forward. Whether to remove them from the existing public branches and history, or to make the repository private until `next` replaces `main`, is your call. A full list will be in the provenance audit, which milestone 4 owes.
- **A licence.** GitHub reports no licence for any of the organisation's eight public repositories (read on 2026-12-05). GitHub's own guidance is that without one nobody else may copy, change or share the code. So the READMEs do not say "open source" until you choose a licence. Nothing else waits on it.

## Status

The order is the owner's, set on the evening of 2026-12-05 (DECISIONS N36, which replaces the order of N35): the website's own screens first, with the lesson's components rebuilt beside them by one agent that never stops. Then the extension system, which is designed as one whole and whose research runs now. Offering it to an AI through an MCP server is last, and not before the owner says the website is right. Every milestone ends in something the owner opens. A number with no letter before it is a milestone of this roadmap. "The roadmaps before this one" below says where each earlier milestone went.

| Milestone | Status | Evidence |
|---|---|---|
| M0. Fresh start | Done | [M0 evidence](#m0-evidence) |
| M0b. The reference build is running, and the owner has the link | Done | [M0b evidence](#m0b-evidence) |
| 1. The map of every screen | Done on 2026-12-08. The map (`plan/design/screens/SITE.md`) lists the ten screens, the frame chosen from three alternatives, the five journeys with tap counts and the words, and says per screen what the original and Dev had and which it follows. A reviewer who did not write it walked the five journeys on both builds and on the map (`reviews/map-walk.md`, 2026-12-06), and every finding is answered (`reviews/map-walk-answers.md`). The page of tiles (`site-map.html`) was shown to the owner inside the conversation on 2026-12-05 and again on 2026-12-08. | [M1 evidence](#m1-evidence) |
| 2. The rules of the look, and the library | In progress. The owner liked the library's first draft and rejected its rework, with seven rulings. | |
| 3. Every main screen | In progress. Since 2026-12-19 the core app (N87 to N91): Home, Library, Community, What's New, sign-in and onboarding, on `feat/core-app`, waiting for the owner's look. | |
| 4. The website, in code we keep | Started on 2026-12-07 at the owner's word (N38). All six slices are merged, each at a private preview, and the whole of `next` at `web-next` (now at commit `a0e8dc3`): slice 1, the frame, the look and the channel mark (PR #84); slice 3, the Library in layout A (PR #86); slice 2, Home (PR #87); slice 5, Search and Welcome (PR #89); slice 4, the activity timeline on Home (PR #90); slice 6, the settings area (PR #93, preview `web-s6-settings`). The capsule debt is paid: one shared outlined capsule in `src/site/components/capsule` now serves the frame tabs, the Library strip, the activity timeline and Settings colour mode (PR #92). Two of its checks ran ahead: the audit of the original with the keep, remake, drop list, and the research on how the codebase is organised. The owner's issue pass came on 2026-12-07 at 23:15 and became `plan/UI-FINAL.md` (PR #118). Since then PRs #119 to #143 landed: Clerk sign-in and sync, the Thick tab ruling sitewide, phone tab switching kept alive, the Home and Profile rebuilds, 19 bugs from the bug hunt, the scroll lag fix (no repaint while scrolling, N41), and all eight batches of a 73-finding UI audit (the Profile batch last, PR #151). PR #153 made the return to Library cheaper. PR #157 styled Clerk's sign-in, sign-up, code and account screens for Syntax (tokens, Thick tab, Sema beside the heading, full-height sheet on phone). `web-next` was rebuilt at `bf2c4fb`. Still needed before milestone 4 can be marked done: the owner's walk of `web-next` at the live preview. | |
| 5. Every kind of component, counted | Done on 2026-12-07. After the first independent recount failed (`scratch/M5/RECOUNT.md` in the private planning folder), the census and board were fixed (`scratch/M5/FIX.md`, `scratch/M5/FIX-2.md`, `research/W1-component-census.md`, `research/W1/board.html`). On 2026-12-07 a fresh independent agent that did not make or fix the count verified the corrected census and board (`scratch/M5/CHECK-2.md`): every one of 31,214 interactives in the raw inventory assigned exactly once (17,242 graded; 59 reusable kinds, 1 named remainder of 25, 3 one-off groups of 4,256), its own sample of 60 with seed 9121207 all right (60 of 60), no graded item in a look-only kind, and the cleanliness check passed. Check lines 1, 2 and 3 are met. Check line 4 is met: after `CHECK-2.md` passed, the orchestrator showed the corrected board to the owner inside the conversation on 2026-12-07. | |
| 6. The lesson player and the first three components | In progress. The player and the first kind are built and shown in a workbench. | |
| 7. One real lesson and its course page, in code we keep | Not started | |
| 8. Every kind of component, rebuilt | Not started | |
| 9. Sema | In progress. The owner chose the tail at rest, then widened the goal. | |
| 10. Courses live outside Syntax | Waits (N36). Its research runs now. | |
| 11. The author's kit | Waits (N36). A trial of what an AI is handed runs since about midnight, with standing testers beside it. It is a trial: the milestone has not started. | |
| 12. Skills | Waits (N36) | |
| 13. The kit's commands, offered to an AI | Waits until the owner says the website is right (N36) | |
| 14. "Make me a math course" | Waits (N36) | |
| A. The organisation's page and the banners (alongside) | Three banners are drawn, judged, and with the owner, who will use all three. Fixes to the buttons and the text under them are owed. | |
| B. The repositories, put in order (alongside) | Started: an instruction file, review rules and three skills for `next`, and two header pictures repaired. On 2026-12-08: README rewritten and `AGENTS.md` brought in line with N39 (PR #148); issue forms on `next` (PR #146) and as organisation defaults so they show before `next` replaces `main` (`syntax-platform/.github` PR #2); two pinned, locked issues on reporting (#154) and contributing (#155); private security reporting turned on; the original's leftover documents removed (PR #149, N42); the pull request template fitted to `REVIEW.md` (PR #150). Owed: the reorganisation proposal shown to the owner, READMEs of the other repositories, and the fresh-agent test of the instruction files. | |

## Milestones and checks

A milestone that builds kept code is done only on the exact build at the live preview, with the commands, output, commit and link recorded here. Each milestone gets its budget before it starts (PROCESS.md, section 10). Where a budget below says "set when it starts", that is when it is written here. Work pulled ahead of a milestone is counted against its budget when the budget is set. One that builds kept code is split into slices before it starts, each ending in something the owner opens and each naming the blueprints its code needs (PROCESS.md, section 11).

### M0. Fresh start

A new branch from the original app, the abandoned attempt removed, and the plan in place.

Check: `next` exists at the original commit; the fourth attempt's pull request is closed and its branches are gone; `plan/` is on `next`.

### M0b. The reference build

The original app, unchanged, at a private address the owner can open on a desk and on a phone. Every new piece is compared with it side by side (PROCESS.md, section 0).

Check: the address answers from another machine on the owner's private network; a real lesson can be opened and a problem answered, at a desk-sized and a phone-sized screen, with no page errors; the build is from source identical to the tag `baseline-original`; the owner has been sent the address.

## The website's own screens

First in the owner's order. One agent slot is always on these four milestones, and a screen's writers and reviewers take more when a file is ready for them (PROCESS.md, section 8). Each screen is planned as a text file, attacked until it holds, and only then built (PROCESS.md, section 2).

### 1. The map of every screen

Before one screen can be written well, somebody has to say which screens exist, what is on screen everywhere, which is the site frame (the header, the tabs at the bottom on a phone, where search, the account and Sema live), how a person moves between screens, and what things are called. The map is drawn from the register of the owner's requirements and from both versions the owner shaped by hand: the original, and the latest Dev site (DECISIONS N36).

The owner opens: a page with every screen as a tile. A tile opens that screen's outline.

Budget: 1 day of running from 2026-12-05, and about 4 agent runs.

Check:
- The map lists every screen with what it is for and the rows of the register behind it. It gives the site frame, chosen from at least two alternatives and with no hidden menu, the five journeys that matter most with their tap counts, and the product's words.
- For every screen it says what the original has, what the Dev site has, and which the map follows.
- An agent that did not write it has walked the five journeys on both versions and on the map, and its findings are answered.
- The map is in `plan/design/screens/`, and the owner has been shown the page inside the conversation.

### 2. The rules of the look, and the library

The owner named one site as the bar for how Syntax's own screens look, and called it made by a person, not generated. Its name is in the planning folder. This milestone writes down what makes it read that way, as rules with tests. Then it takes one screen, the library, the whole way through the method: the file, two rounds of reviewers, the built page, the owner. The owner said of the library's first draft on 2026-12-05: "This is already quite good", and "it's our own and I like what you did". Two hours later they opened a reworked page and rejected it: "It was just worse." Their seven rulings on the library are in DECISIONS N36, item 14. What they said of the two pages that followed is in N37, item 5.

The same evening the owner asked for more than a study of that site from pictures: all of its UI, rebuilt by us in our own code from what the site sends a browser, in a private repository of the owner's own, as a reference that the designers of Syntax's screens can open. One agent does that, for as long as it takes. It is not part of Syntax, and nothing of it enters this repository (DECISIONS N36, item 15). After midnight the owner changed one of its lines for this one job, and the rebuild started again from a complete download (N37, item 6).

The owner opens: the library page built from its finished file, at desk and phone widths, in light and dark, with tabs at the bottom on a phone.

Budget: 3 days of running from 2026-12-05, and about 45 agent runs. The private rebuild has its own: 2 days of running from 2026-12-05, one agent.

Check:
- Ten to fifteen rules, ranked. Each has a test that can be applied to a written description of a page and to a picture of it, and says what breaking it looks like. An agent that did not write them has tried the five highest against the site they came from.
- The library's file went through the method in PROCESS.md, section 2: three independent drafts, a merge, two rounds of twelve reviewers, and every finding answered. No third round. The finished file is in `plan/design/screens/`. It quotes each of the owner's seven rulings, and the page keeps every one.
- A builder given only the finished file, the rules and the map built the page. Every guess the builder had to make was reported, and the file was corrected.
- An agent that built none of it has judged the page against the file and every rule, at desk and phone widths, in light and dark. What falls short is listed.
- Nothing of that site's code, artwork, wording, fonts or name is in the page or in the files.
- An agent that did not build the private rebuild has confirmed that it holds none of that site's own files and none of the works the site lists, and that the lines written in that job's brief, kept in the planning folder, were kept (DECISIONS N36, item 15, and N37, item 6).
- The owner has been shown the page inside the conversation, and their reaction is recorded.

### 3. Every main screen

Every other main screen the map names goes through the same method, in the order the map gives: the home, search, the profile with its view of the learner's activity, settings, the first visit, the lesson's header and end screen, and the one place where courses and tools are managed. A course's own page is not here: it is built with the lesson, in milestone 7.

The owner opens: each screen as it is built, beside the original and the Dev site.

Budget: 6 days of running from 2026-12-06, and about 200 agent runs. About 30 agent runs a screen, and fewer where a reviewer takes two or three screens at once.

Check:
- Each screen's file went through the method and is in `plan/design/screens/`.
- Every unusual situation on each screen has its state, its exact words and its next step in the file.
- Each built page was judged by an agent that built none of it, against its file and the rules.
- The owner was shown each built page inside the conversation. Each reaction is recorded, and the file and the page changed together.

### 4. The website, in code we keep

The first kept product code on `next`: the app's shell and every main screen, built from the finished files, at a public beta address. How the codebase is laid out is decided before its first line.

The owner opens: the beta, on any device.

Budget: set when it starts.

Research it pulls: the UI foundation. For the ordinary controls of a screen (buttons, menus, dialogs) shadcn's code is the first candidate, because it is MIT licensed and is copied into the repository and owned, not installed as a dependency. That is a candidate, not a decision. And how products that already have an extension system let outside code change their screens, because the owner asked that the website's code lay "the foundation for mods" (DECISIONS N36, item 17). That research runs now.

Check:
- The shape of the codebase has about fifty one-page sketches from independent designers. The best three families were each tried on real screens, and a full council judged those results (PROCESS.md, sections 2, 3 and 5) against the product study's code-structure standard (DECISIONS N31).
- That standard is written, and an agent of the study that did not write it has checked its marking (DECISIONS N32).
- The organisation of the codebase is written in `plan/design/`: packages, folders, layers, what may import what, and the naming rules. The layering and naming rules also exist as lint rules or tests that fail the build.
- The organisation says how a screen is made so that an extension can later add to it or replace a part of it, and which proven library each such part rests on. The research behind that was checked by a second agent before the council sat. No extension system is built in this milestone.
- Every part has a reviewed blueprint, and every change passed the review stages (PROCESS.md, sections 6 and 7).
- A provenance audit lists every asset and piece of content in the original as ours, openly licensed, or to be replaced (DECISIONS N10). A keep, remake, drop list sorts every part of the original (DECISIONS N14, as N36 changes it).
- An agent that did not write it has used each screen in the app beside its built page, the original and the Dev site, on a desk and on a phone, in light and dark, by keyboard alone.
- Sema is where the map puts it.
- The beta address opens from outside the owner's network, and the page names the commit it shows. It holds only kept code, which ships only our own or openly licensed work (DECISIONS N10). `main` and the live sites are unchanged by it.

## The lesson

Beside the screens, from the first day. One agent is always rebuilding components in the private product study, so one slot is always on these milestones (DECISIONS N35 and N36). The owner looked at a faithful rebuild of the original's own lesson page and judged it short of the best, so the bar here is the studied product's lesson, to reach and then to pass.

### 5. Every kind of component, counted

A component is one thing a learner does in a lesson: choose an answer, type a number, drag a point on a graph. The product study holds a very large number of them. This milestone counts every kind, names each kind in our own words, and ranks the kinds for rebuilding.

The owner opens: a board with one tile for each kind, showing how many there are, how hard it is to rebuild, and whether it is rebuilt. It is the board that fills up from here on.

Budget: 1 day of running from 2026-12-05, and about 4 agent runs.

Check:
- Every interactive in the study's inventory is counted under a kind or counted as a one-off, and the rule that tells one kind from another is written down.
- The kinds are grouped into waves, with the share of all interactives and of all graded problems that each wave would cover. The first three kinds to rebuild are named, with the reason.
- An agent that did not make the count has recounted a sample and agrees. It has also confirmed that the report kept for Syntax holds none of the studied product's names, wording or lesson text (DECISIONS N35). Until then the names of the kinds are not written in this repository and the board is not shown.
- The owner has been shown the board inside the conversation.

### 6. The lesson player and the first three components

Built in the product study, in our own code: the player, which is what a question sits in (the check, the tries, the feedback, moving on), and the first three kinds the count named. Each component is declared once: what it takes in, what state it is in, and what can be done to it. Its reference page and the controls an AI uses to play it are produced from that one declaration (DECISIONS N35, item 7).

The owner opens: a workbench. A component as a learner meets it, in the player, with a real question, and under it what an AI sees.

Budget: 3 days of running from 2026-12-05, and about 50 agent runs: three builds, three origin checks, three comparisons, the five seats, and a council of about twenty with a second round of five.

Check:
- Nothing is judged until the learner asks for it, and the bar that holds the main button does not move between states. These are the two faults the owner named (DECISIONS N36, item 5).
- Each of the three has every state, and works by pointer, by touch and by keyboard alone, in light and dark, with a visible focus outline, targets of at least 44 pixels on a phone, and its verdict announced to a screen reader.
- An agent of the study that did not build it has used each beside the interactive it rebuilds, at desk and phone widths, and listed what is the same, what is better and what is missing.
- Each has passed its origin check (DECISIONS N32 and N35). The five seats that N32 names have sat once, with these three in front of them, and their findings are answered.
- The shape the three share went before a full council inside the study, with the workbench in front of it, because the component contract is costly to undo (PROCESS.md, section 3). Two rounds at most. The second has five fresh seats, because it judges a revision and not a choice between finalists. The record says how many things the writer of a component must learn, before and after.
- A second agent re-opened the sources of the research the shape rests on before the council decided anything on it (PROCESS.md, section 1).
- On each of the three, one call from an AI answers, asks for the check and reads back the verdict. Ordinary browser tools can do the same by role and name.
- The owner has opened the workbench inside the conversation.

### 7. One real lesson and its course page, in code we keep

The player and the first components cross into `next`, and one real lesson of the math course plays in them, with the course's page around it. Both pages follow the studied product's standard, improved. From the original's lesson system one thing is kept, the graph with its slider. The course's own content carries forward (DECISIONS N36).

The owner opens: the lesson and its course page, at the beta address.

Budget: set when it starts.

Check:
- Each component crossed as DECISIONS N35, item 5, says: after its origin check, named in a blueprint, as a first draft, and read line by line.
- The product study's UI standard is written for the kinds of screen this milestone builds, and an agent of the study that did not write it has checked its marking (DECISIONS N32). The lesson page and the course page were judged against it.
- What an author writes for a lesson is written in `plan/design/`, and it went before a full council (PROCESS.md, section 3). Two rounds at most.
- The lesson page as a learner sees it went before a full council, with the running page in front of it (PROCESS.md, section 3). Two rounds at most.
- The course's own page has a text file that went through the method in PROCESS.md, section 2, before its kept code was written.
- The graph behaves the same as in the reference build or better, by an agent that did not write it (DECISIONS N13).
- An agent that did not write it has played the lesson on a desk and on a phone, in light and dark, by keyboard alone.
- An AI plays it from the first page to the last through the components' own controls.
- A small, cheap model, given only the components' reference pages and one guide, writes a new lesson. A script proves the result without the model's word for it. Where the model struggled, the shape changed, not the instructions (PROCESS.md, section 5). The record gives the steps it took beside its score: the calls to the model, the time on the clock, and what a person had to do (DECISIONS N37, item 3).

### 8. Every kind of component, rebuilt

Wave after wave, in the order the count gives, until the board is full. This is the slot that never stops.

The owner opens: the board. A rebuilt tile opens that component in the workbench.

Budget: set for each wave when it starts, in days of running and agent runs, and written here.

Check:
- Every kind the count names is rebuilt, has passed its origin check, and is kept code on `next` with its reference page.
- Each met the lines of milestone 6's check that are about a single component.
- What is done about the interactives that belong to no kind is decided and recorded.
- The board shows how many kinds are kept code, and the share of all interactives that a lesson made only from kept components could cover. The owner was shown it after each wave.

## Sema

### 9. Sema

Make Sema truly cute, truly a semicolon and truly pixel art, and keep what the owner likes. On 2026-12-04 the owner named four problems: the eyes jitter even when Sema is not moving, the tail needs improvement, the shading could look better, and the small purple patch can look bad. Their reaction of 2026-12-05 set the third aside: the shading keeps the earlier version's tones (DECISIONS N28). That evening the owner chose the tail at rest, A, with more space above the tail, and a fault they saw in a moving eye was fixed and shown.

Then, at about 22:13, they widened the goal (DECISIONS N36, item 9). What holds Sema back, in their order: the tail, which "doesn't look like semicolon" and which they hate to see stretch in the hand; the face, which is not true pixel art, because an eye changes form while it moves and its highlights vanish when the head is stretched; the changes from one expression to the next, which are not smooth enough; and the shadow under a big stretch. The end goal is theirs too: Sema lit by the page it is on, with a shadow that follows, at almost no cost. They like how beautiful Sema is, and the tail being smaller than the head. This milestone was called S.

The owner opens: Sema, inside the conversation and at a private address, each stage beside what it replaces.

Budget: for the tail and the face, 4 days of running from 2026-12-05, one agent that keeps the job and an evaluator for each thing the check asks to be judged. The shadow and the light from the page each get a budget when they start, written here.

Check:
- Each of the owner's sentences of 2026-12-05 has a count from a fixed run on the version they saw, and the same count on the result. No frame shows an eye changing form while it moves, and none shows a highlight missing while the head is stretched.
- Every feature of the face is drawn on the grid and moves in whole art pixels. A test fails when one does not.
- A test that compares consecutive frames shows the eyes perfectly steady at rest, in Chromium and Firefox. The same test fails on the earlier version (DECISIONS N28).
- The tail reads as the lower mark of a semicolon at rest and in the hand, by an agent that can see (PROCESS.md, section 7). The owner chose its shape, and what it does when it is grabbed, between running versions. Where the owner has chosen, their choice stands in for the sentence it settles.
- The shadow looks right under any stretch, by that agent.
- For the light from the page: nothing runs while nothing changes, and a change costs under a millisecond in a real browser with the processor slowed six times. The record gives the same scene measured in plain JavaScript and in each heavier tool that was tried, and a heavier tool is kept only where the numbers ask for it.
- Drag, petting, tail grab and pointer follow work in both browsers, by pointer and by touch, with reduced motion respected.
- An agent that did not build it, and that can see it, judges it ready to show the owner as polished, and finds none of the owner's complaints still true.
- Sema is shown whole, never a part alone. Before the owner was shown a candidate it was compared blind, in a pair with what it replaces, by an agent that can see, and at most two were shown (DECISIONS N36, item 9).
- Each stage was shown to the owner beside what it replaces. Their reaction outranks every other line here.

## Then: the extension system

These three wait. The owner on 2026-12-05: "the extension system is kind of hard right now". They start when milestones 4 and 7 are done, or when the owner says. Each gets its budget when it starts.

Later that evening the owner said what it is: "its own whole thing". Not a way to load code, and not a switch that changes a part, but one system: the kit an author builds with, one command-line tool to start, run, check, test and share an extension, the tests, the good practice and the documentation, made so that a weak AI can find its way through all of it. It is designed as one thing, as a project of its own with five agents when it starts, and its design covers milestones 10 to 12 before any of them is built. It is not invented from nothing: it is drawn from products that have already designed such a system and lived with it (DECISIONS N36, item 16). Until it starts, two things run: that research, and a trial of what an AI is handed. After midnight the owner added three things to it: what counts as a weak model, answers that are worked out and never typed, and standing testers (N37, items 2 to 4).

### 10. Courses live outside Syntax

The extension system, designed from a blank page. An extension is real code, like a mod in a game: it can add a course, a component, a page or a tool. The math course moves out of core Syntax into a folder of its own and is loaded as an extension.

Its slices, in order (PROCESS.md, section 11): the lesson of milestone 7 loaded as an extension; a deliberately broken extension is added and Syntax carries on; one unit, with progress saved and picked up where the learner left off; an extension that adds a new component; a course added by file or by link, and shared; then the rest of the math course, a unit at a time, with the drawing space and the video walkthroughs.

The owner opens: Syntax with the course added from outside, and a switch that loads a deliberately broken extension.

Research it pulls: how products that already have an extension system build theirs, as whole systems: web apps whose screens are made of extensions, websites whose add-ons change the page itself, the kits with the most complete tools for authors, and game mod loaders. The best are read from their own sources and then used, by making a small real extension in each with its own tools. The study of how outside code is loaded in a browser is written. A second agent checks the claims the design rests on.

Check:
- The design has five to twelve competing plans. How extensions are loaded and kept from breaking the core, and the format of saved data, each went before a full council. No decision had more than two rounds, and every assumption the design depends on has a small experiment that passed.
- Core Syntax with nothing added contains no course.
- A broken extension of every kind that was tried leaves the shell, the library, settings and the place where extensions are managed working, in the Chromium, Firefox and WebKit engines.
- An extension adds a new component, and it appears in the reference and on the board with no change to core Syntax.
- The whole math course plays in the rebuilt player, unit by unit, and an agent that did not build it finds no problem of the course's content lost or changed beside the reference build.

### 11. The author's kit

What an author uses to make a course, whether a person or an AI: one command-line tool that starts an extension from an empty folder, runs it inside the real Syntax, checks it, tests it and shares it; a checker that explains every mistake; and reference pages produced from the components themselves, so they are never out of date. This is the SDK, which the owner asked to have designed again from nothing.

The owner opens: a lesson a small, cheap model built with the kit, and the record of how it went.

Research it pulls: what makes the best developer tools easy; designing for AI authors; today's AI building tools.

Check:
- The authoring experience is written as the exact commands and files. At least two shapes were compared, one of them for an author who uses no developer tools.
- Every ability of the kit is a command of that one tool, so a person, a script and an AI all use the same thing.
- A small, cheap model, given the kit and an idea, builds a correct lesson three times out of three with no help. Each is judged by a script and by an agent that can see it. Each record gives the steps it took beside its score (DECISIONS N37, item 3).
- A second course, in another subject, is built without changing core Syntax.
- Every error the model met told it what to do next. Where it struggled, the kit changed.
- The complete design is in `plan/design/`, and a reviewer who has seen none of the earlier work can follow it end to end.

### 12. Skills

A skill is a set of written instructions that steers an AI to good work on one job. Three come first: make a lesson, make a component, test a course. Then one for each job, dozens in the end. They are written from the testers' record of where a small model goes wrong (DECISIONS N37, item 2).

The owner opens: a page of every skill, with what a small, cheap model made with it and without it.

Research it pulls: how well-run projects write their skills and instruction files.

Check:
- For each kept skill, a small model with the skill did better on the same task than the same model without it, judged by a script and by an agent that can see the result. A skill that does not win is rewritten or dropped.

## Last: the kit, offered to an AI

Not started before the owner has said the website is right. The owner on 2026-12-05: "the MCP is not being done at all, not until our base of the website is absolutely perfect". And later: "We're not making an MCP. We're making a beautiful, fundamentally thought-out, constructed system." So the server below adds no ability of its own. It offers the kit's commands again, to a model that cannot type them.

### 13. The kit's commands, offered to an AI

One MCP server that hands any AI the whole kit. Through it a model finds a component, reads its reference, checks a course, opens a preview and clicks through it. It must work for a model shut in a browser that can install and download nothing. Later it also shows Syntax's own screens inside the chat. Nothing is built for that yet (DECISIONS N37, item 7).

The owner opens: Claude or ChatGPT with the server connected. They ask for a lesson, and its preview appears in the conversation.

Budget: set when it starts.

Check:
- The design has five to twelve competing plans and five seats.
- Every tool of the server is a command of the kit's command-line tool. Nothing can be done through one that cannot be done through the other.
- A model in a browser that can install nothing connects to it, and builds, checks and plays a lesson from start to finish. This was tried in at least two AI products.
- Every tool's errors say what to do next.

### 14. "Make me a math course"

The final exam, in the owner's words: a weak model in a browser is handed that server, an assignment is pasted in, and it makes a course in one go.

The owner opens: the course it made.

Budget: set when it starts.

Check:
- Three different assignments gave three courses, each made in one go with no help. The record of each gives the steps it took (DECISIONS N37, item 3).
- Every problem in each course was checked by script. An agent that can see has judged each course against the rules of milestone 2 and the lesson standard of milestone 7.
- The owner has opened each.
- Each line of "How we know we are there" in VISION.md is shown true, with its evidence.
- `next` is ready to replace `main`. The replacement itself waits for the owner's word.

## Alongside

These use slots only when the milestones above are waiting (PROCESS.md, section 8). They have no budget of their own. While every agent keeps a job of its own, that is seldom, and these jobs wait.

### A. The organisation's page and the banners

The banners and the README of the organisation's page on GitHub, remade (DECISIONS N33). The owner will use all three banners that were drawn: the first, with the word Syntax and blue along the bottom, on the organisation's page and the main repository, and the other two on other repositories (DECISIONS N36).

The owner opens: the organisation's page and each repository on GitHub, with its banner in place.

Check:
- The three banners are drawn by our own scripts, show no box around them in light or dark, and an agent that did not draw them has judged them.
- The buttons under each banner were read correctly by an agent that can see, at a phone's width, in light and dark. The owner found the first lettering harder to read than GitHub's default badges.
- The README says what Syntax is for and what is true of it today, and every link in it works.
- The script that draws each banner is written again from a blueprint and read by a second agent (DECISIONS N33).

### B. The repositories, put in order

The owner asked for the organisation to be reorganised completely. A proposal says what each repository is for and what happens to each one, and the owner is shown it before anything moves. The proposal comes out of the research on how the codebase is organised (milestone 4). Nothing that a live site reads is moved or archived until `next` replaces `main`.

The owner opens: the proposal as a page, then the organisation on GitHub.

Check:
- The owner was shown the proposal before any repository was renamed, moved or archived.
- The README of each repository says plainly what it is, shows it, and tells a newcomer how to start. Banners and images render in light and dark.
- The issues page has pinned issues that state the rules for reporting and contributing, clear and colourful, with labels and templates that match.
- Instruction files and skills for AI agents exist for the `next` branch. They were written after studying how well-run projects write theirs, and a fresh agent given only those files can find its way around.

## The roadmaps before this one

Until 2026-12-05 the roadmap ran M1 Understand, T1 the lesson trial, M2 Design the experience, M3 Design the system, M4 Plan the build, then ten build milestones, with S Sema and R Repository face alongside. DECISIONS N35 redrew it as twelve milestones that evening, and N36 put them in the owner's newer order four hours later. What the earlier roadmaps owed is kept, except where these two tables say otherwise.

| Before 2026-12-05 | Now |
|---|---|
| M1. Understand | No longer a milestone of its own. Research is pulled by the milestone that needs it, and each one above names what it pulls. Five reports are written: the original lesson system, the register of the owner's requirements, how the earlier attempts were run, loading outside code in a browser, and how an AI learns, builds and drives a UI. The provenance audit and the keep, remake, drop list are owed by milestone 4. The study's code origin list is owed by milestone 6, its code-structure standard by milestone 4, and its UI standard by milestone 7. Three things M1 owed are no longer owed as it had them. The list of forty research questions is not owed as a whole: a question gets its report when a milestone needs it. One synthesis file gives way to what each milestone writes in `plan/research/`. And the study's seven stages are not done in order: the count of milestone 5 takes the place of its stage on building blocks, and its stages on how a lesson is storyboarded and on authoring are pulled by milestones 7 and 11. |
| T1. The lesson trial | Ended by the owner's reaction (DECISIONS N36). Two shapes were built and shown. The owner rejected the lesson page that both reproduce. The second shape's evaluation and the third shape are not owed. The trial of a small model moves to milestone 7, and the trial that loads the lesson as an extension to milestone 10. What the trial taught is owed as a write-up in `plan/research/`, before milestone 7 starts. |
| M2. Design the experience | Milestones 1 to 3, and the authoring experience in milestone 11. |
| M3. Design the system and prove it | Milestones 4, 6, 7, 10 and 11. |
| M4. Plan the build | This roadmap. |
| S. Sema polish | Milestone 9. Its goal was widened by the owner that night, and its check and budget were rewritten to it (DECISIONS N36, item 9). |
| R. Repository face | A and B. |

| In N35's roadmap | Now |
|---|---|
| 1. Map every component | 5. |
| 2. The shape every component shares | 6. Its three components are now the three the count named, built in the product study, and no longer three from one lesson built as a trial. The small model's test moves to 7. Its check that a lesson with a mistake in it is refused before it runs is not owed here. Its seven kinds of mistake were never listed, and a checker that explains every mistake is part of the author's kit, in 11. |
| 3. The first wave of components | 6 and 8. |
| 4. One real lesson, in code we keep | 4 for the codebase's shape, the audit and the keep list, and 7 for the lesson. Two lines are not owed. That the lesson trial's measured behaviours match the original, because the owner rejected that lesson page. And whether Storybook becomes the workbench, which was never given a reason. |
| 5. Courses live outside Syntax | 10. Its last check line compared the whole course with the original "at least as good": it now asks that the course's content is intact in the rebuilt player. |
| 6. The author's kit | 11. |
| 7. The look, measured | 2. |
| 8. Every main screen | 1, 3 and 4. Five alternative designs sent as working versions give way to the method of text files, which the owner asked for (DECISIONS N36). |
| 9. Sema | 9, with a wider goal. Its line "Then Sema in the new screens" is now a check line of milestone 4. Two of its check lines are not owed: that the shading is unchanged wherever the purple patch was not removed, and the count of tones on the head, because the face is drawn again as true pixel art. |
| 10. Skills | 12. |
| 11. The Syntax MCP, and 12 | 13 and 14. |
| A. The organisation's page | A. The owner's pick of one banner gives way to their word that all three are used. |
| B. The repositories, put in order | B. |
| C. A real beta | Part of milestone 4's check, so it no longer waits for a spare slot. |

## M1 evidence

- Files: `plan/design/screens/` (README, SITE.md, RULES.md, home.md, library.md, site-map.html, reviews/map-walk.md, reviews/map-walk-answers.md), copied from the planning folder on 2026-12-08 with "You" renamed "Profile" on the page of tiles.
- Check line 1: SITE.md sections 2 (screens), 5 (the frame, three alternatives weighed, no hidden menu), 6 (five journeys with tap counts), 7 (the words).
- Check line 2: SITE.md section 3.
- Check line 3: `reviews/map-walk.md` (a reviewer who did not write the map, both builds and the map, desk and phone) and `reviews/map-walk-answers.md`.
- Check line 4: shown inside the conversation 2026-12-05 about 23:03, and the copied page rendered and shown again on 2026-12-08.

## M0b evidence

Done on 2026-12-05. Every check below was run that day between 04:25 and 04:50 Eastern, after the service had been up for half an hour or more. The one exception is the look at the lesson, which was made at about 09:40 for the reason given with it.

- **Where.** On the owner's always-on machine, reachable only on the owner's private network. The address is in `LINKS.md` in the planning folder and is not written here, because this repository is public. It is a small user service there (`syntax-reference.service`): `systemctl --user is-active` printed `active`, `is-enabled` printed `enabled`, and the user's `Linger` is `yes`, so it starts again after a restart with nobody signed in.
- **What it is.** The original app, built from source identical to the tag. In a clean checkout of `next`, `git diff --quiet baseline-original HEAD -- . ':!plan' ':!.claude' ':!.agents' ':!AGENTS.md' ':!CLAUDE.md' ':!REVIEW.md'` exited 0: nothing the build can read differs from the tag, `shared/` included. A fresh `vite build` of that checkout was then compared with the served folder file by file: 356 files in each, and the list of SHA-256 hashes and names is identical (`diff` exited 0).
- **It answers from another machine.** `curl` from the development machine: HTTP 200, 1,495 bytes.
- **A real lesson plays.** A browser opened the course page, opened "Slopes & Lines", pressed Enter to continue past the first page (an interactive lab with two draggable points), pressed 3 to choose an answer on the second page ("A line has slope 3/4. What is the slope of a line perpendicular to it?") and Enter to check it. At 1440 by 900 and at 390 by 844 the page then showed "Continue" and "Why?", with 0 page errors in each run.
- **How the lesson is drawn.** Looked at with the seeing tool at about 09:40 Eastern (DECISIONS N26 says why not earlier), on screenshots of the same page of the same build, taken by script at the same two sizes. Before the answer is checked, at 1440 by 900: the question, the graph, the four options and the footer are all drawn, and nothing is cut off (proof line 6988). At 390 by 844: the graph and the footer are drawn, and the fourth option sits under the footer until the page is scrolled. In a screenshot taken with the page scrolled to its end, all four options are clear of the footer (both pictures in one call, proof line 1742). The page scrolls by 110 pixels, measured in the browser. After the answer is checked the footer shows "Why?" and "Continue" at both sizes (both pictures in one call, proof line 9685). That call also reported a flaw in the original itself: each of the two lines on the graph runs through the start of its own label. A second call, on an enlarged cut of the desk screenshot, agreed (proof line 5903). It was not measured.
- **The owner has the link.** It was sent in the working conversation on 2026-12-05 at about 04:40 Eastern, with what to look at.
- **Not checked.** Whether the owner's own devices can reach the address, and whether the owner has opened it. Sign-in (the build has no account key, so it runs signed out and progress stays in that browser). Sound. Dark mode. A real phone, as opposed to a phone-sized browser window. The drawing space and the video walkthroughs. The page header: a look at an enlarged cut of the desk screenshot showed a green badge with a separate comma-shaped mark under it (proof line 2008). It is probably the small Sema and its tail, and that was not confirmed.

## M0 evidence

Done on 2026-12-04.

- **New branch.** `git ls-remote --heads origin next` returns `eb8d86022c27327f622eb93d866711a43315e5cb refs/heads/next`, the commit of the tag `baseline-original`.
- **The original builds.** In a checkout of `next`, `npm ci` and `npm run build` finished without errors ("built in 13.25s"), and the built app answers at a local preview address with HTTP 200.
- **The abandoned attempt is removed.** Pull request #60 is closed without merging. Ten remote branches were deleted: `docs/v1-roadmap`, `docs/v1-s0-done`, `feat/v1-s0-ground-truth`, `feat/v1-s0-monorepo`, `feat/v1-s05-contracts`, `feat/v1-s05-diagnostics`, `feat/v1-s05-lesson`, `feat/v1-s05-runtime`, `fix/parity-moved-layout` and `test/journal-real-crash`. Nine local checkouts of that attempt were deleted. A git bundle of the work is kept on the owner's machine.
- **Left in place on purpose.** `main` still contains the parts of that attempt that were merged before the restart (pull requests #50 to #59), because the live sites deploy from `main`. They go away when `next` replaces `main`.
- **The plan is in place.** This folder.
