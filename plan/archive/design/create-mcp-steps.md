# Create and the MCP: the steps to finish

The order of work for Syntax Create and the MCP, from 20 December 2026. Two builders work at once, MCP and STUDIO, and talk through one message board. Each step ends at a gate; nothing in the next step starts until the gate is passed. This page is the plan; [create-and-mcp.md](create-and-mcp.md) is the design and [create-together.md](create-together.md) holds what the earlier team agreed.

## Who does what

- **MCP** owns the data layer, the server's actions and MCP tools, the chat card and the canvas parts the card and Create share (`CanvasStage`, `CourseArtboard`, `OutlineSidebar`).
- **STUDIO** owns Syntax Create's screens: connecting an AI, your own courses (drafts and private ones), the course workspace and the Library's "made by you" place. It uses the shared canvas parts and asks MCP for any change to them.
- **The orchestrator** owns `AiWindowDevPage.tsx` (the pretend chat), merges, decisions in `plan/DECISIONS.md`, and showing the owner. The orchestrator also does the Community fixes.

## The message board

`../syntax-next-planning/board/CREATE-MCP-BOARD.md`, beside the checkout, never in the repository. Both builders read it at the start of every step and before touching a file the other owns; they write one grouped post per step, and a post whenever a shared shape changes (an action, a snapshot field, a canvas part's props). A question to the other builder is a post headed `ASK MCP` or `ASK STUDIO`; it is answered on the board before the asker relies on a guess.

## What holds through every step

- Only a person publishes (N81). The AI is never refused: when it wants a course published it asks the person, and that is a tool that always succeeds.
- Syntax never writes prompts for the person (N74). No ready-made "Ask AI" buttons.
- Only our own work ships. T3 Code, excalidraw-mcp, ext-apps and Skybridge are MIT: their code may come in with the notice kept and the blueprint naming it. Paper is closed: learn from using it and from its public docs, never its code. The owner's captures never enter the repository.
- Every step that changes what a person sees ends with pictures at 1440x900 and 390x844, light and dark, and the pretend chat at its real sizes where the card is involved.

## Steps

### Step 1. Agree the foundation (both, written, no product code)

MCP writes, on the board and then in `plan/blueprints/mcp.md`, a decision for each of these, with what was rejected:

1. **Skybridge or ext-apps.** The owner's first MCP prompt named Skybridge (alpic-ai/skybridge, MIT, a React framework for MCP Apps). Today the card uses `@modelcontextprotocol/ext-apps` directly. Try Skybridge in a trial for an hour and decide by what it does for us, how reliably it runs in Claude and ChatGPT, and how much code it removes.
2. **The card built on the core.** Today the card imports the site (`src/site/course/pages`, `kinds`, `ui/`) and its bundle is about 2.8 MB. Decide the smallest set the card needs to draw real pages and where it lives, so the card, Create and the `syntax-course` command build on the same core and nothing else.
3. **One place that directs the model.** How the AI is told to behave (server instructions, tool descriptions, how to build a good course) lives as plain text files in one folder, written as Agent Skills. Serve them through the instructions and tool descriptions every host reads, as MCP resources, and through the Skills over MCP extension (SEP-2640) where a host supports it. Check which hosts support it today from their own release notes. Changing how the model is directed is editing a text file.
4. **The session record.** For every course, keep what was asked and done: each AI run with the person's request in the AI's words, each step the AI took, each edit the person made, and each publish. The `runs` and `course_changes` tables hold most of this today. Add what is missing, and a `read_session` tool the AI uses to read it back in pages, the way an agent in T3 Code reads a thread.
5. **Asking the person to publish.** `prepare_publish` becomes a tool that always succeeds: it checks the course, opens the Publish window in the card and Create, and answers "asked the person". What the person chose reaches the AI through `read_session` and the course's status.
6. **What T3 Code teaches.** Read T3 Code (MIT) for how its tools are named, how a thread is read in pages, how it asks a person for something only they can give, and how its data is kept. Write down which ideas come over.

STUDIO, in the same step, writes on the board what it keeps and drops from: the older Create designs the owner prefers (`trial/create-space`), the Neon Create work on `feat/create-together`, and the Paper captures (`paper-study/notes.md`). It names every Create pop-up that the States panel cannot open yet.

**Gate:** the orchestrator reads both and agrees or changes them on the board. Decisions that shape the system go to `plan/DECISIONS.md`.

### Step 2. Small fixes the owner named (STUDIO)

1. Connect: when an AI is chosen and the page grows, the change is smooth, not a snap. Only that change.
2. The AI's button gets a quiet three-dot menu (`MenuPanel`) with one item, Copy MCP URL.
3. The Publish button ends pressed in after it is pressed, and stays in.
4. The States panel opens every Create pop-up.

**Gate:** pictures and a short recording of 1 and 3; the orchestrator checks in the running app.

### Step 3. The data layer and tools (MCP)

Build what step 1 decided: the session record, `read_session`, the always-succeeding publish ask, the folder that directs the model, and the card's smaller core. Tests for each, through the real MCP client where it matters. The 40-page sizes stay inside what a chat shows.

**Gate:** server, course core and app tests pass; the orchestrator runs a pretend AI session end to end.

### Step 3a. A public build Claude can use (MCP, first, before the rest of Step 3)

The owner wants to paste Syntax's MCP address into Claude (claude.ai, Settings, Connectors, Add Custom Connector) and have Claude make courses in Syntax for real, soon. So the first thing MCP does is host what already works, then keep it updated as Step 3 lands:

1. One build of the site (landing at `/`, the app at `/app/`) and the course server with its `/mcp` address, on this iMac, reachable from the internet over HTTPS through Tailscale Funnel. Funnel is already allowed for this machine (`tjninjas-imac.javanese-mercat.ts.net`, public ports 443, 8443 and 10000). Leave the machine's other Tailscale serves alone.
2. Sign-in works for a real person: the site's Clerk publishable key is in `.env.local`; the server's `CLERK_JWT_KEY` is Clerk's public key, read from the instance's JWKS, so no secret is needed. If something only the owner can give is needed, ask the orchestrator; never ask the owner.
3. The data lives in a lasting database on disk (`DATABASE_URL` or the server's own PGlite folder), outside the checkout, with a backup copy each day.
4. It restarts by itself if the machine restarts or the process stops, and its logs go to one file.
5. `docs/running/` says how it runs, in a few lines.
6. Proved end to end: a real MCP client connects to the public address, signs in through OAuth, calls `create_course`, the course appears in Create on the public site, and the person publishes it there.

**Gate:** the orchestrator connects Claude to the public address and makes a course; then the owner gets the address.

### Step 4. Your own courses (STUDIO)

A course you make need not be published. Create lists your drafts and private courses; you can open one, play it yourself, edit it and publish it later. The Library shows the courses you made in their own place. Pictures first, from a trial.

**Gate:** the owner sees the pictures before it is built.

### Step 5. The chat card, finished (MCP)

The card on the core, with the good parts of the older large window (`feat/ai-window`) and the way excalidraw-mcp draws as it streams. It is right at every real size: inline, the side panel from 320 to 720, a phone inline and full screen. It shows the AI at work the Paper way, on the page it is touching. Only the newest card is alive (create-together.md, point 9).

**Gate:** the owner opens the pretend chat.

### Step 6. The course workspace (STUDIO, with MCP's canvas parts)

Open a course and work on it like Paper: the outline, the page at a readable size, click a page to try it or edit it in place, and the AI's presence on the page it is changing. A phone shows the outline as a list, one page at full size and the editor in a Sheet. The agentic motion (the AI at work) comes from an openly licensed library only if one is clearly better than our own, with its notice kept. Pictures first, from a trial.

**Gate:** the owner sees the pictures before it is built, then opens it.

### Step 7. Merge and publish

The orchestrator merges into `feat/core-app`, records the decisions, runs every check, publishes to the owner's link, and opens a pull request into `next`.
