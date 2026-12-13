# The Create system: one build order

Written 2026-12-13 with [create-system.md](create-system.md), which says what is built and why. This file says in what order, as pull requests a builder can take one at a time. It merges four lists into one, with nothing twice:

| Old list | Where it was |
|---|---|
| Pull requests 1 to 11 | [mcp-data-layer.md](mcp-data-layer.md) |
| G1 to G8 and the trial | [agent-guide.md](agent-guide.md) section 10 |
| T1 to T8 | [course-cli.md](course-cli.md) section 8 |
| C1 to C14 (C15 and C16 are Google Classroom, not now) | [classes.md](classes.md) section 11 |

The "Was" column says which old step each one carries. When a step here is merged, its old step is done too.

## 1. How to read it

- **Lane** says who can work on it. Four builders can work at once, one per lane: **Core** (`packages/course`), **Server A** and **Server B** (`server/`), **Site** (`src/site/`). **Proof** is the orchestrator's, with a real AI. Two steps in the same lane go one after the other, because they touch the same files.
- **Needs** lists the steps that must be merged first. A step whose needs are merged can start, whatever its number.
- ★ marks the smallest end-to-end slice (section 3).
- **Screens** are other helpers' work. Section 5 lists the screens these steps wait for or feed, so nobody builds a screen here.
- **Every step ends with** the checks of its own package: in `server/`, `npm run typecheck` and `npm test`; in `packages/course`, `npm test`; when the site is touched, `npx tsc -b`, `npm test` and `npm run build` at the top. A step that adds a server table adds its migration in `server/drizzle/` in the same pull request. A refusal always says what to do instead, in plain words.

## 2. The order

### Wave A: safe ground. Start today, all in parallel

| # | Lane | Step | Was | Needs | Check |
|---|---|---|---|---|---|
| 1 ★ | Server B | **Publishing is a person's press.** `POST /api/courses/:id/publish` refuses any caller whose token is an AI or command line connection (403: "Only the person can publish. Ask them to press Publish in Syntax."), and so does every later publish or send route | new | | HTTP test: a connection token for the course's owner gets 403 and the course has no published copy; the owner's own sign-in token publishes |
| 2 ★ | Core | **One `page.move`, and a guard** | mcp 1 | | As mcp-data-layer PR 1 |
| 3 | Core | **`course.set`** for colour, picture, subject, author, level size | mcp 2 | 2 | As mcp-data-layer PR 2 |
| 4 ★ | Core | **Every problem has a `code` and a `fix`** | G1, T2 | | Every check in the core has a code; codes are unique (a test lists them); a fixture breaks each one and reads its fix |
| 5 | Server A | **The server works out keypad and tiles answers** | mcp 3 | | As mcp-data-layer PR 3 |
| 6 | Server A | **A repeated request changes nothing twice** (`requestId`) | mcp 5 | 5 | As mcp-data-layer PR 5 |
| 7 | Site | **A clash never gets stuck:** your version is kept as a copy | mcp 9 | | As mcp-data-layer PR 9 |

### Wave B: the slice ★

| # | Lane | Step | Was | Needs | Check |
|---|---|---|---|---|---|
| 8 ★ | Server B | **Runs across documents, and undo stays with its maker.** New table `runs` (`id`, `user_id`, `connection_id`, `ai_name`, `job`, `status`, `line`, `started_at`, `ended_at`). Changes gain `connection_id`. `course_runs` rows are copied into `runs` and the table is dropped in the same migration; `GET /api/courses/:id/runs` reads `runs` joined with that course's changes. A person's plain Undo picks only changes with no connection; an AI's picks only its own connection's. `POST /api/runs/:id/undo` undoes the run, newest first, all or nothing per document, and moves documents the run created to Removed | mcp 4, widened | 1 | HTTP tests: the AI edits, the person edits, each undo takes back only its own. A run over two courses is undone in one call. A course whose part was changed by the person after the run is left as it is and named in the reply; the other is undone. A course the run made is Removed and can be put back |
| 9 | Server A | **One short id per owner** | mcp 6 | 6 | As mcp-data-layer PR 6 |
| 10 | Server A | **A reference an AI can write from, and a whole-course check** | mcp 7 | 9 | As mcp-data-layer PR 7 |
| 11 ★ | Server A | **An outline, and one lesson, to read** | mcp 8 | 10 | As mcp-data-layer PR 8 |
| 12 ★ | Server B | **Releases, maker names and the public check.** Table `releases` (`doc_type`, `doc_id`, `number`, `version`, `document`, `note`, `published_at`, `published_by`), primary key on the first three. Publish makes the next number and sets `listed`. `publishedVersion` and `publishedDocument` stay, written from the newest release. `GET /api/published/course/:id` and `/:id/:number`. Table `makers` (`user_id`, `display_name`), person-only routes to read and set it; Publish refuses with no name. `publicCheck(doc)` in the core (create-system 7.4) runs on every publish. Daily publish limit (7.3) | new | 8 | HTTP tests: two publishes make releases 1 and 2, release 1 reads back unchanged after more edits; no maker name gives 409 with the fix; an email in a page is refused at publish with its place; the 21st publish in a day gets 429 |
| 13 ★ | Core | **The class document.** `ClassDoc`, its checker, the class ops of create-system 5.2 with exact undo, references (`syntax:`, `course:<id>`, `course:<id>@<n>`) parsed and checked for form, and `compareReleases(a, b)` saying what is new, changed and outdated, and whether it is a small fix | C1, amended | 4 | One test per problem, each with its code and fix. Every op then its undo gives the same bytes. Wording only is a small fix; a page, answer, date or piece of work is not |
| 14 ★ | Core | **The guide, version 1.** `nextStep(job, docs, record)` and the record, with the jobs `make-course` (brief, outline, lessons, look, publish) and `make-class` (brief, courses, work, look, publish), a job inside a job, `next.ask`, and the status line from `job.now`. The checker gains a draft stage (`checkCourse(doc, { stage: 'draft' })`): an empty lesson is a warning in a draft and a problem at publish; everything else is the same, and the site keeps the publish stage | G2, part of G8 | 4, 13 | For every step, documents stopped there give that step. Editing a lesson that was done makes it owed again. A make-class run with a make-course inside finishes the course first |
| 15 ★ | Server B | **One code path for documents.** Move what `courses.ts` does (queue, check, apply, undo, redo, runs, releases, announce) into `server/src/docs/`, given a document type (its tables, checker and ops). Courses use it. No change in behaviour | new | 8, 12 | Every existing server test passes unchanged. Nothing in the HTTP answers changes (a test compares them before and after) |
| 16 ★ | Server B | **Classes on that path.** Tables `classes` and `class_changes` with the same columns as the course ones, `/api/classes/...` routes matching the course routes, class releases, `GET /api/published/class/:id`. Course and class drafts are checked at the draft stage. Publishing a class releases, in the same press, each of the maker's own courses it uses that was never released or has changed since, and pins their references; all or nothing | C9 without posts | 13, 15 | The course HTTP tests run again for classes through a shared table of cases. A class with a new course publishes both, and one failing course publishes neither |
| 17 ★ | Site | **The Allow screen.** `#/connect` reads the request from the address, shows the app's name (`GET /api/connect/app`), **Allow** and **Not Now**, and sends `POST /api/connect`. Not signed in: sign in first, then back here. Your AIs list in Profile's Account tab (`GET` and `DELETE /api/connections`) | server README, owed | | Browser test against a local server: an OAuth client registers, Allow sends the browser back with a code, the code becomes a token. Not Now returns with the error the spec asks for. Look at it in both browsers, light and dark, desk and phone |
| 18 ★ | Server A | **The guide over HTTP.** Table `guide_records`. `POST /api/guide/<tool>` for the twelve tools, each calling the core's guide and the document functions, returning the reply of create-system 5.1. The run's line is set from `job.now` | G7 | 11, 14, 16 | A scripted run over HTTP makes a two-lesson course and a class that uses it, ending at "ask to publish", and every reply has `next` |
| 19 ★ | Server A | **The MCP door.** `/mcp` on the same server over the streamable HTTP transport, with the official MCP library for TypeScript and the existing OAuth (the protected-resource metadata names `/mcp`). The twelve tools, their descriptions built from the core's declarations. One run per MCP session and job. Per-connection limits | mcp 11, amended | 17, 18 | An in-process test with the library's client connects with a test token, lists twelve tools with unique names, makes a course and a class, undoes the run, and finds nothing left but Removed |
| 20 ★ | Site | **Publish in Syntax Create (plain).** `#/create/publish/<type>/<id>`: what will be published, the readiness list from `publishReadiness`, the maker name the first time, **Publish** and **Not Now**; after it, **Make It Private**. Built from the site's existing keys and rows; the screens lane restyles it later | part of C10 | 12, 16 | Browser test: a class with one new course publishes both in one press. A connection token cannot reach the button's route. Both browsers, light and dark, desk and phone |
| 21 ★ | Site | **Open a published class or course from a link, on any device, with no account.** `#/class/<id>` and `#/course/<id>` read the newest release, check it with the core, keep it on the device (`syntax.classes`, and the existing course records keyed by server id), and show a plain class page: name, Made By, work with dates, each course opening as today | part of C2 | 16 | Browser test with no sign-in: open the link, play the first lesson, reload, still there. A taken-down or private one says so in plain words |
| 22 ★ | Proof | **The slice, end to end.** Section 3 | mcp 10, the second device part | 19, 20, 21 | The recording, the transcript and the pictures in section 3 |

### Wave C: live and the chat card

| # | Lane | Step | Was | Needs | Check |
|---|---|---|---|---|---|
| 23 | Server B | **Runs and asking on the live channel.** `run` and `asked` messages in course and class rooms, a `class:<id>` room, and a `me` room per signed-in person | new | 16, 22 | Live tests: an AI's change in a run reaches a course room and the owner's `me` room with the run's line; a stranger's `me` room hears nothing |
| 24 | Site | **The watch page.** `#/create/watch/<run>` follows a run across documents; changes land on their page; Follow Claude; Publish shown when asked; Undo What Claude Did on the run's row | create.md PR 5, extended | 23, screens S3 and S4 | Browser test with a scripted AI: the page follows from a class into its new course and back. Typing in a box while the AI changes it keeps both. Offline, then online, catches up by version |
| 25 | Server A | **The chat card.** An MCP App page served by `/mcp`, drawn from the tool's reply, with its links as buttons; words with links where a chat app does not draw it | new | 19 | Each tool's reply renders a card in the MCP library's test host. Which chat apps draw it is recorded, by trying each |

### Wave D: the guide made good

| # | Lane | Step | Was | Needs | Check |
|---|---|---|---|---|---|
| 26 | Core | **Play:** every page of a lesson, right and wrong, through the real lesson engine, as a receipt | G3 | 14 | As agent-guide G3 |
| 27 | Core | **Solve:** questions without the key, then the answers compared, as a receipt. `publishReadiness` needs both receipts | G4, the `solve` part | 26 | A planted wrong key fails at its page; a course missing a receipt is not ready to publish |
| 28 | Core | **The command line tool on files.** `packages/cli` with the file commands (`new`, `check`, `work`, `apply`, `do`, `ops`, `kinds`, `schema`, `show`) and the guide commands, `--json` printing the reply of create-system 5.1 | T1, T3, G4 | 4, 14 | A scripted run makes a four-lesson course from nothing on files |
| 29 | Proof | **The trial.** One small model, three topics, with the guide and with only the schema and `check` | agent-guide section 11 | 22, 27, 28 | As agent-guide section 11. If the guide does not win, stop and rethink before wave E |
| 30 | Core | **The stuck ladder** and the size limit on `teach`, tuned from the trial | G5 | 29 | Rerun the topics that failed |
| 31 | Core | **Change a course:** `diffToOps` and the `change-course` job | G6, T4 | 29 | Diff then apply gives the same course. Changing one page owes checks for that lesson only |
| 32 | Core | **The command line tool with an account:** `login`, `logout`, `whoami`, `list`, `pull`, `push`, `history`, `undo`, `open`; `publish` opens the browser at the Publish screen; released on the package registry | T5, T6, T7, amended | 19, 31 | As course-cli T5 to T7. `syntax publish` never calls the publish route |

### Wave E: classes that work for real

| # | Lane | Step | Was | Needs | Check |
|---|---|---|---|---|---|
| 33 | Server B | **Posts.** `class_posts` with draft and sent; `post` makes a draft; Send is a person's press; a sent post reaches devices without an update. Daily limit | C9, the post part | 16 | A post from an AI is a draft until a person sends it; a connection token cannot send it; the 11th in a day gets 429 |
| 34 | Server B | **Schools and the check mark.** `schools`, `school_classes`, `official`, written only by accounts in `SYNTAX_ADMIN_USER_IDS`; read by everyone. The site's placeholder schools move here | C3 | 16 | A connection token and a normal account are refused. A document claiming to be official is not |
| 35 | Site | **Updates on the device:** the new release kept beside the old, checked, swapped in one step, every case of classes.md section 6 that the device decides | C2 rest, C7 logic | 21 | As classes.md C2 and C7: stopping the page halfway leaves the old class whole; progress is the same before and after; offline keeps the button |
| 36 | Core | **Make It Your Own:** the `copy` job, `copied_from`, "Based on ... by ...", and progress carried over by page | new | 18 | Copying Syntax's Orbits course keeps every finished lesson finished; a changed page asks again |
| 37 | Site | **Your own additions** to a class you follow, on the device and kept apart from updates | new | 35 | An update never touches them; they never leave the device unless signed in |
| 38 | Server B | **Send Update:** changes since the last release, compared and named; a small fix found by the comparison; the maker's own changed courses released and their pins moved in the same press | C10 rest | 16, 13 | Five edits and one Send give people one update. Wording-only changes are named Small Fix |
| 39 | Server A | **Before anything is public:** the community list, the add count (no list of who), Report a Problem, the owner's report page, Take Down, account deletion asking about published work | C11, new | 12, 16 | A taken-down class leaves a test device the next time it is online. The database has no list of who added a class |
| 40 | Core | **The class jobs, finished:** `change-class`, `copy` of a class, `post` in a job, a small model's run measured | G8, C12 | 29, 33, 36 | A small model makes a class with two courses from one sentence, and sends one update |
| 41 | Server A | **Your classes in your account** (`my_classes`), joined with the device on sign in | C13 | 35, 37 | As classes.md C13 |
| 42 | Site | **Past classes and the new school year** (the logic; screens restyle) | C8 | 34, 35 | As classes.md C8 |
| 43 | Server A | **Links to what only the person may change** in every reply that needs one (create-system section 8) | new | 19 | Asking the AI to change the maker name gives a link to that setting, and the route refuses the AI |
| 44 | Proof | **On a real host,** with the owner's yes: the slice again, then a friend's run from their own chat | mcp 10, rest | 39, 43, the owner | A course made in ChatGPT or Claude from a stranger's account reaches a second device on the public address |

## 3. The smallest end-to-end slice

**What it proves:** a real AI makes a small class with one new course, a person publishes it in Syntax, and a second device with nobody signed in opens the class and plays a lesson.

**What it needs:** steps 1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21. With four builders, Server A (5, 6, 9, 10, 11) and Server B (1, 8, 12, 15, 16) run side by side, five each, then 18, 19 and the proof. About eight pull requests in a row; Core (4, 13, 14) and Site (17, 20, 21) run beside them.

**Where:** the course server on the review machine, reached over https at the preview host's address, and a website build there with `VITE_SYNTAX_SERVER_URL` and `VITE_SYNTAX_CONNECT_URL` set. If the chat app cannot reach that address from the internet, the AI is Claude's command line app on the orchestrator's machine, connected to `/mcp` over HTTP with the same sign-in. Both are a real AI using the real door.

**The run:**

1. A test account (16+) signs in on browser profile A.
2. The AI is connected: the Allow screen, then tokens.
3. One message to the AI: "Make a class called Slopes 9 for grade 9 with one short course on rise over run, two lessons, and an assignment due Friday."
4. The AI follows `next` from `start` to "ask to publish", and asks.
5. On profile A, the person opens **Open and Press Publish**, sets a maker name, and presses Publish.
6. Browser profile B, signed out, a different window size, opens the class link. It shows Slopes 9, Made By, the assignment with its date, and the course. It plays lesson 1 to the end.
7. The AI is asked to undo its session on a second class it makes in the same chat, and that class goes to Removed.

**Kept as proof, in `plan/`:** the whole chat transcript, the server's log lines for the run, a picture from each browser profile at each of steps 5 and 6, and the time it took. Any step a person had to help with is written down as a problem, not hidden.

**Not in the slice:** live watching, the chat card, play and solve, posts, updates, schools, the check mark. They come right after it (waves C to E).

## 4. The first five steps a builder can start today

None of them needs anything else. Each is one pull request into `next`.

### Step 1: publishing is a person's press (Server B)

- In `server/src/app.ts`, the publish route uses the existing `personOnly` check after `gate(c, 'owner')`. Write the refusal as: "Only the person can publish. Ask them to press Publish in Syntax."
- Log `course.publish_refused` with the course id and the caller's kind.
- In `server/test/http.test.ts`: connect an AI as the course's owner (the helper the connection test already uses), call publish with its token, expect 403 and `publishedVersion` still null. Then publish with the owner's own sign-in token, expect 200.
- Update the route table in `server/README.md`: Publish is "owner, signed in on Syntax, never a connection".

### Step 2: one `page.move`, and a guard (Core)

Exactly as mcp-data-layer.md pull request 1: remove the second `page.move` from `OPS` in `packages/course/src/ops.ts`, put `before` in `PAGE_KEYS` in schema order, and add a test that `listOps()` names are unique and that `page.set` with `before`, then its undo, gives byte-identical JSON.

### Step 4: every problem has a `code` and a `fix` (Core)

- `Problem` and `Warning` in `packages/course/src/check.ts` gain `code` (stable, kebab-case, like `choose-one-answer-not-an-option`) and `fix` (what to write instead, as words).
- Every check in `check.ts`, `kinds.ts`, `kinds/*` and `parts/*` gets its code. Problems from the schema get a code from the issue kind and path (`shape-<issue code>`).
- A test collects every code the core can make (from a table each module exports) and fails on a duplicate. A fixture breaks one thing per code and checks the code and fix come back.
- The server's 422 already passes problems through; check one HTTP test reads `code`.
- Needs no other step; it touches different files from step 2. If both are open at once, the second to merge rebases.

### Step 5: the server works out keypad and tiles answers (Server A)

Exactly as mcp-data-layer.md pull request 3. Read `src/site/create/message/workGate.ts` first and share code rather than write it twice.

### Step 17: the Allow screen (Site)

- A route `#/connect` in the site, reading `client_id`, `redirect_uri`, `state`, `code_challenge`, `code_challenge_method` and `scope` from the address the server sends (`server/src/oauth.ts`, `approve`).
- It shows "Let <app name> work on your courses and classes?", one line ("It can make and change things you own. Only you can publish."), and two keys, **Allow** and **Not Now**. The app name comes from `GET /api/connect/app?client_id=`.
- Not signed in: the site's Sign In window, then back to the same address.
- Allow or Not Now sends `POST /api/connect` with the same values and `allow`, then sends the browser to the `redirect` it gets back.
- Your AIs: a list in Profile's Account tab (name, when allowed, last used, **Disconnect**), from `GET /api/connections` and `DELETE /api/connections/:id`. If Profile's new tabs are not merged yet, it goes where the account rows are today and moves with them.
- Check as in the table above, in both browsers, light and dark, desk and phone.

## 5. Screens these steps wait for or feed

Built by the screens helpers, never here. Each row says which system step it needs.

| Screen | From | Needs |
|---|---|---|
| S1. The Create button and Create in the phone menu | screens/create.md PR 1 and 2 (trial branch) | nothing |
| S2. Create opens Syntax Create once an AI is connected, the pop-up before | screens/create.md | 17 |
| S3. Your Courses, a course, Connected AIs, Course Components, on real data | screens/create.md PR 3 | 11, 16 |
| S4. Edit, saving through the server | screens/create.md PR 4 | 15 |
| S5. Publish restyled, and Make a Class by hand (pick courses, type work and dates) | classes.md C10 | 20, 16 |
| S6. Home and Classes, the pop-up, a class with Next Up, its tiles, Finished and News | classes.md C4, C5, C6 | 21 for real data |
| S7. The Update button and every message | classes.md C7 | 35 |
| S8. Past Classes and Pick New Classes | classes.md C8 | 42 |
| S9. Profile's Classes tab | profile.md | 41 for signed-in data |
| S10. Report a Problem, and the owner's report page | create-system 7.6 | 39 |

## 6. Not in this order

Google Classroom (C15, C16), the school sign-in (C14), the full course editor, comments or members screens, several makers on one class, mods, a device-code sign-in. See [create-system.md](create-system.md) section 10.
