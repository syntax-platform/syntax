# The three parts as one thing

The server, the chat card and Create were built side by side and first met on 2026-12-20. Each worked alone, and they did not fit. This page holds what their holders have agreed. It says what is true now; when an agreement changes, its line is rewritten.

## Where they did not fit

| # | Between | What was wrong | Who leads |
|---|---|---|---|
| 1 | Server and card | The card draws `structuredContent.show.window`, a whole `AiWindowJob` with its pages. The server sends `_meta.syntax`, which is ids only. With a real AI the card would be empty. | Server |
| 2 | Server and card | The server names no `ui://` resource and no tool points at one, so no chat would open the card at all. | Server, with the bundle from the card |
| 3 | All three | Three sets of words for how a job stands: the server's `working`, `finished`, `stopped`; Create's `working`, `done`, `stopped`; the card's nine phases. | Server |
| 4 | Card and server | Words a person changes in the card are kept in the chat's own storage and told to the AI. They are never saved to the course, so closing the chat or the AI's next edit loses them. Saved through the AI's connection they would count as the AI's, and undoing the AI's run would take the person's words back too. | Card and server together |
| 5 | Card and Create | The card's Publish opens `#/course/<id>#publish`. Create has no such address, and its Publish window opens only from inside the page. | Create |
| 6 | Card and Create | Two editors for a page's words, two sets of names for the page kinds, and two small drawings of a page, which will drift apart. | Create and card together |
| 7 | Card and server | The card knows three AIs by a fixed word. A connection has whatever name its app gave. | Server |
| 8 | Server and Create | A chat rarely closes its session, so a job can say Working long after the AI stopped. Create and the card must both show Stopped from the same fact. | Server |
| 9 | Server and card | Two blueprints for one thing: `blueprints/mcp.md` and `blueprints/mcp-server.md`. | Card |

## The chats it must live in

Read on 2026-12-20 from public pages, in the planning folder's `research/create-mcp/` (1 to 4, checked in 5, whose corrections are taken in). These decide the design; where they say "reported", build so that it works either way.

1. **Claude is first.** It shows cards on the web, the desktop app and phones, for a connector added by address. ChatGPT shows them too, but adding a server by address is documented only for Business and Enterprise. The Gemini app shows none for a server of ours. So the card is designed and tested in Claude's sizes first.
2. **Full screen is mostly a side panel.** In Claude on the web and the desktop app, full screen opens a side panel beside the chat, about half of it and as narrow as about 320 pixels; where there is no panel, or the window is narrow, and on a phone, it fills the screen. The card has these real sizes: inline in a chat column (about 680 wide on a desk, the full width of a phone with its height capped), the side panel (320 to 720 wide, tall), a whole phone screen with the chat's own bar over its foot, and Syntax Create itself. The pretend chat at `#/dev/ai-window` shows exactly those, with the card in a real frame of that size, so nothing is judged in a size no one will see.
3. **On a phone a drag on an inline card scrolls the chat.** Inline, nothing pans or zooms; the card shows a page and lets you play it. Panning and zooming belong to the side panel and to Create.
4. **What the model reads.** Put what the model needs in a tool's `content`, in a line or two, and also in `structuredContent`; ChatGPT reads `structuredContent` word for word; `_meta` reaches only the card. The pages go in `_meta`. A result stays small for a forty page course too: in Claude a result too big for the chat is put in a file when its code sandbox is on, and the card then never fills.
5. **Telling the AI is not reliable.** `updateModelContext` is reported not to reach the model in Claude's desktop app, and the stream of half-written input is optional. A person's edit is safe because the server keeps it and refuses an AI's edit made on an old version, never because the AI was told. Nothing depends on partial input.
6. **Leaving the chat asks first.** Claude asks before `openLink` opens a page, and asks before `sendMessage` sends anything. Publish says plainly that it opens Syntax.
7. **Connecting.** Claude takes one link that opens its form filled in with Syntax's address: Connect for Claude is that button. ChatGPT and Gemini get honest, short steps for the people who can use them, and say so for the people who cannot.
8. **Syntax writes no prompts** (N74). Buttons in the card that send ready-made words to the AI, such as "Make simpler", are prompts written by Syntax. A person may type their own words to their AI; Syntax does not offer words for them.
9. **Every tool call opens a card of its own.** Claude draws a new card for each call to a tool that names the card. An AI that makes a course in ten edits leaves ten cards in the chat. Each must make sense alone, and only the newest may look alive: an older one shows in one quiet line what that call changed, and opens the course as it is now. Which tools name the card is decided together with this in mind.

## Before more is added

The owner, 2026-12-20: much planning and foundation work must be done before more is built. Rows D to F wait until these are true:

- The three sizes in point 2 are what the pretend chat shows, and the card is right in each of them, light and dark.
- The card and Create are made of small parts, each with one job, none of them hundreds of lines: `AiWindow.tsx` (about 1,760 lines) and `CreateSpace.tsx` (about 1,500) are split, and `plan/blueprints/mcp.md` and `create-connected.md` say what each part is.
- Each row already marked Passed is proved again against points 4 and 5: what the model reads after each tool, the size of a forty page course's result, and a person's edit surviving with no `updateModelContext` at all.
- No new feature goes in that this page does not name. A good idea goes under Agreed as a proposal first.

## Agreed

- **Row A (mismatches 1, 3, 7):** `JobState` (`working | finished | stopped`), `CourseStatus` (`draft | published`), `JobPlace`, `CourseWindowPage`, `CourseJobSnapshot`, `MCP_APP_RESOURCE_URI` (`ui://syntax/course-window-1.html`), and `MCP_APP_MIME_TYPE` live in `packages/course/src/actions.ts`, imported by server, card and Create. `aiName` is the free-form OAuth connection name. Server sends `CourseJobSnapshot` in `_meta.syntax` (UI-only, never bloating model text; full pages for <=12-page courses, touched pages + full outline for larger courses). Agreed by SERVER, CARD and CREATE.
- **Mismatch 2 (`ui://` resource):** `server/src/mcp.ts` serves `dist/mcp-app/course-window-1.html` at `ui://syntax/course-window-1.html` (`text/html;profile=mcp-app`) and links it via `_meta.ui.resourceUri` on the 8 course-touching tools. Agreed by SERVER and CARD.
- **Mismatch 4 (person edits from the card):** `POST /api/courses/:id/edit-token` (Clerk `personOnly`, refused `403` to AI tokens) mints a 15-min course-scoped `spe_` token accepted only by `POST /api/courses/:id/ops` as `actor: { kind: 'person', id: userId }` (no `runId`, broadcasts live to Create, survives `undo_run`). `CourseJobSnapshot.urls.ops` gives the card the exact `/ops` URL. Agreed by SERVER and CARD.
- **Publish and Create deep links (mismatch 5):** `#/create?publish=<courseId>` opens CreateSpace on that course with the Publish dialog open, and `#/create?course=<courseId>` opens CreateSpace on that course (`src/site/create/CreateApp.tsx`, `CreateSpace.tsx`, `createClient.ts`, `WelcomeGate.tsx`). Agreed by CREATE, CARD, and SERVER.
- **One shared page words editor and preview (mismatch 6):** `src/site/create/PageWordsEditor.tsx` (owned by CREATE) edits `lessonName`, `title`, `prompt`, `body`, `choices`, `pairs`, `items`, `sliders`, and `why` (with `compact` mode for the chat card), and `src/site/create/pagePreview.tsx` holds `KIND_NAMES`, `kindName`, `previewLine`, and `PageMiniPreview`. Agreed by CREATE and CARD.
- **Mismatch 8 (idle/stopped runs):** `/mcp` closes abandoned sessions after `idleMs` (15 min default, unref'd timer, no polling) and broadcasts `status: 'stopped'` on `/api/live`; Create and the card read `stopped` from the server only. Agreed by SERVER and CREATE.
- **Mismatch 9 (one MCP blueprint):** `plan/blueprints/mcp-server.md` merged into `plan/blueprints/mcp.md` (keeping all hardening rules, `_meta.syntax`, `ui://` bundle, and `spe_` person edit-token rules) and `plan/blueprints/mcp-server.md` removed. Agreed by CARD and SERVER.
- **Multi-card chats in Claude (Point 9 proposal):**
  1. **Which tools name the card:** Only 3 tools declare `_meta.ui.resourceUri`: `create_course`, `edit_course`, and `prepare_publish`. Read/inspect/undo tools (`read_course`, `read_lesson`, `check_course`, `undo`, `redo`, `undo_run`) return concise text without spawning extra cards (`read_course` still populates `_meta.syntax` for live refreshes).
  2. **Older cards without polling:** Each card knows from its own `ontoolresult` that its call has settled (never stuck "Working"). Same-origin hosts use a one-shot `BroadcastChannel('syntax-card:' + courseId)` so older cards in the same tab collapse to one quiet line (`v2 · Added page 2 · Open latest`); opaque `origin: null` sandboxes still stand alone as calm version snapshots showing what that call changed.
  3. **One card vs ten cards:** One `create_course` card shows the full interactive course with Publish; ten `edit_course` cards each show a 1-line summary of what that call changed plus the page it touched, with only the newest looking alive.
  4. **Side panel on any card:** Pressing Full Screen on any card (old or new) makes one `callServerTool('read_course', { courseId })` call so it always opens the same course, live as it is right now, in Claude's 320-720px side panel. Agreed by CARD, SERVER, and CREATE.
- **Shared Paper studio across Chat and Create (proposal):** Reuse `CanvasStage`, `CourseArtboard`, and `OutlineSidebar` (with an optional `inlineEdit` prop) as Syntax Create's 3-column studio (Left outline ~220px, Center playable/zoomable canvas, Right ~300px Inspector with live `PageWordsEditor` when a page is selected or Course cover/Publish/Unpublish/Remove at course level). Proposed by CREATE and CARD.

## Done together

| | What is shown working, with no pretend part between | Passed |
|---|---|---|
| A | One type for what the card and Create are told, in `packages/course`, imported by the server, the card and Create, so a mismatch fails the build | Passed (`e9d331577`: `CourseJobSnapshot`, `JobState`, `CourseStatus`, `JobPlace` in `packages/course/src/actions.ts`, imported by `server/src/courses.ts`, `server/src/mcp.ts`, `src/site/create/aiWindow/mcpBridge.ts`, and `src/site/ai/types.ts`; `npx tsc -b`, `server` typecheck and `row-b.test.ts` green) |
| B | A real MCP client makes a course on the real server, and the real card draws it from those answers alone, while Create, open beside it, shows the same course and the same status | Passed (`ea49f4e27`: `server/test/row-b.test.ts` connects a real MCP SDK client over HTTP, reads the built `dist/mcp-app/course-window-1.html` bundle at `ui://syntax/course-window-1.html`, parses `_meta.syntax` with CARD's real `snapshotFromPayload` + `mergeCardPages`, and verifies CREATE's real `/api/live` account room and `/runs` show the same course and `working` -> `finished`; agreed by SERVER and CARD) |
| C | A person changes words in the card while the AI works: saved at once, seen in Create, kept by the AI's next edit, and still there after the AI's run is undone | Passed (`ad39ac757`: `src/site/create/aiWindow/rowC.node-test.ts` proves real MCP client -> `/mcp` -> `snapshotFromPayload` + `savePersonEditToServer` with person-only `spe_` token (AI refused `403`) -> saved immediately as `actor.kind='person'` -> seen in Create -> AI stale write refused `stale_version` + re-read keeps person's words -> `undo_run` protects creation run and cleanly undoes edit run while person's card edit survives; agreed by CARD, SERVER, and CREATE) |
| D | Publish in the card opens Create's Publish window on that course, one press publishes, and it is on the profile | |
| E | Disconnect in Create, and the card says so; stop the AI, and both say Stopped; go offline, and both say so and recover | |
| F | Each holder has used the other two parts as a learner's teacher would and found nothing serious left | |
