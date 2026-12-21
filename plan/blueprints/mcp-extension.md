# Blueprint: the Syntax MCP as an extension

Status: revised after council round 1 (BASE, 2026-12-21; section 16). Replaces `mcp.md` once approved; `mcp.md` stays as the record of what it replaces.
Research with sources: `../syntax-next-planning/research/mcp-extension/notes.md` (spec, Mobbin, T3 Code, Excalidraw, our MCP audit, the two Java courses) and `research/create-mcp/6-mobbin-lessons.md` (ORCH).
Builds on decisions N81, N130, N162, N163 and the owner's reset message of 2026-12-21.

## 1. What it is for

Any AI (Claude, ChatGPT, a small model) connected to a person's Syntax account makes courses as good as Claude's best, with no understanding needed from the person or the model. The model is steered by a few sharp tools, skills it reads before it acts, and answers that tell it what to do next. The person watches each course arrive in a card in the chat, plays it, fixes a word by pressing it, and publishes.

Not for: being a second copy of Syntax, holding data, or doing what only a person may do (unpublishing, removing a course, disconnecting an AI).

### The three people

- **Learner:** gets courses that teach in their own words, one idea then a task, every wrong answer explained.
- **Author (the person in the chat):** says what they want; sees it made; changes words on the page; asks the AI for more; publishes. They never read a tool name, a schema or a log.
- **Builder:** one package, `packages/mcp`, read and tested on its own, with every word that steers a model in text files.

## 2. The decisions

**D1. The MCP is its own package, `packages/mcp`, standing on the course core and the server's actions only.** The course server mounts it at `/mcp` and hands it one function, `act(name, input, as)`, which is the server's existing door (`runAction`) bound to the signed-in caller. The package imports `@syntax-platform/course` and nothing from `server/` or `src/`; the server imports only its entry, and the app never. A test fails on any other import across that line. The server loads it with a guarded dynamic import: if it fails to load, the server starts without `/mcp` and logs it, and Create shows the AI as unavailable. Each MCP request runs inside its own error boundary. So the MCP can be read alone, tested alone (its tests mount it on the real server with an in-memory database), and cannot stop the app or the API.
Rejected after council: a separate process calling actions over HTTP. It needs the person's token passed through with an audience check, its own sign-in metadata, a second deploy, and above all a trusted back channel for the card's person-only calls, which any holder of the AI's token could then imitate. The import fence gives the same boundary without those.

**D2. It is stateless.** The MCP spec of 2026-07-28 removed sessions and the `initialize` handshake. "One MCP session is one run" goes. The handles the model already passes (`courseId`, `baseVersion`) carry all state. Presence moves into the door, stored on the connection (`ai_connections.last_used_at`, which exists): **Connected** means the person allowed this AI and has not removed it; **Active** means it called within the last 3 minutes (the owner's Idle rule, 2026-12-21). Both survive a restart. `undo_run` goes; `undo_change` takes back this AI's own changes (D3). The package uses `@modelcontextprotocol/server` v2 (Apache-2.0, the 2026-07-28 line) with its Hono adapter, which still serves 2025-era hosts.
Rejected: keeping sessions on SDK v1 (claude.ai already opens a fresh session for most turns, so a session never meant a run).

**D3. Ten tools, named for what the person wants, each pointing at the one skill to read.** Section 4. Three read tools become one, three knowledge tools become one, three undo tools become one, and `check_course` and `read_session` leave the model's list.

**D4. Skills are the steering, and the person can see them.** Three skills, Mobbin's pattern made for courses (section 5), served three ways from one set of files: the skills extension (SEP-2640, which hosts list to the person), MCP prompts (the person sees and picks them in Claude, Claude Code and VS Code), and the `read_skill` tool for any host with neither. This reverses the old blueprint's "no prompts": they are how a person sees and starts a skill.

**D5. Every answer is small and teaches the next step.** No answer echoes a course. Every answer states `courseId` and `version` and ends with a `Next:` line written in `tools.md`. A write's answer carries up to three teaching notes from the course core's checker. Budgets in section 7. A refusal for size names what is too big and how to split it, so it cannot loop.

**D6. One source; what is published elsewhere is generated.** The skills live once in `packages/course/skills/` (the `syntax-course` command uses them too). `syntax-platform/syntax-mcp` loses its copied server and becomes a generated plugin: the skills, `mcp.json` with our `/mcp` address, a Claude Code manifest and `server.json` for the MCP registry. The deploy step writes it, stamped with the deployed version, so it always matches what is live; manifests for other hosts are added when we list there.

**D7. Learner results reach the model, not the person's screen.** `read_course` shows where learners stop, which pages they get wrong first time and the wrong answer most chosen. The `make-a-course` skill's improve step turns that into edits. Create stays simple. This needs a learner-results part on the server with its own blueprint and the full council (it is a saved-data format). Until it exists, `read_course` says "No learner results yet."

**D8. We measure.** An eval harness after T3 Code's: Claude, Haiku and a GPT model make courses from the same prompts against the real server, graded by the checker, the teaching notes, tool-use rules, size and copying. A change to a tool, a skill or the instructions is kept only if the scores hold or rise (section 8).

**D9. The card is the person's hand; the host keeps the model out of it.** The card's own tools (section 6) act as the person, as they do today. They are marked `visibility: ["app"]`, which the MCP Apps spec makes every host enforce ("Host MUST NOT include tools in the agent's tool list when their visibility does not include `"model"`"), and they are listed only to hosts that declare MCP Apps. Accepted risk: a host that breaks that rule could let a model grant itself one publication. It is bounded: one course, one publication, 30 minutes, from that connection only, recorded as "allowed in the card in Claude", undone by Take Back in one press. Publishing from a host with no card goes through Syntax itself.
Rejected: elicitation as the permission (in a stateless protocol the answer arrives as an argument the client writes, so a model can forge it); a Syntax confirm page opened from the card (it leaves the chat, which is the failure the owner named: "Publish doesn't work in the side panel").

## 3. Where the code lives

| Path | What and why |
|---|---|
| `packages/mcp/package.json` | `@syntax-platform/mcp`, private. Depends on `@syntax-platform/course`, `@modelcontextprotocol/server`, `@modelcontextprotocol/hono`, `@modelcontextprotocol/ext-apps` (server helpers), `hono`, `zod`. |
| `packages/mcp/src/index.ts` | `mcpRoutes({ act, site, cardHtml }): Hono`, the one export the server mounts. Origin allowlist (kept from today), 8 MB limit, then the SDK handler with a fresh `McpServer` per request. |
| `packages/mcp/src/act.ts` | The `Act` type: `<N extends ActionName>(name: N, input: ActionInput<N>, as?: 'card') => Promise<Done<ActionAnswer<N>>>`. `as: 'card'` is the person; only `cardTools.ts` passes it, and a test holds that. |
| `packages/mcp/src/tools.ts` | The ten tools of section 4: name, title, annotations, input and output schemas, handler. Handlers call `act` and return `answer()`. |
| `packages/mcp/src/cardTools.ts` | The three card tools of section 6. |
| `packages/mcp/src/answer.ts` | `answer({ said, courseId?, version?, notes?, next, data, card? })`: the text block (one line, notes, `Next:`), `structuredContent`, and `_meta.syntax` for the card. Enforces the answer budget. |
| `packages/mcp/src/card.ts` | `cardState(tool, answers): CourseCard`, what the card draws for this call, built from action answers only. |
| `packages/mcp/src/skills.ts` | The skills extension, one prompt per skill, `read_skill`, from the course package's generated skills module. |
| `packages/mcp/directions/instructions.md`, `tools.md` | Every word the model is shown that is not a skill. `tools.md` has one `## tool_name` section per tool: description, then `Next:` lines per outcome. Read by the existing `npm run directions` generator; a test fails if the output is stale. |
| `packages/mcp/card/` | The card (MCP App), moved out of `src/site/create/aiWindow/`. It draws pages with `@syntax-platform/course-view` and imports nothing from `src/site/`. Its own blueprint, written from SEER-MCP's approved states (section 6). |
| `packages/mcp/dev.ts` | Runs the course server on an in-memory database with the MCP mounted, plus the card's pretend chat, for a builder working on the MCP alone. |
| `packages/mcp/test/` | The MCP over real HTTP on the real server, in memory. |
| `packages/mcp/evals/` | The eval harness (section 8). |
| `packages/course/skills/` | The three skills (section 5); per-kind reference files generated from the kinds. |

Order inside `tools.ts`: shared input pieces (`CourseId`, `BaseVersion`), the tools in the order of section 4, then `TOOLS`, a fixed list in that order (hosts cache it and prompt caches hit).

## 4. The tools

Each description is one or two sentences: what it does, when to use it, the one skill to read first. Words in `directions/tools.md`; here the intent. Titles are what the person sees in the chat. Every answer carries `courseId` and `version` where there is a course.

| Tool | Title | Does | Annotations | Replaces |
|---|---|---|---|---|
| `read_skill` | Read a Skill | A Syntax skill, or one of its files. "Call it with `start-here` unless that skill's text is already in this conversation." | read-only | `guide`, `list_kinds`, `read_kind` |
| `list_courses` | Your Courses | The person's courses: name, lessons, pages, status, last change. | read-only | same |
| `read_course` | Read a Course | With `courseId`: the outline (every lesson with its pages one line each, planned lessons, problems, teaching notes, learner results). With `lessonId` too: that lesson whole. Never the whole course. | read-only | `read_course`, `read_outline`, `read_lesson`, `read_session` |
| `create_course` | Make a Course | A new course: name, goal, every lesson planned (name and idea), and at most the first 3 written. Read `make-a-course` first. | not read-only, not destructive | `create_course`, `check_course` |
| `edit_course` | Change a Course | Checked edits, all or none: write planned lessons, rewrite a page, move, rename, describe. At most 3 lessons written per call. | not read-only, not destructive (every version is kept) | `edit_course` |
| `undo_change` | Undo | Takes back this AI's latest change, or every change it made since a version. Never the person's own edits. | not read-only, not destructive | `undo`, `redo`, `undo_run` |
| `show_course` | Show a Course | Shows a course in the card without changing it; with no `courseId`, the person's courses. The person can open it too (entrypoints `thread` and `global`). | read-only | new |
| `publish_course` | Publish | Publishes for everyone, once the person allowed it in the card. | open-world, idempotent | same |
| `read_account` | Your Account | Who is signed in, the name shown on published courses, course counts, the AIs connected, and the settings `edit_settings` can change. | read-only | new |
| `edit_settings` | Change Settings | Changes a setting the account holds: the shown name; who can open a course by its link. | not read-only | new |

Inputs:
- `read_skill { name, file? }`, both enums. `write-pages`'s file list is the page kinds (`kinds/choose-one` ...).
- `create_course { name, goal, plan: [{ lesson, idea }], lessons: [{ pages }] }`. Each plan entry becomes a real lesson (section 9: planned lessons) with an id the server makes; `lessons[i]` fills plan entry `i`. The answer lists the planned lessons by id.
- `edit_course { courseId, baseVersion, summary, edits }`. Edits are the course core's ops, plus `lesson.write { lessonId, pages }`, which fills a planned lesson whole. Ids may be left out of new pages and lessons; the server makes them and the answer names them.
- `undo_change { courseId, toVersion? }`.
- `show_course { courseId?, lessonId? }`.
- `publish_course { courseId, shownName? }`.
- `edit_settings { shownName } | { courseId, linkOpens: "only-you" | "anyone-with-the-link" }`.

`Next:` lines, word for word in `tools.md`, chosen by outcome. Two that matter most:
- After `create_course`: "Next: fix the notes above with edit_course, then show the person the course and ask whether to write the planned lessons."
- After a publish refused for no permission: "Next: tell the person: press Publish under the course in this chat (or in Syntax Create). When they allow it, set the description, subject and cover with edit_course (course.describe, course.set), then call publish_course."

Edge cases the tools own:
- **Too big.** A write over 24 KB or with more than 3 lessons is refused before checking. The refusal names each lesson and its size and gives the way out: "Write lessons 1 to 3 with create_course, then the next with edit_course lesson.write. Lesson 2 alone is 31 KB: write it in two calls, its first 6 pages with lesson.write and the rest with page.add." An eval case holds it.
- **Stale `baseVersion`.** Decided in the server's edit action (section 9): made when nothing it touches changed, refused with the person's new words when something did.
- **The person changed words in the card.** The card tells the model with `ui/update-model-context`; the next answer says it too.
- **A host with no card.** `show_course` answers with the outline as text and a link to the course in Syntax.

Instructions (whole, under 1 KB; each line kept only while an eval needs it; a comment beside each names that eval, as T3 Code does):
1. Read the `start-here` skill before your first Syntax call (`read_skill`, unless its text is already in this conversation).
2. A course starts small: a plan and three lessons. The person decides what comes next.
3. Every answer ends with `Next:`. Do it.
4. Never write over the person's own words.
5. When a card shows the course under your message, do not paste the course into the chat.

## 5. The skills

In `packages/course/skills/<name>/`: `SKILL.md`, and `references/` read in full at the step that names them (Mobbin's rule). One chain: `start-here` says to read `make-a-course`; each step of `make-a-course` names exactly one file to read, once per conversation. The words are written by trying them: Claude and Haiku use each skill on real requests in the eval harness, following Anthropic's `skill-creator` method and SEER-COURSE's findings.

| Skill | The person sees | Job | Size |
|---|---|---|---|
| `start-here` | Start Here | Read first. What Syntax can make and cannot. Replies word for word for: not connected, not signed in, a refused call, out of scope, too broad ("all of W3Schools" becomes a first short course and a choice), copying someone's course. The menu "What you can try:". Never name skills to the person. Then: read `make-a-course`. | 3 KB |
| `make-a-course` | Make a Course | Steps: 1 scope (who, what they can do at the end; from a source, your own words and your own examples), 2 plan, 3 the first three lessons (read `write-pages` and the kinds you use), 4 fix the teaching notes, 5 show it and ask, 6 improve from learner results, 7 publish with permission. | 4 KB, each step file 3 KB |
| `write-pages` | Write Great Pages | Per page kind (generated from the course core so it never drifts): what a good one is, limits, Don't/Do tables written in the style of Claude's Java course against ChatGPT's (our own examples), how to fix each checker message. Its `course-voice` file: the words a learner reads, adapted from Mobbin's `plain-writing` (MIT, notice kept in the file and `THIRD-PARTY-NOTICES.md`). | 4 KB, each kind 1.5 KB |

Rules the skills make every model follow (from the Java comparison):
- Teach one idea, then make the learner use it on the next page. Never two teach pages in a row.
- A teach page is short, with code in a figure, never in the words.
- Ask "what happens" over a small example with one real trap.
- Every wrong answer gets a hint that names the mistake; every question says why the answer is right.
- Choose the kind by what the learner must do: order, match, choose many, the graph, the keypad.
- Plain lesson names, no numbers. A lesson is 6 to 12 pages and ends with a task that combines.
- Start with a plan and three lessons; say what comes next; go on only when asked.
- Your own words and your own examples, never a source's. `write-pages` shows a Don't/Do pair: the source's example, then the same idea with new names, values and trap.

The course core's checker gains these as teaching notes (warnings, never refusals): two teach pages in a row, a wrong choice with no hint, a question with no why, a teach page over 60 words, a lesson under 4 or over 14 pages, a lesson of 6 or more pages using one kind only. Copying cannot be checked by the server (it never sees the source); the evals check it.

## 6. The card (what this blueprint requires; drawn by SEER-MCP, designed in its own blueprint)

The owner's rules: the card never moves by itself (**Follow** is a button, off at first); there is no form (words change by pressing them on the page; bigger changes go through the AI); a designed state for each tool call; every version shown, not one final square; a mini player you can scroll and play; when done, a preview where the course can be done in full; pages arrive with a pixel-in animation; Publish and **Show Preview** work in every display mode, the side panel included.

What the MCP gives the card:
- Card tools, `visibility: ["app"]` (D9), named so a reader knows only the card calls them: `card_save_words` (was `person_edit`: `page.set` without `kind`, `lesson.rename`, `course.rename`), `card_allow_publish`, `card_take_back`.
- `_meta.syntax` on every write and on `show_course`: `{ call: { tool, summary, version }, course, outline, pages }`, where `pages` are the pages this call touched (all of them for a course of 12 pages or fewer). Each call is a version the card keeps and shows.
- The card resource declares `availableDisplayModes: ["inline", "fullscreen", "pip"]`.
- No deep links into Create. Show Preview plays the course inside the card and offers `ui/open-link` to the course in Syntax.
- Publish is the card's own pop-up, then `ui/message` (the N163 flow, kept whole from `4a118955`). Nothing in it navigates, so it works in a side panel.

Deleted from the card: auto-follow, the compact `PageWordsEditor` form, the old `PublishSheet`, the `urls.publish` and `urls.create` links, the local edit store (its `saved.ts` key stays listed, since a learner's browser may hold it).

## 7. Sizes

Measured today: tool list 7.9 KB, instructions 0.7 KB, the guide 4.7 KB, every kind read 10 KB. Claude's Java course sent 158 KB of writes; ChatGPT's sent 314 KB and its chat was cut off.

Budgets, each a test or a refusal:
- Tool list and instructions together under 6 KB.
- Skill sizes as in section 5. Reading before a first course: under 16 KB (start-here, make-a-course, its step 3 file, write-pages, three kinds).
- One write under 24 KB, at most 3 lessons; its answer under 1.5 KB.
- `read_course` outline under 4 KB for 10 lessons; a lesson under 12 KB.
- A first course (plan and three lessons) in under 50 KB of MCP traffic in all, about 12,000 tokens, measured by the evals on every model.

## 8. The evals

`packages/mcp/evals/`, after T3 Code's `evals/mcp-tool-use` (MIT; the method, our own code).
- **Cases**, JSON lines: a request with any source text, prior turns, and what must hold. Kinds: `bad` (a real mistake seen, such as ChatGPT's 48-lesson create), `guard`, `control`.
- **Runner:** starts the course server in memory with the MCP mounted and drives a model through the real tools. First: Claude Sonnet and Haiku through the Messages API, and one GPT model through an OpenAI-compatible endpoint. Each case at least 2 samples.
- **Graders:** the checker (no problems); teaching notes by rule; tool use (skill read first, at most 3 lessons per call, no whole-course reads, batched edits, asked before going on); size (section 7); copying (no run of 8 or more words shared with the source). A judged rubric comes later, when the rules stop telling courses apart.
- **Rules:** `--baseline` and stop on regression. A change to `directions/`, a skill or a tool is merged with its before and after scores in the pull request, and the cost of the run.

## 9. Server and core work this depends on (each its own blueprint)

- **Planned lessons** (course core): a draft lesson may have a name, an idea and no pages; `lesson.write` fills it; the public check refuses to publish a course with an empty lesson. A change to the course format, so it gets its own council.
- **Ids made by the server** when a new page or lesson leaves them out.
- **The stale-edit rule** (edit action): pages are named by id, never by position; an edit is made on a stale `baseVersion` only when no page, lesson or course field it touches, and no lesson it sits in, changed since; otherwise refused with the person's new words.
- **`undo_change`**: takes back this connection's own changes after a version, newest first, keeps the person's, and names any page it left because the person edited it.
- **Teaching notes** in the course core's checker.
- **Actions for everything the MCP calls**: `read_account`, `set_shown_name`, `set_link_access` become actions (today they are routes outside `actions.ts`), and so do publish, unpublish, remove, restore, members and connections, so the app and the MCP stand on one list. Person-only actions stay person-only.
- **Presence in the door**, on `ai_connections.last_used_at`.
- **Learner results** (D7), full council.
- **Settings on the account:** today only the shown name lives on the server; theme, sound and layout live in the browser. Moving any onto the account is its own decision; `edit_settings` grows when that happens.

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
| Mobbin's server | closed | Ideas only, from its public pages: few tools by family, small results. |
| T3 Code (`pingdotgg/t3code` 7fc5165c) | MIT | Ideas only: the eval method, a reason beside every instruction, terse descriptions, refusals that name the next call. Its code is built on Effect and does not fit. |
| Excalidraw MCP | MIT | Already adapted for the card (notice kept). Ideas: a read-first tool, results that hand the model its handle and next steps. |
| `@modelcontextprotocol/server`, `/hono` | Apache-2.0 | Libraries. |
| `@modelcontextprotocol/ext-apps` | MIT | Library. |

## 12. Other ways, and why this one

1. **Keep today's MCP and rename tools.** Least work. Keeps sessions the spec removed, keeps the MCP reading server internals, keeps the card inside the app.
2. **A separate MCP process over HTTP.** The strongest fence, but it needs a trusted back channel for the card, token pass-through and a second deploy (D1).
3. **One tool per page kind.** Fewer fields per tool, but 15 or more tools and a new tool for every kind; worse for a small model.
4. **One tool, `syntax(action, args)`.** Smallest list, but hosts show tool names and ask consent by annotations; one tool loses both.
5. **Mobbin's way with no card.** Simplest; drops the owner's most important screen.

This one has fewer ideas than today (10 model tools against 15, one undo, one read, one way to learn), each obvious, and a boundary a machine checks.

## 13. Against the original

The original app had no MCP; `tools/syntax-mcp` at `baseline-original` is a command-line author tool, now `syntax-course`. Nothing the owner tuned is touched: page kinds, checking and the lesson player are the course core's and do not change here.

## 14. How it is proved

- `packages/mcp/test/`: each tool over real HTTP; tool list and instructions under budget; every tool has a title, annotations and an output schema; card tools absent for a host without MCP Apps; only `cardTools.ts` passes `as: 'card'`; the import fence; a failed load leaves the server running; every answer carries `Next:`; a 4-lesson create and an oversized lesson refused with their split messages; `undo_change` keeps the person's edit.
- The evals of section 8, scores in the pull request.
- The card: its own blueprint's proof, at 1440x900 and 390x844, light and dark, inline, side panel and full screen, mouse, touch and keyboard.

## 15. Not yet known

- Which hosts show MCP prompts and skills to the person today (Claude Code does; claude.ai, ChatGPT and Gemini to try in the first trial).
- Mobbin's live tool schemas and answers: waiting on the owner's sign-in.

## 16. Council, round 1 (3 seats: a small cheap AI, simplicity, reliability; all "change")

Taken:
- **Reliability:** a separate process cannot tell the card from the AI without a channel the AI's token could imitate; forwarding tokens needs audience checks and its own sign-in metadata. The MCP is now mounted in the server behind an import fence (D1). Elicitation as permission can be forged in a stateless protocol: dropped (D9). Going back to a version could wipe the person's words: `undo_change` keeps them. The stale-edit rule must count structure, by id only. Presence must survive a restart: stored on the connection. A size refusal could loop: it now names the oversized lesson and the way out.
- **Simplicity:** the second process (as above). `course-voice` folded into `write-pages`, so three skills. Skills served three ways, not five; no Create page for them yet. One card tool fewer (`card_read_version`: the card keeps what it has seen). The plugin only for Claude Code and the registry at first, written at deploy. A smaller first eval.
- **Small AI:** planned lessons had no home in the course: they become real empty lessons with ids, filled by `lesson.write`. `read_skill`'s file is an enum. One read chain. Read budget under 16 KB. `Next:` lines written out, and after a create the model asks before going on. Server-made ids; every answer states `courseId` and `version`. The publish refusal lists its steps.

Not taken:
- **Simplicity: drop `read_account` and `edit_settings`.** The owner asked for the MCP to read the account and change settings. They stay, small, and grow as settings move to the account.
- **Simplicity: drop the skills extension.** It is the standard way hosts show a server's skills to the person, which the owner asked for.
- **Reliability: route the card's permission through a Syntax page.** It leaves the chat (D9). The risk is accepted, bounded and recorded.
