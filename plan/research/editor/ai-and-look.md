# Research: AI steps over MCP, and Syntax's look for the course editor

Researcher: editor-ai-look, 2026-12-11. Input to the editor rewrite. Not a blueprint.

Owner rulings this research follows:
- The AI button with its three icons only SHOWS the AI's steps. Nobody types to an AI inside Syntax. AIs reach Syntax through MCP, including AIs running in a browser.
- The whole editor looks like Syntax.
- (Mid-research, 2026-12-11) The course editor lives INSIDE the Syntax website, not as a separate app, and `canvas/` is being removed. So the editor uses the website's own components and tokens in `src/site/`, and editor parts are proposed as additions to that set.

Sources: public specs and product docs (links at the end), and this repository at `origin/next` (files quoted by path). Product behaviour below is from public documentation and release notes as known on 2026-12-11; each line marked "check" was not re-read this session.

---

# Part A. AI over MCP

## A1. The MCP spec, as it matters here

- **Primitives.** A server offers **tools** (model-called actions with a JSON Schema for input and, since 2025-06-18, an optional output schema and `structuredContent`), **resources** (readable things addressed by URI, with `resources/subscribe` and `notifications/resources/updated`), and **prompts** (named templates a person picks). Tools carry **annotations**: `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`, `title`. Clients use these to decide what to confirm.
- **Revisions.** 2025-03-26 (Streamable HTTP, OAuth 2.1), 2025-06-18 (structured output, elicitation, resource links, OAuth resource server split), 2025-11-25 (experimental Tasks for long work with polling, URL-mode elicitation, default scopes, client ID metadata documents). Secondary sources report a 2026-07-28 stable revision (release candidate 2026-05-29) that moves Tasks toward an extension and trims URL-elicitation fields. Build on 2025-11-25 features that survived; check the 2026-07-28 changelog before coding.
- **Remote servers.** One HTTPS endpoint (`/mcp`), Streamable HTTP: client POSTs JSON-RPC, the server answers with JSON or an SSE stream; `Mcp-Session-Id` header for a session. Old HTTP+SSE transport is deprecated.
- **Auth.** The MCP server is an OAuth 2.1 **resource server**. It publishes Protected Resource Metadata (RFC 9728) at `/.well-known/oauth-protected-resource`, answers 401 with a `WWW-Authenticate` pointing there; the client finds the authorization server (RFC 8414), registers (Dynamic Client Registration, RFC 7591, or a client ID metadata document), runs PKCE, and sends a `resource` indicator (RFC 8707) so tokens are bound to this server. Tokens must not be passed through to other services.
- **Progress and logs.** `notifications/progress` (with a progress token) and `notifications/message` let a server stream progress; these are how a client UI learns about steps the server takes, not how the server's own UI learns them.

What this means for Syntax: the MCP server is a thin door onto the course core's operations. Syntax's own UI learns about AI steps from the server's change log, never from the MCP client.

## A2. WebMCP (browser model context)

- A W3C Web Machine Learning Community Group proposal, led by Google and Microsoft engineers. A page registers tools with `navigator.modelContext` (`provideContext({ tools })`, `registerTool(...)`); each tool has a name, description, input JSON Schema and an `execute` function that runs in the page, with the signed-in person's session. A browser agent (built into the browser or an extension) calls them instead of clicking pixels.
- Status: Chrome 146 had it behind a flag (`chrome://flags/#enable-webmcp-testing`, plus `navigator.modelContextTesting` for tests). A blink-dev Intent to Experiment was approved on 2026-05-18 for an origin trial on desktop, Chrome 149 to 156, with shipping planned for 157. Other browsers: in discussion; not shippable as a dependency yet.
- Fit for Syntax: cheap to add once the editor is in the website. The page registers a handful of tools that call the same course endpoint the MCP server uses (same operations, same checks, the person's own session). Feature-detect `'modelContext' in navigator`; nothing else changes when it is absent.

## A3. Browser agents

- **Claude in Chrome** (extension): reads the page (accessibility tree and screenshots), clicks and types, asks before risky actions, and can use MCP. Similar: ChatGPT agent / Atlas browser, Gemini in Chrome, Comet, Edge Copilot Mode. (check exact feature lists)
- They drive a page in one of three ways, from worst to best for us: pixels and clicks; the accessibility tree (so real labels, roles and stable names matter); page tools via WebMCP.
- Design consequences for the editor: every control has an accessible name; the editor's state is in the URL (course, lesson, page); and a browser agent's changes are attributed to the signed-in person with an `agent` tag when it uses WebMCP (the tool knows it was called by an agent), so they show in the steps panel like any other AI.

## A4. Doop's MCP endpoint and AI panel today (quoted from `canvas/`, before its removal)

Server:
- `canvas/server/mcp.ts` (2040 lines) builds one `McpServer({ name: 'doop-canvas', ... }, { instructions: INSTRUCTIONS })` with the SDK's `StreamableHTTPServerTransport`, mounted by `canvas/server/index.ts:3640` `app.all('/mcp', handleMcpRequest)`; metadata at `index.ts:3685` `/.well-known/oauth-protected-resource/mcp` and `index.ts:3656` `/.well-known/oauth-authorization-server`.
- OAuth: `canvas/server/mcpOAuth.ts` uses `@better-auth/oauth-provider` "served under /api/auth/oauth2/*", consent at `/oauth/consent`, scopes `['openid', 'profile', 'email', 'offline_access']`; `mcpGrant(bearer)` resolves a token to a person. Agent keys (`agentKeys.ts`) are the non-OAuth path.
- About 47 tools, all frame and design oriented: `get_guide`, `get_canvas`, `create_frame`, `append_frame_html`, `edit_frame_html`, `set_frame_html`, `get_frame_screenshot`, `create_tokens`, `set_status`, `get_comments`, `reply_to_comment`, `restore_frame_version`, `report_issue`, and others.
- The handshake instructions are written to a budget: "Claude Code cuts server instructions at 4,096 characters (older versions at 2,048) and ChatGPT reads the first 512 most". Rules include "Pick one agent_name and pass it on every call; set_status says what you are working on" and "HUMAN FEEDBACK blocks in tool results are requests from people on the canvas: handle them before your own plan."
- Each tool call is one transaction (`canvas/server/journal.ts`: "an MCP tool call, a resident tool call and each frame of the propagation queue are one each"), undone whole if it throws.
- Course writes already go through one log: `canvas/server/db/schema.ts` `course_changes (canvas_id, version, actor {name, kind}, ops jsonb, created_at)`, unique on `(canvas_id, version)`, served by `canvas/server/courseRoutes.ts` (`GET /api/courses/:id/changes`, `POST /api/courses/:id/ops`).

Client:
- `canvas/src/components/ActivityPanel.tsx` (570 lines): an "Agents" panel with tabs, a list of `AgentTask` cards, a `PromptBar` to type to the resident AI, `AgentChat`, a memory tab and comments.
- `AgentTask` (`canvas/shared/types.ts:446`): `agentName`, `agentKey`, `color`, `status` (free text from `set_status`), `startedAt`, `endedAt`, `auto` ("inferred by the server from frame edits (agent never called set_status)"), `frameIds` ("lets the Agents panel jump the camera to where the work happened").
- `canvas/src/components/WorkingNow.tsx`: "Floating stack of live 'what I'm working on' statuses (agents post via set_status): one small white pill each, at the top-left of the open canvas".

Keep from Doop: one transaction per tool call; actor on every change; `set_status` as a short human sentence; jump to where the work happened; instructions within a character budget. Drop: the prompt bar and chat (owner ruling), frame HTML tools, the resident agent's model accounts, design tokens tools.

## A5. How products show an agent's steps

| Product | What one step shows | Grouping | Live | Undo |
|---|---|---|---|---|
| Cursor (agent) | Tool line ("Read file", "Edited x.ts +12 -3"), collapsible diff, terminal output | Per user message; thinking collapsed | Streams; edits appear in editor with accept/reject per hunk | Checkpoints: "Restore checkpoint" per message; per-file accept/reject |
| Claude Code | One line per tool call (verb + target), result collapsed, todo list with ticks | Per turn; subagents nested | Streams | Rewind to a checkpoint (code and/or conversation) |
| GitHub Copilot coding agent | Session log: plan checklist, each command and edit; ends as commits on a PR | Per session, by plan item | Live log page | Git: revert commits, review the PR |
| v0 | "Thought for Ns", files written with names, preview | Per message = one version | Streams | Version picker per message; restore |
| Lovable | Collapsed "edited N files" with file list, message summary | Per message = one version | Streams, preview reloads | History; restore any version (check) |
| Replit Agent | Action list, then a checkpoint with summary | Per checkpoint | Streams | Roll back to checkpoint (check) |
| Figma (Make, MCP) | Make: chat with versions. Figma MCP: mainly read for code, edits shown as normal canvas changes (check) | Per prompt | Canvas updates live | Normal version history |

Patterns worth taking:
1. A step is **verb + object + where**, one line, plain words; details are collapsed.
2. Steps group into a **run** (one session or one request) with a one-line summary and a start/end time.
3. The **change itself is live** in the main view; the list only narrates it.
4. **Undo is per run and per step**, implemented as a new change (a revert), never by deleting history.
5. A short **plan/status line** from the agent sits above its steps.

## A6. Recommendation: MCP tools for the course editor

One remote MCP server (a separate service per N60/N62, sharing the course endpoint), OAuth via Clerk as the authorization server, tokens bound to the resource. Tools map 1:1 to the core's operations (`packages/course/src/ops.ts`: `course.rename`, `course.describe`, `lesson.add/remove/restore/move/rename`, `page.add/remove/set`, `batch`).

| Tool | Annotations | Does |
|---|---|---|
| `list_courses` | readOnly | Courses the person may edit |
| `get_course` | readOnly | Document + `version` |
| `get_kinds` / `get_kind_schema` | readOnly | Page kinds, schema, worked example (from the core) |
| `check_course` | readOnly | Runs the core's checks, returns problems by field |
| `apply_ops` | destructive=false, idempotent=false | `{ courseId, baseVersion, ops[], summary }`; applies as one batch, returns new version and the undo; refuses on stale `baseVersion` with the current one |
| `set_status` | readOnly-ish | One sentence: what the AI is doing now; opens or continues a run |
| `end_run` | | Closes the run with a one-line summary |
| `undo_change` | destructive | Applies the stored undo of a version as a new change |
| `render_page` | readOnly | Screenshot of one page by the core renderer, so the AI checks its work |
| `get_comments` / `reply_to_comment` | | Later, when comments exist |

Resources: `syntax://course/{id}` (document, subscribable), `syntax://course/{id}/changes`, `syntax://kinds`. Instructions under 2,000 characters. WebMCP registers `get_course`, `get_kinds`, `apply_ops`, `set_status` from the open editor page, calling the same endpoint.

## A7. Recommendation: the read-only AI steps panel

Source of truth: `course_changes`, extended with `run_id`, `summary` (from `apply_ops.summary`), `undo_of` (version) and actor `{ name, kind: 'person'|'ai', client: 'claude'|'chatgpt'|'gemini'|'other', via: 'mcp'|'webmcp'|'cli' }`, plus a small `course_runs (id, course_id, actor, status_text, started_at, ended_at, summary)` table. The panel is a view of these two; it holds no state of its own.

- **Opens from** the AI button (three marks, existing `src/site/deprecated/canvas/ConnectAiButton.tsx`). With no AI ever connected it shows the connect steps per AI (the N60 "interface only" window).
- **Layout:** a right side panel (desk, 360px) or a Sheet (phone). Header: "AI steps", a CountMark of running runs, close. No text field anywhere.
- **A run:** AI mark + name + via ("Claude, over MCP"), status sentence in body ink, time ("2 min ago", live "now" dot while open). Below, its steps.
- **A step** (one change version): verb line made from the ops ("Added page 3 to Lesson 2", "Renamed lesson to Vectors", "Changed the question on page 4"), meta line with time and version. Several ops in one change collapse to the summary with a disclosure for each op. Pressing a step selects that page in the editor and scrolls the stage to it (Doop's `frameIds` idea).
- **Live:** the editor already subscribes to the change feed; new steps slide in at the top of the open run (120ms, opacity + 4px, reduced motion = instant). A running run shows a small pulsing dot (the one allowed loop: waiting).
- **Undo:** "Undo this step" and "Undo this run" (quiet buttons, the only actions). Each sends `undo_change` as the person; the panel shows it as a new step by the person, never erases. If later changes touched the same page, the undo is refused in plain words naming the page, with the option to open history.
- **Refusals:** a refused op from an AI appears as a muted step "Tried to ... refused: <field> <reason>", so the person sees the AI struggling.
- **States:** never connected (connect steps), connected but no runs ("No AI has changed this course yet"), offline (last known list, "Reconnecting"), error (StateBlock).
- **Logs:** each panel event uses the site's one logger (`src/site/log.ts`): `ai_steps.open`, `ai_steps.undo`, `ai_steps.undo_refused` with `courseId`, `version`, `runId`.

---

# Part B. Syntax's look, for the editor

## B1. What exists (read from `src/site/` on `next`)

Tokens, `src/site/theme/tokens.css` (all `--sx-*`):
- **Type:** `--sx-font-sans` Plus Jakarta Sans Variable; `--sx-font-mono` ui-monospace stack. Five sizes: display 28, title 22, item 16, body 15, meta 13 px. Leading 1.2 / 1.35 / 1.5.
- **Space:** 4, 8, 12, 16, 24, 32, 48 (`--sx-space-1..12`). Gutter 24 desk, 16 phone. Bar 64 desk, 56 phone. Content max 1100.
- **Radii:** sm 10, md 14 (buttons, cards), lg / tab 22 (Thick tabs), pill.
- **Colour, light / dark:** bg `#ffffff` / `#111215`; tints `#f4f5f7 #eaecef #dfe3e8` / `#1a1c21 #24272e #2e323b`; ink `#111318` / `#f4f5f7`; ink-muted `#525866` / `#a0a7b5`; ink-subtle `#5a6170` / `#939aa8`; border 12% / 13% ink; border-strong 22% / 24%; control-border `#808794` / `#737a87`; tab-line 10% / 12%; accent cobalt `#1d55ee` (hover `#1546cc`) / `#5c8bff`; danger and reward sets; disabled and off inks.
- **Shadows:** only `--sx-shadow-pill`, `--sx-shadow-float`, `--sx-shadow-overlay`, for the closed list of floating things (RULES.md rule 2).
- **Motion:** press 90, enter/exit 120, fast 160, base 220, nav 240, page 200, slow 300, sheet 360 ms; stagger 35; `--sx-ease-out cubic-bezier(.2,.8,.2,1)`, ease-in, sheet ease.
- **Z:** bar 200, phone nav 220, popover 260, skip 320.
- **Focus:** one ring for the whole site and its portals (`tokens.css` around line 62), accent 2px.
- **Theme switch:** `:root[data-theme='dark']`, `src/site/theme/colorMode.ts`.

Parts (`src/site/ui/README.md`): `action` (Button 44px / compact 40, radius 14; primary, outline, quiet, danger; IconButton 44; Switch; TextInput with 3:1 edge), `card` (CourseCard), `countMark`, `dialog` (Dialog, ConfirmDialog), `island` (Island, IslandHeader, NotchedIsland), `lane`, `menu` (MenuPanel, MenuItem, radio items, FilterMenu), `planet`, `sheet` (vaul on phone, dialog on desk), `state` (StateBlock, LoadingBlock), `activity`. Also `src/site/components/` (CourseCover, ProgressDonut, SearchField, SyntaxMark, capsule Switch row). Icons: `lucide-react` (29 imports). Motion lib: `framer-motion` (5 imports), CSS transitions preferred for compositor work (UI-FINAL section 4). Each part registers a part target in `src/site/slots/targets.ts` so mods can restyle it.

Rules that bind the editor (`plan/design/screens/RULES.md`): neutral chrome, colour only from content (1); one surface, depth from tints and hairlines, no box of boxes, closed float list (2); one filled control per view (3); six gaps, four radii (4); five sizes, bold only for titles (5); 44px targets (6); five destinations, labelled (7); hover looks like a lighter focus, on the item (8); motion short, ease out, reduced motion respected (9); every state written (11).

## B2. What the editor must reuse as is

Tokens (all of them; no `--doop-*` or Tailwind palette), Button / IconButton / Switch / TextInput, Menu, Dialog and ConfirmDialog, Sheet, StateBlock / LoadingBlock, CountMark, CourseCover and CourseCard (course entry), SearchField, capsule Switch row (Edit / Preview, Light / Dark preview), SyntaxMark, the AI button, the focus ring, lucide icons at 18 px / stroke 1.75 (check current site default), the logger.

## B3. What is missing for an editor, and how it should look

All go in `src/site/ui/<part>/` with their own CSS, a README line and a part target, per UI-FINAL section 8.

| Part | Proposal in Syntax's style |
|---|---|
| `editorShell` | Three regions on one background: left rail 264px, stage, right inspector 320px. Regions are split by a 1px `--sx-border` hairline, not boxes or shadows. Top bar is the site's bar (64px) with the course name in title size, the capsule Edit / Preview, the AI button, Publish (the one filled control). Phone: stage only; rail and inspector open as Sheets from a bottom bar. |
| `panel` | `Panel` with `PanelHeader` (item size 16, regular weight, a CountMark, a 44px IconButton close), scrolling body, 16px padding. No fill; tint-1 only when it floats over the stage. Resizable edge: 8px hit area, hairline turns `--sx-border-strong` on hover. |
| `tree` | Lessons and pages outline. Row 36px desk (44 phone), radius sm 10, 8px indent step per level, chevron 16px, drag handle on hover. Selected: tint-2 fill and ink; hover: tint-1; focus: the site ring. Drag: the row lifts with `--sx-shadow-float` (allowed: it is floating while dragged), a 2px accent insertion line. Roving tabindex, arrow keys, F2 rename, ARIA `tree`. |
| `inspector` | Fields made from the page kind's schema: `Field` (label meta 13 muted above, control, help or error line under in danger ink), `FieldGroup` titled by a heading and space, never a box. Inputs reuse TextInput; add `TextArea`, `Select` (Menu-based), `NumberInput`, `SegmentedField` (capsule). |
| `toolbar` | A row of IconButtons and compact Buttons, 8px gaps, separators as 1px x 20px hairlines. Floating stage toolbar (zoom, fit) uses `--sx-float-bg` + `--sx-float-border` + `--sx-shadow-pill`, radius pill. Every icon has a tooltip with its shortcut. |
| `tooltip` | Missing today. Ink background with bg-coloured text (inverts in dark), radius sm, meta 13, 400ms delay, 120ms fade. |
| `stage` | tint-1 background (the one place a tint is the field), page windows drawn by the core renderer at phone size, radius lg, 1px border, selected page gets the 2px accent ring (it is focus-like). Zoom 25 to 200%. |
| `stepList` (AI steps) | Part A7. Rows like tree rows; run headers as item-size text with the AI mark 20px; the live dot uses accent at 8px (the accent's "mark" role). |
| `kbd` | Shortcut chip: mono 12, 1px border, radius sm 10 (stays within four radii), padding 2px 6px. |
| `toast` | For "Undone", "Saved", "Refused": bottom centre, float bg, overlay shadow, 4s, one action. |
| `emptyStage` | StateBlock with the one accent stroke drawing: "Add the first page". |

Light and dark: every part above uses only tokens, so both themes come for free; check the stage tint and selected rows in dark at 3:1 against neighbours.

Motion: panels open 220ms ease-out by sliding 8px and fading; tree expand 160ms height; steps enter 120ms; drag drop settles 160ms; none loop except the running dot. Reduced motion: all instant.

## B4. One component library

Since the editor is inside the website, there is nothing to share across apps: the editor imports `src/site/ui/*` directly, and the new parts above are added there for both. The old `canvas/src/components/ui/*` (Tailwind, shadcn-style, its own `text-label`, `rounded-control`, `shadow-ring` names) is not carried over. Order to build: panel and editorShell, tree, inspector fields, toolbar and tooltip, stepList, toast.

## Open points for the owner

1. Is Publish the one filled control in the editor's view, or does the AI button stay neutral? (Proposed: Publish.)
2. Undo of an AI run when a person has since edited the same page: refuse with a link to history (proposed), or apply anyway.
3. WebMCP during the Chrome origin trial (149 to 156): ship behind a flag now, or wait for 157.

## Sources

- MCP specification and changelog: https://modelcontextprotocol.io/specification/2025-11-25/changelog , https://modelcontextprotocol.io/specification/latest/changelog
- MCP 2025-11-25 summary: https://workos.com/blog/mcp-2025-11-25-spec-update
- WebMCP Intent to Experiment (blink-dev): https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8
- WebMCP early preview coverage: https://www.eweek.com/de/news/google-webmcp-chrome-ai-web-standard-preview/
- WebMCP browser status (third party, March 2026): https://dev.to/ai-agent-economy/webmcp-in-2026-which-browsers-support-navigatormodelcontext-complete-compatibility-status-1oe4
- Product behaviour in A5: each product's public docs (Cursor, Claude Code, GitHub Copilot coding agent, v0, Lovable, Replit, Figma); rows marked "check" to be re-read.
