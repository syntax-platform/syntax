# Blueprint: the Syntax MCP as an extension

Status: revised after two council rounds, ready for ORCH (BASE, 2026-12-21; section 16). Replaces `mcp.md` once approved; `mcp.md` stays as the record of what it replaces.
Research with sources: `../syntax-next-planning/research/mcp-extension/notes.md` (spec, Mobbin, T3 Code, Excalidraw, our MCP audit, the two Java courses), and ORCH's `research/create-mcp/6-mobbin-lessons.md` and `7-paper-lessons.md` (private study; nothing of Paper's enters the repository). SEER-COURSE's draft skills: `origin/trial/seer-course` 2266eb3a.
Builds on decisions N81, N130, N162, N163 and the owner's reset message of 2026-12-21.

## 1. What it is for

Any AI (Claude, ChatGPT, a small model) connected to a person's Syntax account makes courses as good as Claude's best, with no understanding needed from the person or the model. The model is steered by a few sharp tools, skills it reads before it acts, and answers that tell it what to do next. The person watches each course arrive in a card in the chat, plays it, fixes a word by pressing it, and publishes.

Not for: being a second copy of Syntax, holding data, or doing what only a person may do in Syntax (removing a course, disconnecting an AI, unpublishing anything the card did not publish).

### The three people

- **Learner:** gets courses that teach in their own words, one idea then a task, every wrong answer explained.
- **Author (the person in the chat):** says what they want; sees it made, one lesson at a time; changes words on the page; asks the AI for more; publishes. They never read a tool name, an id, a schema or a log.
- **Builder:** one package, `packages/mcp`, read and tested on its own, with every word that steers a model in text files.

## 2. The decisions

**D1. The MCP is its own package, `packages/mcp`, standing on the course core and the server's actions only.** The course server mounts it at `/mcp` and hands it one function, `act(name, input, as)`: the server's door (`runAction`) bound to the signed-in caller. The package imports `@syntax-platform/course` and nothing from `server/` or `src/`; the server imports only its entry; the app never. A test fails on any other import across that line. The server loads it with a guarded dynamic import: if loading fails, the server starts without `/mcp`, logs it, and Create shows the AI as unavailable. What this protects, said exactly: the MCP cannot reach the database or server internals, and it cannot stop the server by throwing, because each request runs in its own error boundary and the server gains a process-level handler that logs a stray rejected promise instead of exiting. `/mcp` bodies are capped at 64 KB, so no request can stall the server checking a huge body. A loop written into the MCP could still stall the process; review and tests are the guard there, as for any server code.
Rejected: a separate process calling actions over HTTP. It needs token pass-through with an audience check, its own sign-in metadata, a second deploy, and a trusted back channel for the card that any holder of the AI's token could imitate.

**D2. It is stateless.** The MCP spec of 2026-07-28 removed sessions and the `initialize` handshake. "One MCP session is one run" goes. The handles the model already passes (`courseId`, `baseVersion`) carry all state. Presence moves into the door: a new `last_ai_call_at` on the connection, written only for calls the model makes (never the card's, never a tool list or a resource read). **Connected** means the person allowed this AI and has not removed it; **Active** means a model call in the last 3 minutes (the owner's Idle rule). The live room is told on each change, as today, and a restart reads the stored time. The package uses `@modelcontextprotocol/server` v2 (Apache-2.0, the 2026-07-28 line) with its Hono adapter, which still serves 2025-era hosts.
Rejected: SDK v1 sessions (claude.ai already opens a fresh session for most turns, so a session never meant a run); `last_used_at` (it is written on every token check, so the card being looked at would read as the AI working).

**D3. Eleven tools, named for what the person wants, each pointing at the one skill to read.** Section 4. Three read tools become one, three knowledge tools become one, three undo tools become one; `check_course` and `read_session` leave the model's list.

**D4. Skills are the steering, and the person can see them.** Three skills (section 5), from SEER-COURSE's drafts, served from one generated module three ways, one per kind of host: the skills extension (SEP-2640; Claude shows a server's skills this way), MCP prompts (the person sees and picks them in Claude Code and VS Code), and `read_skill` for a host with neither. About 40 lines in all. This reverses the old blueprint's "no prompts": they are how a person sees and starts a skill.

**D5. Every answer is small and teaches the next step.** No answer echoes a course. Every answer states the course and version and ends with a `Next:` line written word for word in `tools.md`, with one wording for a host that draws the card and one for a host that does not. A write's answer carries the course core's teaching notes (up to five, the worst first). Every refusal says what to send instead, carries the current version, and when a page's fields are wrong lists every faulty page and the kind's example once. Budgets in section 7.

**D6. One source; what is published elsewhere is generated.** The skills live once in `packages/course/skills/` (the `syntax-course` command uses them too). `syntax-platform/syntax-mcp` loses its copied server and becomes a plugin: the skills, `mcp.json` with our `/mcp` address, a Claude Code manifest, and `server.json` for the MCP registry. `npm run plugin` writes it from this repo with the skills' version in it; ORCH pushes it by hand with a release, never a job on its own. The server's instructions carry the current skills version, and `start-here` tells the model to read the current skills with `read_skill` when an installed copy is older.

**D7. Learner results reach the model, not the person's screen.** `read_course` shows where learners stop, which pages they get wrong first time and the wrong answer most chosen. The `make-a-course` skill's improve step turns that into edits. Create stays simple. This needs a learner-results part on the server with its own blueprint and the full council (a saved-data format). Until it exists, `read_course` says "No learner results yet."

**D8. We measure.** An eval harness after T3 Code's: Claude, Haiku and a GPT model make courses from the same prompts against the real server, graded by the checker, the teaching notes, tool-use rules, size and copying. A change to a tool, a skill or the instructions is kept only if the scores hold or rise (section 8).

**D9. The card is the person's hand, recorded as the card.** The card's three tools (section 6) are marked `visibility: ["app"]`; the MCP Apps spec makes hosts keep them out of the model's list, and they are listed and accepted only on requests whose capabilities declare MCP Apps. The server still cannot prove a press came from the card: the card calls through the host with the AI connection's token. So:
- Card calls get their own actor kind, `card` (the connection, pressed in the card), stored and shown as "in the card in Claude", never as a plain person.
- `card_take_back` can unpublish only a publication made through that connection's permission; anything else stays person-only in Syntax.
- Accepted risk, for all three tools: a host that breaks the visibility rule could let a model grant itself one publication, take back its own, or save words recorded as the card's. It is bounded (one course, one publication, 30 minutes, that connection), recorded, and undone in one press in Create.
Rejected: elicitation as the permission (in a stateless protocol the answer arrives as an argument the client writes, so a model can forge it); a Syntax confirm page opened from the card (it leaves the chat, the failure the owner named: "Publish doesn't work in the side panel").

**D10. The model works in small steps, and says what it is working on.** One lesson written per call, the rest planned (Paper's "one group per write", ORCH's notes). A write may name `working`: the planned lesson it writes next. Create and the card show "Claude is writing Lesson 4" on that lesson until a write fills it, the model clears it, or the connection goes Idle. It is the model's own claim, never a guess from timing.

**D11. After each lesson, the model reviews it before going on** (Paper's mandatory review checkpoints, ORCH's private study). It looks at the lesson (`see_page` once that tool exists, `read_course` with the lesson and its teaching notes until then), judges it on six named points, writes a one-line verdict, and makes targeted fixes. It never deletes a lesson to start again. The six points, in `make-a-course`'s review file: **Teach then do** (no two teach pages in a row), **Traps** (each question tests one real mistake), **Feedback** (every wrong answer names the mistake; every question says why), **Variety** (the kind fits what the learner does), **Words** (`course-voice`: short, own words, no slop), **Fit** (the code fits its figure, nothing cut off, a page fits a phone). Before `create_course`, the model posts its plan to the person in the chat, one line per lesson, as part of the work.

## 3. Where the code lives

| Path | What and why |
|---|---|
| `packages/mcp/package.json` | `@syntax-platform/mcp`, private. Depends on `@syntax-platform/course`, `@modelcontextprotocol/server`, `@modelcontextprotocol/hono`, `@modelcontextprotocol/ext-apps` (server helpers), `hono`, `zod`. |
| `packages/mcp/src/index.ts` | `mcpRoutes({ act, site, cardHtml }): Hono`, the one export the server mounts. Origin allowlist (kept from today), the 64 KB cap, then the SDK handler with a fresh `McpServer` per request. |
| `packages/mcp/src/act.ts` | The `Act` type: `<N extends ActionName>(name: N, input: ActionInput<N>, as: 'ai' \| 'card') => Promise<Done<ActionAnswer<N>>>`. Only `cardTools.ts` passes `'card'`; a test holds that. |
| `packages/mcp/src/tools.ts` | The tools of section 4: name, title, annotations, input and output schemas, handler. Handlers call `act` and return `answer()`. |
| `packages/mcp/src/cardTools.ts` | The three card tools of section 6. |
| `packages/mcp/src/answer.ts` | `answer({ said, course?, notes?, next, data, card? })`: the text block (one line, notes, `Next:`), `structuredContent`, and `_meta.syntax` for the card. Enforces the answer budget. |
| `packages/mcp/src/card.ts` | `cardState(tool, answers): CourseCard`, what the card draws for this call, built from action answers only. |
| `packages/mcp/src/skills.ts` | The skills extension, one prompt per skill, `read_skill`, from the course package's generated skills module. |
| `packages/mcp/directions/instructions.md`, `tools.md` | Every word the model is shown that is not a skill. `tools.md` has one `## tool_name` section per tool: description, then `Next:` lines per outcome and host. Read by the `npm run directions` generator, which also reads every skill's `references/*.md`; a test fails if the output is stale. |
| `packages/mcp/card/` | The card (MCP App), moved out of `src/site/create/aiWindow/`. It draws pages with `@syntax-platform/course-view` and imports nothing from `src/site/`. Its own blueprint, from SEER-MCP's approved states (section 6). |
| `packages/mcp/dev.ts` | The course server on an in-memory database with the MCP mounted, and the card's pretend chat, for a builder working on the MCP alone. |
| `packages/mcp/plugin/` | The plugin's manifest templates; `npm run plugin` writes `packages/mcp/dist/plugin/`. |
| `packages/mcp/test/` | The MCP over real HTTP on the real server, in memory. |
| `packages/mcp/evals/` | The eval harness (section 8). |
| `packages/course/skills/` | The three skills (section 5); per-kind reference files generated from the kinds. |

Order inside `tools.ts`: shared input pieces (`CourseId`, `BaseVersion`, `Lesson`), the tools in the order of section 4, then `TOOLS`, a fixed list in that order (hosts cache it and prompt caches hit).

## 4. The tools

Each description is one or two sentences: what it does, when to use it, the one skill to read first. Words in `directions/tools.md`; here the intent. Titles are what the person sees in the chat.

| Tool | Title | Does | Annotations | Replaces |
|---|---|---|---|---|
| `read_skill` | Read a Skill | A Syntax skill, or one of its files. "Call it with `start-here` unless that skill's text is already in this conversation." | read-only | `guide`, `list_kinds`, `read_kind` |
| `list_courses` | Your Courses | The person's courses: name, lessons, pages, status, last change. | read-only | same |
| `read_course` | Read a Course | With `courseId`: the outline (every lesson, planned or written, its pages one line each, problems, teaching notes, learner results, and where the person is looking when the card or Create has said). With `lessonId` too: that lesson whole. Never the whole course. | read-only | `read_course`, `read_outline`, `read_lesson`, `read_session` |
| `create_course` | Make a Course | A new course: name, goal, every lesson planned, the first one written. Read `make-a-course` first. | not read-only, not destructive | `create_course`, `check_course` |
| `edit_course` | Change a Course | Checked edits, all or none: write a planned lesson, rewrite a page, move, rename, describe. One lesson written per call. | not read-only, not destructive (every version is kept) | `edit_course` |
| `undo_change` | Undo | Takes back this AI's latest change, or all its changes since a version. Never anyone else's. | not read-only, not destructive | `undo`, `redo`, `undo_run` |
| `show_course` | Show a Course | Shows a course in the card without changing it; with no `courseId`, the person's courses. The person can open it too (entrypoints `thread` and `global`). | read-only | new |
| `publish_course` | Publish | Publishes for everyone, once the person allowed it in the card. | open-world, idempotent | same |
| `read_account` | Your Account | Who is signed in, the name shown on published courses, course counts, the AIs connected. | read-only | new |
| `edit_settings` | Change Settings | Changes a setting the account holds. Today: the name shown on published courses. | not read-only | new |
| `see_page` | See a Page | One page, or a lesson's pages, drawn as a picture exactly as a learner sees it on a phone, so the model checks its own work. Second step: needs the page-pictures part (section 9). | read-only | new |

Inputs:
- `read_skill { name, file? }`, both enums. `write-pages`' files are the page kinds (`kinds/choose-one` ...).
- `create_course { name, goal, lessons: [{ name, idea, pages? }], working? }`. Every entry becomes a real lesson with an id the server makes; only the first may have `pages`. No matching by position.
- `edit_course { courseId, baseVersion, summary, edits, working? }`. Edits are the course core's ops that the skills teach: `course.rename`, `course.describe`, `course.set` (with its closed sets, such as the colours, shown as enums), `lesson.add { name, idea, pages? }`, `lesson.write { lessonId, pages }` (fills or rewrites a lesson whole), `lesson.rename`, `lesson.move`, `lesson.remove`, `page.add`, `page.set`, `page.move`, `page.remove`. Not `course.replace` or `lesson.restore`. Ids may be left out of new pages; the server makes them and the answer names them. A page's `before` (a code figure, picture or text above the question) is part of every page and is shown in the schema.
- `undo_change { courseId, toVersion? }`.
- `show_course { courseId?, lessonId? }`.
- `publish_course { courseId }`. The shown name is set with `edit_settings`.
- `edit_settings { shownName }`.
- `see_page { courseId, lessonId, pageId? }`. A small picture per page, under 60 KB each, at most 6 per call.

`Next:` lines, word for word in `tools.md`, chosen by outcome and host. The ones that matter most:
- After `create_course`, card host: "Next: write the next planned lesson with edit_course lesson.write (lessonId 'while-loops'). After three lessons, stop and ask the person whether to go on. The course shows in the card below; do not paste it." No-card host: the same, then "Tell the person they can open it in Syntax."
- After a write when the person already asked for the whole course: "Next: write 'nested-loops' with edit_course. 4 planned lessons are left."
- After teaching notes: "Fix these once with edit_course, then go on." Notes after the second fix are shown, never asked about again.
- Publish refused for no permission, card host: "Next: tell the person: press Publish under the course in this chat." No-card host: "Next: tell the person to publish it in Syntax, in Create." Once permission arrives, the answer that carries it lists what is missing (description, subject, cover), the allowed subjects and colours, and the ops that set them.

Edge cases the tools own:
- **Too big.** Measured as the UTF-8 bytes of the call's arguments. A write over 24 KB, or writing more than one lesson, is refused before checking, naming each lesson and page with its size. A lesson too big for one call is written in parts: `lesson.write` with its first pages, then `page.add`. A single page has its own limit set by its kind, with its own message. Eval cases hold each.
- **Someone else changed the course since `baseVersion`.** Refused, with what changed (the person's new words, or the other AI's summary) and the current version, so the resend is one call. One rule, no merging.
- **The person is looking at something.** The card says which page with `ui/update-model-context`; `read_course` repeats it.
- **A host with no card.** `show_course` answers with the outline as text and a link to the course in Syntax.

Instructions (whole, under 1 KB; each line kept only while an eval needs it, and a comment beside it names that eval, as T3 Code does):
1. Read the `start-here` skill before your first Syntax call (`read_skill`, unless its text is already in this conversation). Skills version: {version}.
2. A course starts small: a plan, then one lesson at a time. After three, the person decides what comes next.
3. Never write over the person's own words.
4. Never show the person ids.

## 5. The skills

From SEER-COURSE's drafts (`trial/seer-course` 2266eb3a), in `packages/course/skills/<name>/`: `SKILL.md`, and `references/` read in full at the step that names them (Mobbin's rule). One chain: `start-here` says to read `make-a-course`; each step of `make-a-course` names the one file it needs, read once per conversation. The words are tried before they are kept: Claude and Haiku use each skill on real requests in the eval harness, following Anthropic's `skill-creator` method (Apache-2.0, as a method).

| Skill | The person sees | Job | Size |
|---|---|---|---|
| `start-here` | Start Here | Read first. What Syntax can make and cannot. Replies word for word for: not connected, not signed in, a refused call, out of scope, too broad ("all of W3Schools" becomes a first short course and a choice), copying someone's course. The menu "What you can try:". Never name skills or ids to the person. Then: read `make-a-course`. | 3 KB |
| `make-a-course` | Make a Course | Steps: 1 scope (who, what they can do at the end; from a source, your own words and your own examples), 2 plan, 3 write one lesson at a time (read `write-pages` and the kinds you use), 4 review each lesson on the six points of D11 and fix it once, 5 show it and ask, 6 improve from learner results, 7 publish with permission. | 4 KB, each step file 3 KB |
| `write-pages` | Write Great Pages | Per page kind (generated from the course core so it never drifts): what a good one is, its fields and `before`, limits, Don't/Do tables written in the style of Claude's Java course against ChatGPT's with our own examples, how to fix each checker message. Its `course-voice` file: the words a learner reads, adapted from Mobbin's `plain-writing` and Lauren Tan's `unslop` (both MIT, notices in the file's folder and `THIRD-PARTY-NOTICES.md`). | 4 KB, each kind 1.5 KB |

Rules the skills make every model follow (from the Java comparison):
- Teach one idea, then make the learner use it on the next page. Never two teach pages in a row.
- A teach page is short, with code in a figure (`before`), never in the words.
- Ask "what happens" over a small example with one real trap.
- Every wrong answer gets a hint that names the mistake; every question says why the answer is right.
- Choose the kind by what the learner must do: order, match, choose many, the graph, the keypad.
- Plain lesson names, no numbers. A lesson is 6 to 12 pages and ends with a task that combines.
- Start with a plan and three lessons; go on only when asked.
- Your own words and your own examples, never a source's. `write-pages` shows a Don't/Do pair: the source's example, then the same idea with new names, values and trap.

The course core's checker gains teaching notes (warnings, never refusals), returned by `create_course` and `edit_course` and graded by the evals. SEER-COURSE's list, checked against today's checker, which has one (a question with no why): too much text in a lesson, two teach pages in a row, a lesson of 6 or more pages of one kind, a wrong choice with no hint, a generic hint ("Try again"), the right answer always the longest, the right answer always in one position, code in a question's words, dashes and slop words in learner text, a teach page over 60 words, a lesson under 4 or over 14 pages. Copying cannot be checked by the server (it never sees the source); the evals check it.

SEER-COURSE's A/B on Gemini Flash, old skill against the drafts: code figures went from 0 to 14 and answer positions from all first to spread. One run on one model; the evals repeat it.

## 6. The card (what this blueprint requires; drawn by SEER-MCP, designed in its own blueprint)

The owner's rules: the card never moves by itself (**Follow** is a button, off at first); there is no form (words change by pressing them on the page; bigger changes go through the AI); a designed state for each tool call; every version shown, not one final square; a mini player you can scroll and play; when done, a preview where the course can be done in full; pages arrive with a pixel-in animation; Publish and **Show Preview** work in every display mode, the side panel included.

What the MCP gives the card:
- Card tools, `visibility: ["app"]`, actor `card` (D9): `card_save_words` (was `person_edit`: `page.set` without `kind`, `lesson.rename`, `course.rename`), `card_allow_publish`, `card_take_back`.
- `_meta.syntax` on every write and on `show_course`: `{ call: { tool, summary, version, working }, course, outline, pages }`, where `pages` are the pages this call touched. The card fetches others with `read_course` (visible to model and app). Each call is a version the card keeps and shows.
- The card resource declares `availableDisplayModes: ["inline", "fullscreen", "pip"]`.
- No deep links into Create. Show Preview plays the course inside the card and offers `ui/open-link` to the course in Syntax.
- Publish is the card's own pop-up, then `ui/message` (the N163 flow, kept from `4a118955`). Nothing in it navigates, so it works in a side panel.

Deleted from the card: auto-follow, the compact `PageWordsEditor` form, the old `PublishSheet`, the `urls.publish` and `urls.create` links, the local edit store (its `saved.ts` key stays listed, since a learner's browser may hold it).

## 7. Sizes

Measured today: tool list 7.9 KB by our count (SEER-COURSE measured 6,591 bytes against the 6,600 cap with the test's count), instructions 0.7 KB, the guide 4.7 KB, every kind read 10 KB. Claude's Java course sent 158 KB of writes; ChatGPT's sent 314 KB and its chat was cut off.

Budgets, each a test or a refusal:
- Tool list and instructions together under 6 KB.
- Skill sizes as in section 5. Reading before a first lesson: under 16 KB.
- One write under 24 KB, one lesson; its answer under 1.5 KB.
- `read_course` outline under 4 KB for 10 lessons; a lesson under 12 KB.
- A first course (plan and three lessons, four calls) in under 50 KB of MCP traffic in all, about 12,000 tokens, measured by the evals on every model.

## 8. The evals

`packages/mcp/evals/`, after T3 Code's `evals/mcp-tool-use` (MIT; the method, our own code).
- **Cases**, JSON lines: a request with any source text, prior turns, and what must hold. Kinds: `bad` (a real mistake seen: ChatGPT's 48-lesson create, Flash's invented colour, a model that skips the kinds), `guard`, `control`. The first set: three topics (code, maths with the graph, a non-technical subject), each from a request and from a source text; "add the rest"; a person's edit mid-way; publish with and without the card; an oversized lesson.
- **Runner:** starts the course server in memory with the MCP mounted and drives a model through the real tools. First: Claude Sonnet and Haiku through the Messages API, and one GPT model through an OpenAI-compatible endpoint. Each case at least 2 samples.
- **Graders:** the checker (no problems); teaching notes by rule; tool use (skill read first, one lesson per call, no whole-course reads, asked before going on past three, never an id shown to the person); size (section 7); copying (no run of 8 or more words shared with the source). A judged rubric comes later, when the rules stop telling courses apart.
- **Rules:** `--baseline` and stop on regression. A change to `directions/`, a skill or a tool is merged with its before and after scores in the pull request, and the cost of the run.

## 9. Server and core work this depends on (each its own blueprint)

- **Planned lessons** (course core): a draft lesson may have a name, an idea and no pages; `lesson.write` fills it; the public check refuses to publish a course with an empty lesson. A change to the course format, so its own council.
- **Ids made by the server** when a new page or lesson leaves them out.
- **The stale rule** (edit action): refused when anyone else changed the course since `baseVersion`, with what changed and the current version.
- **`undo_change`**: a new forward edit made of the inverse ops of this connection's own changes (`course_changes.inverse_ops`), newest first, through the same stale rule; refused, naming the pages, where someone else changed them since.
- **The `card` actor kind** in `course_changes` and the door; older rows keep reading.
- **The publish permission** keyed by course and connection (today by course only, `releases.ts`), in memory as now; a restart ends it, which `card_allow_publish`'s answer says.
- **Teaching notes** in the course core's checker (section 5).
- **Actions for everything the MCP calls**: `read_account` and `set_shown_name` become actions (today the maker routes sit outside `actions.ts`), and so do publish, unpublish, remove, restore, members, link access and connections, so the app and the MCP stand on one list. Person-only actions stay person-only.
- **Presence** on `last_ai_call_at` (D2), and `working` (D10).
- **Learner results** (D7), full council.
- **Page pictures** for `see_page`: the course-view drawing of a page rendered to a picture on the server, at phone width, light. Its blueprint weighs a headless browser against drawing without one; the picture must match what a learner sees.
- **Settings on the account:** today only the shown name lives on the server; theme, sound and layout live in the browser. Moving any onto the account is its own decision; `edit_settings` grows when that happens.
- **Found on the way:** `packages/course/test/directions.test.ts:22` still expects `ask_to_publish` in the skill, which `4a118955` removed; `scripts/directions.mjs` ignores `references/`.

## 10. What gets deleted

- `server/src/mcp.ts` (replaced by the mount), the session counting in `server/src/presence.ts`, the per-session runs and their idle timers, the session cap.
- Tools: `list_kinds`, `read_kind`, `guide`, `check_course`, `read_outline`, `read_lesson`, `redo`, `undo_run`, `read_session` (from the MCP; the actions stay where the app and the command use them), and the names `person_edit`, `allow_publish`, `take_back`.
- `packages/course/directions/tools.md` and `instructions.md` (they move to `packages/mcp/directions/`); `DOES` in `actions.ts` becomes each action's own short line.
- `src/site/create/aiWindow/` (moves to `packages/mcp/card/`); the app's pretend-chat page moves with it into `packages/mcp/dev.ts`.
- The old skill's rule "at most one short page to read".
- `syntax-platform/syntax-mcp`'s server, course core and `dist` (D6). ORCH decides whether to rename it `syntax-platform/skills`, as Mobbin did.
- `plan/blueprints/mcp.md` is marked replaced, pointing here.

## 11. What we take, and under which licence

| Source | Licence | Taken as |
|---|---|---|
| Mobbin skills (`mobbin/skills` 29833bd) | MIT | `plain-writing` adapted into `write-pages/course-voice`, notice kept. The rest as ideas: the routing skill, skills read before each call, word-for-word replies, the plugin layout. |
| `unslop` (Lauren Tan, @poteto) | MIT | Adapted into `course-voice`, notice kept. |
| Mobbin's server | closed | Ideas only, from its public pages: few tools by family, small results. |
| Paper's MCP | closed, private study (owner, 2026-12-21) | Ideas only, from ORCH's notes: a guide forced first, context before acting, a working claim the AI owns, small writes, annotations everywhere, no ids shown. Nothing of Paper's enters the repository. |
| T3 Code (`pingdotgg/t3code` 7fc5165c) | MIT | Ideas only: the eval method, a reason beside every instruction, terse descriptions, refusals that name the next call. Its code is built on Effect and does not fit. |
| Excalidraw MCP | MIT | Already adapted for the card (notice kept). Ideas: a read-first tool, results that hand the model its handle and next steps. |
| Anthropic `skill-creator` | Apache-2.0 | The method for writing and testing skills. |
| `@modelcontextprotocol/server`, `/hono` | Apache-2.0 | Libraries. |
| `@modelcontextprotocol/ext-apps` | MIT | Library. |

## 12. Other ways, and why this one

1. **Keep today's MCP and rename tools.** Least work. Keeps sessions the spec removed, the MCP reading server internals, the card inside the app.
2. **A separate MCP process over HTTP.** The strongest fence, but it needs a trusted back channel for the card, token pass-through and a second deploy (D1).
3. **One tool per page kind.** Fewer fields per tool, but 15 or more tools and a new tool for every kind; worse for a small model.
4. **One tool, `syntax(action, args)`.** Smallest list, but hosts show tool names and ask consent by annotations; one tool loses both.
5. **Mobbin's way with no card.** Simplest; drops the owner's most important screen.

This one has fewer ideas than today (11 model tools against 15, one undo, one read, one way to learn, one stale rule), each obvious, and a boundary a machine checks.

`see_page` (Paper's screenshot idea) comes in a second step: it needs pages drawn to pictures on the server. The same pictures give published courses their images.

## 13. Against the original

The original app had no MCP; `tools/syntax-mcp` at `baseline-original` is a command-line author tool, now `syntax-course`. Nothing the owner tuned is touched: page kinds, checking and the lesson player are the course core's and do not change here.

## 14. How it is proved

- `packages/mcp/test/`: each tool over real HTTP; tool list and instructions under budget; every tool has a title, annotations and an output schema; card tools absent and refused for a request without MCP Apps; only `cardTools.ts` passes `'card'`; the import fence; a failed load leaves the server running; a thrown error and a rejected promise in a tool leave the server running; a 65 KB body refused; every answer carries `Next:` and the version; a two-lesson write and an oversized lesson refused with their split messages; a stale write refused with what changed; `undo_change` refuses over the card's edit; `card_take_back` refused for a publication it did not make; a card press never moves `last_ai_call_at`.
- The evals of section 8, scores in the pull request.
- The card: its own blueprint's proof, at 1440x900 and 390x844, light and dark, inline, side panel and full screen, mouse, touch and keyboard.

## 15. Not yet known

- Which hosts show MCP prompts and skills to the person today (Claude Code does; claude.ai, ChatGPT and Gemini to try in the first trial).
- Mobbin's live tool schemas and answers: waiting on the owner's sign-in.

## 16. Council

**Round 1** (a small cheap AI, simplicity, reliability; all "change"). Taken: the MCP mounted in the server behind an import fence instead of a separate process; elicitation dropped as permission; `undo_change` keeps the person's words; presence stored; size refusals name the way out; three skills, not four; one card tool fewer; planned lessons made real; enum skill files; one read chain; `Next:` lines written out; server-made ids. Not taken: dropping `read_account` and `edit_settings` (the owner asked for them); dropping the skills extension (how Claude shows skills to the person); a Syntax page for the card's permission (it leaves the chat).

**Round 2** (fresh critics, same seats; all "change"). Taken:
- **Reliability:** every card tool, not only publish, can be forged: card calls get their own actor, `card_take_back` is limited to its own publications, card tools are refused at call time without MCP Apps, and the accepted risk names all three (D9). "Cannot stop the server" was overstated: now said exactly, with a process-level rejection handler and a 64 KB cap (D1). `last_used_at` would light Active when the card is looked at: a separate `last_ai_call_at` (D2). Undo as inverse ops through the stale rule. Sizes measured in UTF-8 bytes of the arguments, with a limit per page. The plugin pushed by hand with a release, and an old installed copy told to read the current skills. The publish permission keyed by connection too.
- **Simplicity:** one stale rule (refuse and return what changed) instead of merging; the shown name only in `edit_settings`; `edit_settings` one shape; the card meta always the touched pages; instruction "Next: do it" dropped.
- **Small AI:** refusals list every faulty page and the kind's example; `Next:` keeps going when the person asked for the whole course; only the ops the skills teach (no `course.replace`, `lesson.restore`); lessons carry their own pages (no matching by position); teaching notes fixed once; `Next:` worded per host so the card is not shown twice; publish lists the subjects and colours; every refusal carries the current version.
- From ORCH's Paper notes and Paper's guide, between rounds: one lesson per call and the `working` claim (D10), the review after each lesson on six named points and the plan posted first (D11), `see_page`, where the person is looking in `read_course`, no ids shown to the person.
- From SEER-COURSE, checked in the code: `before` shown in the schema and the skills, closed sets as enums, the generator reading `references/`, the stale test, the teaching notes list.

Not taken:
- **Simplicity: `read_skill` alone, prompts and the skills extension later.** Each reaches a host class the owner uses (Claude's skills list, Claude Code's prompts), from one module in about 40 lines; the person seeing the skills is the owner's ask.
- **Simplicity: fold `show_course` into `read_course` and `list_courses`.** A read would then draw a card on every call, the problem point 9 fixed (one card per piece of work).
- **Simplicity: no plugin yet.** ORCH and the owner asked for `syntax-mcp` to become the plugin now.
