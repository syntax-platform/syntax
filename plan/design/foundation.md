# The foundation: one course system, Canvas remade on it

The owner's word on 2026-12-11 (the message is kept in the private planning folder):
- the foundation first: Canvas, the CLI and the course data primitives;
- understand Doop first (see `plan/research/doop-system.md`);
- reorganise the codebase so it can serve users when hosted, with good logs;
- Canvas is remade, with much removed and much added. You watch the AI change a course live, courses get their own renderer inside Canvas's frames, each page can be published, and every course has its own people;
- the course and its player are redesigned from scratch;
- the MCP is a separate, larger system for later, and it is not Canvas's MCP. The AI button in Syntax gets its window now, as interface only.

N60 records the decisions below.

## 1. The course core is the only way a course changes

`@syntax-platform/course` (repository `syntax-course`) owns:
- the document (`.syntax`);
- the page kinds, each with its schema, checks and worked example;
- the operations.

Every change anywhere is a checked operation from the core: in Syntax, in Canvas (by a person or its AI), from the CLI, and later from the MCP. Applying an operation is pure: document in, document out. It returns the operation that undoes it, or a plain refusal that names the field. Nothing writes a course except through the operations.

New in the core:
- **The page renderer** (`@syntax-platform/course/render`). It draws one page from its JSON, in "learn" mode (Syntax's player) or "author" mode (Canvas's frames, previews and screenshots). One renderer means Canvas shows exactly what a learner will see.
- **Course releases.** A release is an immutable, numbered snapshot of the published pages. A learner's progress names the release it was made on.

## 2. In Canvas, a course is a canvas and a page is a frame

| Doop | Syntax Canvas |
|---|---|
| canvas | course (a new `kind = 'course'`; course fields such as subject and description in a `course` jsonb) |
| page | lesson (the canvas's ordered `pages` list is the lesson order) |
| frame | course page. The frame's HTML is a small fixed document: the renderer's script plus the page's JSON in `<script type="application/json">`, with `<` escaped. Page order within a lesson is the frames' order in their row, which Canvas lays out itself. |
| frame versions | page history, unchanged |
| approval | publish state per page (draft or published) |
| canvas members, roles, workspaces | the people on a course: owner, editors, reviewers (comment), viewers. Learners need no Canvas account. |
| resident agent, model accounts | the AI that edits a course live, in Canvas |

Why the JSON goes inside the frame's HTML: every Doop mechanism keeps working untouched. That covers live broadcast, versions, restore, thumbnails, screenshots, comments, roles and undo. The cost is a fixed wrapper and escaping, which the core's serializer owns and tests.

The rules:
- **Course frames change only through the core's operations.** Canvas's server reads the page JSON, applies the operation with the core, writes the frame and broadcasts. Doop's raw HTML tools refuse a course frame with "Change a course page with its operations", logged.
- **Release.** Publishing a course writes a release from its published pages. Syntax adds a course from a release address and learns of newer releases.

## 3. Canvas: what goes, what is reworked, what stays, what is new

Each Doop feature is judged by the people Canvas is for: course authors (many of them new to this, working with an AI) and the learners who see the result. A feature that can serve them once it is reshaped is reworked, not removed. Only what has no use for them goes (N61). Every kept or reworked screen is also restyled to Syntax.

Removed, each in small PRs with their tests:
- the iOS, Android and desktop apps, the VS Code and Chrome extensions, and the Cursor and ChatGPT plugin packages (done, syntax-canvas #17);
- the web code that talks to a desktop shell (the app menu, the update card, shell sign-in);
- Slack, Linear, GitHub repo cards, outbound webhooks, automations, Storybook import, design sync (`/ingest`), live activities, Gemini cloud runs, webpage import. Stripe billing waits for hosting.

Reworked for courses (kept now, reshaped in F3 or later):
- clickable prototypes: links and triggers between frames become how a lesson moves between its pages, with branches and interactions;
- components and libraries: reusable course parts an author drops into a page;
- design tokens, themes and font upload: a course's own look;
- image and icon search: pictures for course pages;
- PDF export: a printable lesson or worksheet;
- guidelines and skills: the course's style guide and authoring instructions the AI follows;
- the CLI: the author's command line for courses.

To decide when their area comes up (kept until then): guides, layer export, custom agents, decisions and memory, and the local agent runners.

Kept:
- auth (Clerk on both, N59);
- the canvas, page, frame and version model;
- the WebSocket room, presence and cursors;
- the store and its journal;
- comments, roles, members and workspaces;
- assets (course images);
- the resident agent and model accounts;
- the admin page, trimmed.

New:
- course frames and their operations (section 2);
- a course-first shell. Its lessons and pages sit on the left. The stage holds the page frames as phone-sized windows drawn by the renderer. On the right sit the page's fields (made from the kind's schema) and the AI conversation;
- Publish per page and per course;
- the people on a course.

## 4. Syntax

- **Reorganised by what a person does,** not by kind of file:
  - `app/` (frame, routes);
  - `core/` (log, auth, sync, storage);
  - `courses/` (Library, course page, player, all on the core);
  - `ui/` (kit);
  - `sema/`;
  - `profile/`;
  - `account/`.

  One move per PR, nothing else changed in it.
- **Logs:** one structured logger with event names, levels and fields; a ring buffer; Copy Logs; the same event shape on Canvas's server (JSON lines with a request id).
- **The AI window:** the AI button opens a Syntax window with Claude, ChatGPT and Gemini, each with plain steps. For now it is interface only, saying that connecting arrives with the MCP.
- **The player and the course experience** are designed again from the screens first, under milestone 6.

## 5. The CLI

`syntax-course` keeps:
- `new`, `check`, `apply` and `ops` on files;
- `kinds` and `schema` for an AI to read.

The same operations later reach a hosted course through the separate MCP and service. The CLI does not talk to Canvas.

## Later: Canvas's weight and its slow tests

The owner asked on 2026-12-11 why Canvas's tests are so slow and so many. This is for much later, after F2 has removed whole areas.

What Canvas carries today (counted 2026-12-11 on `main` at #16):
- 568 test files with about 106,000 lines, against about 180,000 lines of app code (`src`, `server`, `shared`).
- 98 server test files. Each one starts a real server as a child process on a copied, migrated database. That start-up is most of the time.
- 67 browser test files, run in a real browser.
- 74 database migrations, replayed to build the test template.

Why: Doop tests every feature it ships, and it ships far more than Syntax needs (section 3). Most of these tests belong to areas F2 removes, and they go with them.

What to do then:
1. Measure after F2: the slowest 20 test files and the server's start-up time.
2. Share one server across the server tests where they do not need their own.
3. Collapse the 74 migrations into one fresh starting schema, since Syntax has no Doop data to carry.
4. Look for heavy code Syntax never runs: big dependencies, work done at start-up, and the store loading every canvas into memory.
5. Keep a fast check (unit, plus the course server tests) for every change, and the full run for CI.

## Order

1. **F1, prove the heart** (done 2026-12-11, syntax-canvas #16): a course canvas whose page frames are drawn by the core's renderer. An operation sent to Canvas's server changes a page, and every open browser shows it at once. This tests three risky assumptions: the renderer script loads inside the sandboxed frame, the escaping holds, and the update is live.
2. **F2, prune Canvas,** area by area, each PR leaving tests and the build passing. Only the Removed list goes; the Reworked list stays for F3 and later.
3. **F3, the course-first Canvas shell.**
4. **F4, the AI window in Syntax** (interface only).
5. **F5, reorganise Syntax and its logs.**
6. **F6, the course and player redesign:** screens first, then the renderer's page kinds.
