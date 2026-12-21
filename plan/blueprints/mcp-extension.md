# Blueprint: the Syntax MCP as an extension

Status: draft for council (BASE, 2026-12-21). Replaces `mcp.md` once approved; `mcp.md` stays as the record of what it replaces.
Research with sources: `../syntax-next-planning/research/mcp-extension/notes.md` (spec, Mobbin, T3 Code, Excalidraw, our MCP audit, the two Java courses) and `research/create-mcp/6-mobbin-lessons.md` (ORCH).
Builds on decisions N81, N130, N162, N163 and the owner's reset message of 2026-12-21.

## 1. What it is for

Any AI (Claude, ChatGPT, a small model) connected to a person's Syntax account makes courses as good as Claude's best, with no understanding needed from the person or the model. The model is steered by a few sharp tools, skills it reads before it acts, and answers that tell it what to do next. The person watches each course arrive in a card in the chat, plays it, fixes a word by pressing it, and publishes.

Not for: being a second copy of Syntax, holding data, or changing anything only a person may change (unpublishing, removing a course, disconnecting an AI).

### The three people

- **Learner:** gets courses that teach in their own words, one idea then a task, every wrong answer explained.
- **Author (the person in the chat):** says what they want; sees it made; changes words on the page; asks the AI for more; publishes. They never read a tool name, a schema or a log.
- **Builder:** one package, `packages/mcp`, that runs and is tested alone, with every word that steers a model in text files.

## 2. The decisions

**D1. The MCP is its own program in `packages/mcp`, a client of the course server's actions and nothing else.** It runs as its own process beside the course server and reaches it only by calling actions over HTTP with the person's own token. It imports `@syntax-platform/course` (actions, kinds, skills) and never `server/` or `src/`. The server and the app never import it. A test fails on any import across that line. So a crash, a leak or a bad deploy of the MCP cannot reach the app, the API or the database; at worst `/mcp` is down and Create says so. Its tests and evals start the real course server on an in-memory database and talk to it over HTTP, so "run it alone" means exactly what production does.
Rejected: keeping it inside the server behind a package boundary (one process: a fault in the MCP takes the server down, and internals stay one import away; that is how `mcp.ts` came to read `readRun` and `setRun`); a fake in-memory door for tests (a second implementation of every action to keep in step).

**D2. It is stateless.** The MCP spec of 2026-07-28 removed sessions and the `initialize` handshake. Our "one MCP session is one run" goes. Handles the model already passes (`courseId`, `baseVersion`) carry all state. Presence ("Connected", "last call 2 minutes ago") moves into the course server's door, where every call from a connection arrives, so it is counted once whatever calls. `undo_run` goes (it stood on sessions); `undo_change` with a version covers "take back everything you did". The server moves to `@modelcontextprotocol/server` v2 (Apache-2.0, the 2026-07-28 line) with its Hono adapter, which still serves 2025-era hosts.
Rejected: keeping sessions on SDK v1 (hosts are moving to stateless; claude.ai already opens a fresh session for most turns, so a session never meant a run).

**D3. Ten tools, named for what the person wants, each pointing at its skill.** Section 4. Fewer ideas: three read tools become one, three knowledge tools become one, three undo tools become one, `check_course` and `read_session` leave the model's list.

**D4. Skills are the steering, and the person can see them.** Four skills, Mobbin's pattern made for courses (section 5). The same files are served five ways: the skills extension, MCP prompts (so the person sees them and picks them in Claude, Claude Code and VS Code), the `read_skill` tool (for every host with neither), the plugin, and a page in Syntax's Create that lists them.
This reverses the old blueprint's "no prompts": prompts were rejected as words for the person to send. That is now the point: they are how the person sees and starts a skill.

**D5. Every answer is small and teaches the next step.** No answer echoes a course. Each ends with `Next:`, and a write's answer carries up to three teaching notes from the course core's checker ("Lesson 2: pages 3 and 4 both teach; put a question between them"). Budgets in section 7, enforced by refusals that say how to split.

**D6. One source; anything published elsewhere is generated.** Skills live once in `packages/course/skills/` (the `syntax-course` command uses them too). The plugin (skills, `mcp.json`, a manifest per host, `server.json` for the MCP registry) is generated from this repo. `syntax-platform/syntax-mcp` loses its copied server: it becomes the generated plugin, pushed only by a job from `next`, holding no server code (section 10).

**D7. Learner results reach the model, not the person's screen.** `read_course` shows where learners stop, which pages they get wrong first time and the wrong answer they pick most, once a course has learners. The `improve-a-course` step of `make-a-course` turns that into edits. Create stays simple. This needs a new server part, learner results, with its own blueprint and the full council (it is a saved-data format) (section 9).

**D8. We measure.** An eval harness after T3 Code's: Claude, a GPT model and a small model make courses from the same prompts against the real server; graded by the checker, by teaching rules, by tool-use rules and by size. A change to a tool, a skill or the instructions is kept only if the scores hold or rise (section 8).

## 3. Where the code lives

| Path | What and why |
|---|---|
| `packages/mcp/package.json` | `@syntax-platform/mcp`, private. Depends on `@syntax-platform/course`, `@modelcontextprotocol/server`, `@modelcontextprotocol/hono`, `@modelcontextprotocol/ext-apps` (server helpers), `hono`, `zod`. |
| `packages/mcp/src/main.ts` | The process: reads `SYNTAX_SERVER_URL`, `PORT`, `CARD_HTML`; starts `mcpApp()`. Nothing else. |
| `packages/mcp/src/http.ts` | `mcpApp(options): Hono`. Origin check, 8 MB limit, bearer required (401 with the course server's protected-resource metadata, which the server already publishes), then hands the request to the SDK. |
| `packages/mcp/src/server.ts` | `mcpServer(door: Door): McpServer`. Registers tools, card tools, prompts, resources, the skills extension and the card resource, in that order. |
| `packages/mcp/src/door.ts` | `Door`: `call<N extends ActionName>(name, input): Promise<Done<ActionAnswer<N>>>`, built per request from the bearer with the shared action client in `@syntax-platform/course/client` (the same client the app's `callAction` uses, moved there). |
| `packages/mcp/src/tools.ts` | The ten tools of section 4: name, title, annotations, input and output schemas, handler. Each handler calls actions and returns `answer()`. |
| `packages/mcp/src/cardTools.ts` | The four card-only tools of section 6. |
| `packages/mcp/src/answer.ts` | `answer({ said, next, notes?, data, card? })`: the text block (one line, notes, `Next:`), `structuredContent`, and `_meta.syntax` for the card. Enforces the answer budget. |
| `packages/mcp/src/card.ts` | `cardState(call, answers): CourseCard`: what the card draws for this call, built from action answers only. |
| `packages/mcp/src/skills.ts` | Serves the skills: `skills/list`, `skills/get`, `skill://` resources, one prompt per skill, `read_skill`. From the generated module, never from disk at run time. |
| `packages/mcp/src/instructions.ts` | `instructionsFor(client): string`: the instructions from `directions/instructions.md`, with the card lines only for a host that draws cards. |
| `packages/mcp/directions/instructions.md`, `tools.md` | Every word the model is shown that is not a skill. `tools.md` has one `## tool_name` section per tool. `npm run directions` turns them into `src/directions.gen.ts`; a test fails if it is stale. |
| `packages/mcp/card/` | The MCP App (the card), moved out of `src/site/create/aiWindow/`. It draws pages with `@syntax-platform/course-view` (planned in `mcp.md` N1xx) and imports nothing from `src/site/`. Its own blueprint, written from SEER-MCP's approved states (section 6). |
| `packages/mcp/plugin/` | Templates for the plugin manifests. `npm run plugin` writes `packages/mcp/dist/plugin/`. |
| `packages/mcp/test/` | The MCP over real HTTP against the real course server on PGlite in memory. |
| `packages/mcp/evals/` | The eval harness (section 8). |
| `packages/course/skills/` | The four skills (section 5), with generated per-kind reference files. |
| `packages/course/src/client.ts` | The action client, moved from `src/site/core/server.ts` so the app and the MCP call actions one way. |

Order inside `tools.ts`: the shared input pieces (`CourseId`, `BaseVersion`), then the tools in the order of section 4, then `TOOLS` (a fixed, ordered list: hosts cache it and prompt caches hit).

## 4. The tools

Each description is one or two sentences: what it does, when to use it, the skill to read first. Words in `directions/tools.md`; here the intent. Titles are what the person sees in the chat.

| Tool | Title | Does | Annotations | Replaces |
|---|---|---|---|---|
| `read_skill` | Read a Skill | Gives a Syntax skill or one of its files. "If Syntax's skills are not loaded, call `read_skill` with `start-here` before anything else." | read-only | `guide`, `list_kinds`, `read_kind` |
| `list_courses` | Your Courses | The person's courses: name, lessons, pages, status, last change. | read-only | same |
| `read_course` | Read a Course | With `courseId`: the outline (lessons, pages one line each, problems, teaching notes, learner results when there are any). With `lessonId` too: that lesson whole. Never the whole course. | read-only | `read_course`, `read_outline`, `read_lesson`, `read_session` |
| `create_course` | Make a Course | A new course from a name, a one-line goal, the outline of every lesson planned, and the first lessons written (at most 3). Read `make-a-course` and `write-pages` first. | not read-only, not destructive | `create_course`, `check_course` |
| `edit_course` | Change a Course | Checked edits, all or none: write the next lessons, rewrite a page, move, rename, describe. At most 3 lessons written per call. Read `write-pages` first. | not read-only, not destructive (every version is kept) | `edit_course` |
| `undo_change` | Undo | Takes back the latest change, or returns the course to a version. | not read-only, not destructive | `undo`, `redo`, `undo_run` |
| `show_course` | Show a Course | Shows a course in the card without changing it; with no `courseId`, the person's courses. Opened by the person too (entrypoints `thread` and `global`). | read-only | new |
| `publish_course` | Publish | Publishes for everyone, only after the person allowed it in the card or confirms it now. Read `make-a-course` step 7 first. | open-world, idempotent | same |
| `read_account` | Your Account | Who is signed in, the name shown on published courses, course counts, the AIs connected, and the settings this tool set can change. | read-only | new |
| `edit_settings` | Change Settings | Changes a setting the account holds: the shown name, who can open a course by its link. | not read-only | new |

Inputs, briefly:
- `read_skill { name, file? }`; `name` is an enum of the skills.
- `create_course { name, goal, plan: [{ lesson, idea }], lessons: Lesson[] }`. The plan is every lesson the course will have, one line each; `lessons` writes the first ones. The outline is visible in the card at once, the rest "planned".
- `edit_course { courseId, baseVersion, summary, edits: Edit[] }`; edits are the course core's ops, unchanged.
- `undo_change { courseId, toVersion? }`.
- `show_course { courseId?, lessonId? }`.
- `publish_course { courseId, shownName? }`.
- `edit_settings { shownName? } | { courseId, linkOpens: "only-you" | "anyone-with-the-link" }`.

Edge cases the tools own:
- **Stale `baseVersion`.** The edit action makes the edit anyway when none of its pages changed since that version, and says so ("The person changed page 2.3 since version 5; your edits touched other pages and are saved as version 7"). Only a real overlap is refused, with the person's new words in the refusal so no second read is needed. This is a change to the server's edit action, made in the course core's version history.
- **Too big.** A call over 24 KB, or writing more than 3 lessons, is refused before anything is checked: "Send at most 3 lessons per call. Write lessons 1 to 3 now, then the next with edit_course." Same refusal shape every time.
- **The person changed words in the card.** The card tells the model through `ui/update-model-context`; the next answer also says it. The model never overwrites the person's words.
- **A host with no card.** `show_course` answers with the outline as text and a link to open it in Syntax.
- **Publish with no permission.** In a host that supports elicitation, `publish_course` answers `input_required` with a one-field form ("Publish "Java Basics" for everyone, shown as Sam?") and the person's yes is the permission. Otherwise it refuses with the exact words to tell the person: "Press Publish under the course in the chat, or in Syntax Create."

Instructions (whole, under 1 KB, one line each, every line kept only while an eval needs it):
1. Read the `start-here` skill before your first Syntax call (`read_skill` if your host did not load it).
2. A course starts small: an outline and three lessons. The person decides what comes next.
3. Read `write-pages` before every `create_course` or `edit_course`.
4. Every answer ends with `Next:`. Do it.
5. Never write over the person's own words.
6. (Card hosts) The course shows in the card under your message; do not paste it into the chat.

## 5. The skills

Skills live in `packages/course/skills/<name>/`. Each has `SKILL.md` and, where it needs them, `references/` read in full at the step that names them (Mobbin's rule). The words are written by trying them: Claude and a small model use each skill on real requests in the eval harness, and Anthropic's `skill-creator` method and SEER-COURSE's findings shape them. Here are their jobs and the rules they must carry.

| Skill | The person sees it as | Job |
|---|---|---|
| `start-here` | Start Here | Read first. What Syntax can make and cannot. Routing to the other skills. Replies word for word for: not connected, not signed in, a refused call, out of scope, too broad ("all of W3Schools" becomes a first short course and a choice), a copy of someone's course. The menu "What you can try:". Never name skills to the person. |
| `make-a-course` | Make a Course | The stepped workflow: 1 scope (who, what they can do at the end; from a source: teach in your own words with your own examples, never the source's text), 2 outline, 3 the first three lessons, 4 read the teaching notes and fix them, 5 show it and ask, 6 improve from learner results, 7 publish with permission. Each step reads its own reference file. |
| `write-pages` | Write Great Pages | Read before every write. Per page kind (generated from the course core's kinds so it never drifts): what a good one is, limits (words per teach page, choices per question, code lines), Don't/Do tables with examples written in the style of Claude's Java course against ChatGPT's (our own examples, not theirs), and how to fix each checker message. |
| `course-voice` | Course Voice | The words a learner reads: no dashes (scanned), invent nothing, short concrete sentences, one idea per page, no puffery, no sign-offs. Adapted from Mobbin's `plain-writing` (MIT), notice kept in `THIRD-PARTY-NOTICES.md` and in the file. |

Rules the skills must make every model follow (from the Java comparison):
- Teach one idea, then make the learner use it on the next page. Never two teach pages in a row.
- A teach page is short, with code in a figure, never in the words.
- Ask "what happens" over a small example with one real trap.
- Every wrong answer gets a hint that names the mistake; every question says why the answer is right.
- Choose the kind by what the learner must do: order, match, choose many, the graph, the keypad.
- Plain lesson names, no numbers. A lesson is 6 to 12 pages and ends with a task that combines.
- Start with an outline and three lessons; say what comes next; go on only when asked.
- Write in your own words and your own examples. Never copy a source's sentences or examples.

The course core's checker gains these as teaching notes (warnings, never refusals), so the answers relay them and the evals grade them: two teach pages in a row, a wrong choice with no hint, a question with no why, a teach page over 60 words, a lesson under 4 or over 14 pages, a lesson of 6 or more pages using one kind only.

## 6. The card (what this blueprint requires; drawn by SEER-MCP, designed in its own blueprint)

The owner's rules: the card never moves by itself (**Follow** is a button, off at first); there is no form (words change by pressing them on the page; bigger changes go through the AI); a designed state for each tool call; every version shown, not one final square; a mini player you can scroll and play; when done, a preview where the course can be done in full; pages arrive with a pixel-in animation; Publish and **Show Preview** work in every display mode, the side panel included.

What the MCP gives the card:
- Card tools, app-only (`visibility: ["app"]`), named so a reader knows only the card calls them: `card_save_words` (was `person_edit`; `page.set` without `kind`, `lesson.rename`, `course.rename`), `card_allow_publish`, `card_take_back`, `card_read_version` (one version's outline and touched pages, for the version strip).
- `_meta.syntax` on every write and on `show_course`: `{ call: { tool, summary, version }, course, outline, pages }`, where `pages` are only the pages this call touched (all of them for a course of 12 pages or fewer). The card keeps earlier versions it has seen.
- The resource declares `availableDisplayModes: ["inline", "fullscreen", "pip"]`.
- No deep links into Create. Show Preview plays inside the card and offers `ui/open-link` to the course in Syntax.
- Publish is the card's own pop-up, then `ui/message` (the N163 flow, kept whole from `4a118955`). Nothing in it navigates, so it works in a side panel.

Deleted from the card: auto-follow, the compact `PageWordsEditor` form, the old `PublishSheet`, the `urls.publish` and `urls.create` links, the edit key in local storage (its `saved.ts` entry stays listed, since a learner's browser may hold it).

## 7. Sizes

Measured today: tool list 7.9 KB, instructions 0.7 KB, the guide 4.7 KB, every kind read 10 KB. Claude's Java course sent 158 KB of writes; ChatGPT's sent 314 KB and its chat was cut off.

Budgets, each a test or a refusal:
- Tool list and instructions together under 6 KB.
- A skill file under 6 KB; a kind's reference under 1.5 KB.
- One write under 24 KB, at most 3 lessons; its answer under 1.5 KB.
- `read_course` outline under 4 KB for 10 lessons; a lesson under 12 KB.
- A first course (outline and three lessons) made in under 50 KB of MCP traffic in all, about 12,000 tokens, measured by the evals on every model.

## 8. The evals

`packages/mcp/evals/`, after T3 Code's `evals/mcp-tool-use` (MIT; method only, our code).
- **Cases**, JSON lines: a request ("Make a course from these notes on fractions", with a source file), prior turns, and what must hold. Kinds: `bad` (a real mistake seen, such as ChatGPT's 48-lesson create), `guard`, `control`.
- **Runner:** starts the course server on PGlite in memory and the MCP beside it, then drives a model through the real tools. Claude through the Messages API; a GPT model through an OpenAI-compatible endpoint; a small model (Haiku and a small open model). Each case at least 2 samples.
- **Graders:** the checker (no problems); the teaching notes (count, by rule); tool use (read the skill first, at most 3 lessons per call, no whole-course reads, batched edits); size (section 7); copying (no run of 8 or more words shared with the source); and a rubric judged by a strong model against the shape of Claude's Java course.
- **Rules:** `--baseline` and stop on regression. A change to `directions/`, a skill or a tool is merged with its before and after scores in the pull request. Cost is recorded per run.

## 9. Server work this depends on (each its own blueprint)

- **Actions for everything the MCP calls.** `read_account`, `set_shown_name`, `set_link_access` become actions (the routes exist and bypass `actions.ts`), and so do publish, unpublish, remove, restore, members and connections, so the app and the MCP both stand on the one list. Person-only actions stay person-only.
- **Presence in the door:** any call by a connection's token sets its `lastCallAt`.
- **The stale-edit rule** of section 4, in the edit action.
- **Teaching notes** in the course core's checker.
- **Learner results** (new, full council): what a learner's play sends (page reached, first-try right or wrong, the wrong choice id), kept per course version and page as counts only, shown only past 5 learners, read by a `read_results` action. Until it exists, `read_course` says "No learner results yet."
- **Settings on the account:** today only the shown name lives on the server; theme, sound and layout live in the browser. Moving any of them onto the account is a separate decision; `edit_settings` grows when it happens.

## 10. What gets deleted

- `server/src/mcp.ts`, the `/mcp` route in `server/src/app.ts`, `server/src/presence.ts`'s session counting, the per-session runs and their idle timers, the session cap.
- Tools: `list_kinds`, `read_kind`, `guide`, `check_course`, `read_outline`, `read_lesson`, `redo`, `undo_run`, `read_session` (from the MCP; the actions stay for the app and the command where they use them), and the names `person_edit`, `allow_publish`, `take_back`.
- `packages/course/directions/tools.md` and `instructions.md` (they move to `packages/mcp/directions/`); `DOES` in `actions.ts` becomes each action's own short line.
- `src/site/create/aiWindow/` (moves to `packages/mcp/card/`); the app's pretend-chat page moves with it as the package's dev host.
- The old skill's rule "at most one short page to read".
- `syntax-platform/syntax-mcp`'s server, core and `dist`. The repo becomes the generated plugin: skills, `mcp.json` with our `/mcp` address, manifests for Claude, Codex, Cursor and Gemini, `server.json`. ORCH decides whether to rename it `syntax-platform/skills`, as Mobbin did.
- `plan/blueprints/mcp.md` is marked replaced, pointing here.

## 11. What we take, and under which licence

| Source | Licence | Taken as |
|---|---|---|
| Mobbin skills (`mobbin/skills` 29833bd) | MIT | `plain-writing` adapted into `course-voice`, notice kept. The rest as ideas: the routing skill, skills read before each call, word-for-word replies, the plugin layout. |
| Mobbin's server | closed | Ideas only, from its public pages: few tools by family, small previews for the model. |
| T3 Code (`pingdotgg/t3code` 7fc5165c) | MIT | Ideas only: the eval method, instructions by host, a reason for every rule, terse descriptions, refusals that name the next call. Its code is built on Effect and does not fit. |
| Excalidraw MCP | MIT | Already adapted for the card (notice kept). Ideas: a read-first tool, results that hand the model a handle and its next steps. |
| `@modelcontextprotocol/server`, `/hono` | Apache-2.0 | Libraries. |
| `@modelcontextprotocol/ext-apps` | MIT | Library. |

## 12. Other ways, and why this one

1. **Keep today's MCP and rename tools.** Least work. Keeps sessions the spec removed, keeps the MCP inside the server, keeps the card inside the app. Fails D1, D2 and the owner's "built into the app".
2. **One tool per page kind** (`add_choice_page` and so on). Fewer fields per tool, but 15 or more tools and a new tool for every kind: worse for a small model, and kinds are extensions that change.
3. **One tool, `syntax(action, args)`.** Smallest list, but hosts show the person tool names and ask consent by annotations; one tool loses both.
4. **Mobbin's way with no card.** Simplest for us; drops the owner's most important screen.

This one has fewer ideas than today (10 tools against 15 the model sees, 1 undo, 1 read, 1 way to learn), each obvious, and a boundary a machine checks.

## 13. Against the original

The original app had no MCP; `tools/syntax-mcp` at `baseline-original` is a command-line author tool, now `syntax-course`. Nothing the owner tuned is touched: page kinds, checking and the lesson player are the course core's and do not change here.

## 14. How it is proved

- `packages/mcp/test/`: each tool over real HTTP against the real server; tool list and instructions under budget; every tool has a title, annotations and an output schema; card tools absent for a host without MCP Apps; import fences; refusals carry `Next:`; the stale-edit rule both ways; a 4-lesson create refused with the split message.
- The evals of section 8 at the first merge, scores in the pull request.
- The card: its own blueprint's proof, at 1440x900 and 390x844, light and dark, inline, side panel and full screen.

## 15. Not yet known

- Which hosts show MCP prompts and support elicitation today (Claude Code does both; claude.ai, ChatGPT and Gemini to try in the first trial).
- Mobbin's live tool schemas and answers: waiting on the owner's sign-in.
- Where the MCP process runs on Railway: a second service, or two processes in one. ORCH decides with the deploy.
