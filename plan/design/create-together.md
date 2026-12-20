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

## Agreed

- **Row A (mismatches 1, 3, 7):** `JobState` (`working | finished | stopped`), `CourseStatus` (`draft | published`), `JobPlace`, `CourseWindowPage`, `CourseJobSnapshot`, `MCP_APP_RESOURCE_URI` (`ui://syntax/course-window-1.html`), and `MCP_APP_MIME_TYPE` live in `packages/course/src/actions.ts`, imported by server, card and Create. `aiName` is the free-form OAuth connection name. Server sends `CourseJobSnapshot` in `_meta.syntax` (UI-only, never bloating model text; full pages for <=12-page courses, touched pages + full outline for larger courses). Agreed by SERVER, CARD and CREATE.
- **Mismatch 2 (`ui://` resource):** `server/src/mcp.ts` serves `dist/mcp-app/course-window-1.html` at `ui://syntax/course-window-1.html` (`text/html;profile=mcp-app`) and links it via `_meta.ui.resourceUri` on the 8 course-touching tools. Agreed by SERVER and CARD.
- **Mismatch 4 (person edits from the card):** `POST /api/courses/:id/edit-token` (Clerk `personOnly`, refused `403` to AI tokens) mints a 15-min course-scoped `spe_` token accepted only by `POST /api/courses/:id/ops` as `actor: { kind: 'person', id: userId }` (no `runId`, broadcasts live to Create, survives `undo_run`). `CourseJobSnapshot.urls.ops` gives the card the exact `/ops` URL. Agreed by SERVER and CARD.
- **Publish and Create deep links (mismatch 5):** `#/create?publish=<courseId>` opens CreateSpace on that course with the Publish dialog open, and `#/create?course=<courseId>` opens CreateSpace on that course (`src/site/create/CreateApp.tsx`, `CreateSpace.tsx`, `createClient.ts`, `WelcomeGate.tsx`). Agreed by CREATE, CARD, and SERVER.
- **One shared page words editor and preview (mismatch 6):** `src/site/create/PageWordsEditor.tsx` (owned by CREATE) edits `lessonName`, `title`, `prompt`, `body`, `choices`, `pairs`, `items`, `sliders`, and `why` (with `compact` mode for the chat card), and `src/site/create/pagePreview.tsx` holds `KIND_NAMES`, `kindName`, `previewLine`, and `PageMiniPreview`. Agreed by CREATE and CARD.
- **Mismatch 8 (idle/stopped runs):** `/mcp` closes abandoned sessions after `idleMs` (15 min default, unref'd timer, no polling) and broadcasts `status: 'stopped'` on `/api/live`; Create and the card read `stopped` from the server only. Agreed by SERVER and CREATE.
- **Mismatch 9 (one MCP blueprint):** `plan/blueprints/mcp-server.md` merged into `plan/blueprints/mcp.md` (keeping all hardening rules, `_meta.syntax`, `ui://` bundle, and `spe_` person edit-token rules) and `plan/blueprints/mcp-server.md` removed. Agreed by CARD and SERVER.

## Done together

| | What is shown working, with no pretend part between | Passed |
|---|---|---|
| A | One type for what the card and Create are told, in `packages/course`, imported by the server, the card and Create, so a mismatch fails the build | Passed (`e9d331577`: `CourseJobSnapshot`, `JobState`, `CourseStatus`, `JobPlace` in `packages/course/src/actions.ts`, imported by `server/src/courses.ts`, `server/src/mcp.ts`, `src/site/create/aiWindow/mcpBridge.ts`, and `src/site/ai/types.ts`; `npx tsc -b`, `server` typecheck and `row-b.test.ts` green) |
| B | A real MCP client makes a course on the real server, and the real card draws it from those answers alone, while Create, open beside it, shows the same course and the same status | Passed (`ea49f4e27`: `server/test/row-b.test.ts` connects a real MCP SDK client over HTTP, reads the built `dist/mcp-app/course-window-1.html` bundle at `ui://syntax/course-window-1.html`, parses `_meta.syntax` with CARD's real `snapshotFromPayload` + `mergeCardPages`, and verifies CREATE's real `/api/live` account room and `/runs` show the same course and `working` -> `finished`; agreed by SERVER and CARD) |
| C | A person changes words in the card while the AI works: saved at once, seen in Create, kept by the AI's next edit, and still there after the AI's run is undone | Passed (`ad39ac757`: `src/site/create/aiWindow/rowC.node-test.ts` proves real MCP client -> `/mcp` -> `snapshotFromPayload` + `savePersonEditToServer` with person-only `spe_` token (AI refused `403`) -> saved immediately as `actor.kind='person'` -> seen in Create -> AI stale write refused `stale_version` + re-read keeps person's words -> `undo_run` protects creation run and cleanly undoes edit run while person's card edit survives; agreed by CARD, SERVER, and CREATE) |
| D | Publish in the card opens Create's Publish window on that course, one press publishes, and it is on the profile | |
| E | Disconnect in Create, and the card says so; stop the AI, and both say Stopped; go offline, and both say so and recover | |
| F | Each holder has used the other two parts as a learner's teacher would and found nothing serious left | |
