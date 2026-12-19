# Technology for the course editor rewrite

Status: research, 2026-12-11. Author: research sub-agent (technology angle). Nothing here is decided; the owner and the orchestrator decide.

Updated the same day for the owner ruling: **the editor lives inside the Syntax website (`src/`), and `canvas/` leaves the repository** (readable in git history and in the archived fork).

## How this was researched

- Versions and licences: `npm view <package> version license` on 2026-12-11 (results in the tables).
- Bundle sizes: minified plus gzip figures as published by each project or measured by bundlephobia and pkg-size style tools in 2025 and 2026. They are rounded and marked "about"; section 5 says how to replace them with our own CI numbers.
- The repository: `package.json`, `canvas/package.json`, `plan/design/monorepo.md`, `src/site/clerkSync.ts`, `src/site/cloudSchema.ts`, `src/site/SiteApp.tsx`, `src/site/deprecated/canvas/canvasLink.ts`, `canvas/server/courses.ts`, `.github/workflows/release.yml`.
- Licences quoted below must be re-read from the source on the day a dependency is added; licence terms change (tldraw changed twice in two years).

## 0. What Syntax has today (the starting point)

- **The website is fully static.** `release.yml` builds with Vite and deploys to GitHub Pages (Stable at `syntax-platform.github.io/syntax`, Dev pushed to the `syntax-dev` repo's `gh-pages`). There is no Syntax server and no API route in the site.
- **Sign-in is Clerk in the browser** (`src/site/clerkAuth.tsx`, `clerkLazyUi.ts`, Clerk UI loaded lazily).
- **"Cloud sync" is Clerk `unsafeMetadata`** (`src/site/clerkSync.ts`, `cloudSchema.ts`): progress, preferences and activity are packed into the user's metadata and kept under Clerk's 8 KB limit (line 118). That is fine for learner progress, and unusable for course documents (size, no history, no permission check, writable by the client).
- **Routing is `wouter`** in `src/site/SiteApp.tsx` with a route parser and a loading fallback, so lazy routes already have a home.
- **The course core is `@syntax-platform/course`**, a git dependency (pinned commit) and also `packages/course/` in this repo. `canvas/server/courses.ts` calls `applyOps(doc, ops, kinds)` and `checkCourse`. The core is plain TypeScript, so it already runs in both browser and Node.
- **The old server (`canvas/server`)**: Express 5, `ws`, drizzle on Postgres (PGlite in dev), Better Auth bridged to Clerk with `jose`, MCP SDK, S3 client, a headless renderer. All of this goes away with `canvas/`; the parts we need (course rows, op log, MCP tools) are rewritten small.
- React is **18.3.1** in the site. React 19 is a separate upgrade (section 4).

Consequence: the editor needs a server for the first time in the website's life. Everything below is shaped by "add the smallest server that can hold course documents, check changes with the core, push them live and speak MCP".

## 1. The infinite canvas

Requirement: each course page is a window drawn by the course renderer as a **real React component** (no iframe), placed on a pannable, zoomable surface, with selection, drag, snapping and live updates. Learners must never download it.

| Option | Version, licence | Size (min+gz, about) | Fit |
| --- | --- | --- | --- |
| tldraw SDK | 5.7.0, "SEE LICENSE IN LICENSE.md" (tldraw licence) | about 500 to 700 KB with its UI; about 350 KB for the editor core | Excellent engine (custom shapes can render any React, camera, snapping, multiplayer via `@tldraw/sync`). **Licence is the problem**: since v3 the SDK is source-available, production use needs a licence key; without one, a "made with tldraw" watermark is shown (free hobby key) and commercial use needs a paid business licence. Licence keys are checked in the client. Also, a page window would be a custom shape inside tldraw's store, so tldraw's own document model competes with our course document. |
| React Flow / xyflow | `@xyflow/react` 13.1.0, MIT | about 50 to 60 KB | Nodes are plain React components, viewport with pan, zoom, minimap, fit view, snap to grid, selection, `onlyRenderVisibleElements`. Built for node graphs (edges, handles) but works fine with zero edges. Mature (years of production, xyflow GmbH, paid "Pro" only for examples). State can be fully controlled from our store. |
| Excalidraw as a library | `@excalidraw/excalidraw` 0.18.1, MIT | about 1 MB plus fonts | A whiteboard, drawn on `<canvas>`; elements are drawn shapes, not React. Embeddables are iframes. Wrong model. |
| Konva / react-konva | konva 10.14.0, MIT | about 55 KB plus react-konva | Draws to `<canvas>`; React components cannot be nodes without HTML overlays. Wrong model for real DOM pages. |
| Custom viewport | our code, about 3 to 6 KB | | One `transform: translate(x,y) scale(z)` on a layer, pointer handlers for pan and zoom (wheel, pinch, space drag), page rects in world units, snapping to edges and centres of other pages, culling off-screen pages. About 400 to 800 lines with tests. We own every edge case (trackpad zoom on Safari, text input inside a scaled layer, focus, accessibility). |

Notes that decide it:
- Real DOM inside a CSS transform is what xyflow and the custom approach both do; text stays crisp if the zoom is applied to the layer and pages re-render at zoom stops, or use `zoom` level snapping (both techniques are known from xyflow and Figma-like web apps).
- Doop's windows were iframes for isolation. Our pages are rendered by our own course renderer, so isolation is not needed and an iframe-free tree means one React context, one store, shared design tokens.

**Recommendation:** start with a **custom viewport** (small, owned, matches "simplicity" and "no motion loss"), keeping xyflow as the fallback if selection boxes, minimap and keyboard handling grow past about a week of work. Reject tldraw for the licence key and the competing document model, Excalidraw and Konva for drawing to `<canvas>`.

## 2. Real-time collaboration and sync

Requirement: the course is **one checked document plus an ordered change log**. The server runs the core; it may **refuse** a change or **return a fix**. AI edits (over MCP) must appear live in every open window. Presence (who is here, cursors, selection) is wanted.

| Option | Version, licence | Fit with a server-checked document |
| --- | --- | --- |
| Own op log over WebSocket | our code | Exact fit. Client sends `{baseVersion, ops}`; server loads the doc, runs `applyOps` plus `checkCourse`, either commits (new version, broadcast ops) or rejects with the reason and a suggested fix. Clients apply optimistically and rebase pending ops on the confirmed stream (the classic "server authoritative, client prediction" model used by Figma and Replicache). The old Canvas already works this way, so the protocol is known. |
| Yjs | 13.6.33, MIT, about 20 KB | A CRDT: every change merges, nothing can be refused. Validation would have to happen after merge and be undone by a new change, which fights "the core may refuse". Great for free text inside a field; overkill for structured ops. Hosting via y-websocket, Hocuspocus (MIT) or y-sweet. |
| Automerge | 3.5.0, MIT, WASM about 300 KB+ | Same CRDT problem as Yjs, heavier. |
| Liveblocks | `@liveblocks/client` 3.25.2, Apache-2.0 client, paid hosted service | Storage is a CRDT-like hosted store; server-side checks only through webhooks after the fact. Vendor lock and price per monthly active user. Good for presence only. |
| Replicache / Zero (Rocicorp) | Replicache now free and open source; Zero is the successor, Apache-2.0, still young | Replicache's model (client mutators, server re-runs them authoritatively, rebase) is exactly ours, but it brings its own pull/push protocol and a KV store; Zero is a Postgres-sync engine with its own server (zero-cache). Large dependency for one document type. Worth copying the ideas, not the code. |
| ElectricSQL | Apache-2.0 | Read-path sync of Postgres shapes to clients; writes go through your own API. Solves "stream rows to clients", not "check and refuse a change". |
| PartyKit | MIT, now part of Cloudflare | A Durable Object per room with WebSockets. A good **host** for our own op log (one room per course), not a sync model. |

**Recommendation:** **our own op log over WebSocket**, one room per course, server authoritative, with optimistic client apply and rebase. Presence (cursors, selection, who is here) is ephemeral, sent on the same socket and never stored. If later a lesson needs shared free text editing, embed Yjs for that one field only. Rejected: Yjs and Automerge as the main model (cannot refuse), Liveblocks (vendor, after-the-fact checks), Zero and ElectricSQL (big engines for one document type), Replicache (good model, extra protocol).

## 3. Server

### Framework (Node 26)

| | Version, licence | Notes |
| --- | --- | --- |
| Express | 5.3.0, MIT | Known, slow-ish, middleware style, no types for bodies, WebSocket needs `ws` beside it. |
| Fastify | 5.12.9, MIT | Fast, schema validation, plugin system; Node only. |
| Hono | 5.0.1, MIT, about 15 KB | Web-standard `Request`/`Response`; runs on Node (`@hono/node-server`), Bun, Deno, Cloudflare Workers, Vercel and Netlify functions **unchanged**. Has WebSocket helpers per runtime, zod validation, RPC types shared with the client. |

**Recommendation: Hono.** It keeps the choice of host open (section 7), its handlers are tiny and typed, and the client can import route types. Fastify is the runner-up if we commit to a long-lived Node process and want its plugin ecosystem.

### Database

Postgres with **drizzle-orm** (already used in `canvas/`, MIT, type-safe, migrations by drizzle-kit). Tables: `courses` (id, owner, title, cover, current version, current doc JSON), `course_ops` (course id, version, author, ops JSON, created at; unique on course id plus version, which is also the concurrency lock), `course_members` (course, user, role), `published` (course, page, version). Snapshots every N ops if replay grows slow. PGlite (`@electric-sql/pglite`) stays useful for tests and local dev. Hosted Postgres options: Neon (serverless driver over HTTP, works from edge functions), Supabase, or Postgres on the review box.

### The course core on both sides

`@syntax-platform/course` is plain TypeScript with no DOM use, so the client imports it to predict and the server imports the same version to decide. Rule: **the version of the core is part of the protocol**; the socket handshake sends the core version and the server refuses a mismatched client with "reload". Move the dependency from a pinned git URL to the workspace package `packages/course` so both sides always build from the same source.

### Auth: Clerk only, Better Auth dropped

`@clerk/backend` 3.38.1 (MIT): `verifyToken()` (or `authenticateRequest()`) checks the session JWT from the `Authorization` header with the instance's JWKS (networkless with a PEM public key). The browser gets the token from `useAuth().getToken()`. For WebSockets, send the token in the first message (or as a short-lived query parameter) and re-verify on refresh, since Clerk session tokens last about 60 seconds. MCP clients use a Clerk OAuth app (Clerk can act as the OAuth provider for MCP) or personal access tokens we issue and store hashed. Better Auth, its OAuth provider plugin and the `jose` bridge are deleted.

## 4. Front end

- **React 19 with Vite.** The site is on React 18.3.1. React 19 brings `use`, Actions, `ref` as a prop, better `useSyncExternalStore` and the React Compiler. Upgrade the whole site once (Clerk 6 and Radix support 19) rather than running two Reacts. Not a blocker for starting.
- **State:** the course document and pending ops live in **one external store read with `useSyncExternalStore` and selectors**; the site already uses this pattern (`clerkSync.ts`). **Zustand** 5.1.0 (MIT, about 1 KB) is the easiest way to get that with selectors and devtools; Jotai 3.1.0 (MIT) suits many small independent atoms (good for viewport and UI state, worse for one big document); signals (Preact signals) bypass React rendering and fight React 19. Recommendation: Zustand for the document store and editor UI state, nothing else.
- **Forms for the page inspector:** inspector fields are generated from the course core's kind schemas (zod 4 is already a dependency). Each field change becomes an op, so no form library is needed: small controlled field components bound to ops, validated by the same zod schema. If a large multi-step form appears later, use TanStack Form (MIT) which works with zod.
- **Primitives:** the site already uses `@radix-ui/react-dialog` and `vaul`; canvas used about a dozen Radix packages. **Radix** (MIT) is mature but slow-moving since the WorkOS acquisition; **Base UI** 1.9.0 (MIT, by Radix, Floating UI and MUI authors) is stable since 1.0 and actively developed; **Ark UI** 5.40.3 (MIT) is built on Zag state machines, framework agnostic, heavier. Recommendation: keep Radix where it already is, use **Base UI** for new editor primitives (menu, popover, select, tooltip, context menu), behind our own wrapped components so the choice can change.
- **Icons:** `lucide-react` (ISC, tree-shakes per icon) is already in both apps; keep it, plus the site's own `FrameIcons.tsx`.
- **Sharing design tokens and player components:** with the editor inside `src/`, sharing is just imports. Put the editor under `src/editor/` and import the course renderer and tokens from where they live in `src/site/`. Only if a second app ever needs them, extract `packages/ui` as an npm workspace. Keep one tsconfig path alias (`@site/*`, `@editor/*`) to make boundaries readable, and add an import rule (ESLint `no-restricted-imports` or a small check in `scripts/`) that **nothing in `src/site/` imports from `src/editor/`**, so learner chunks cannot pull editor code.

## 5. Speed

Budget (first screen, compressed, measured on the production build):
- **Learner routes: unchanged by the editor.** Zero editor bytes in any learner chunk. Enforced, not hoped for.
- **Editor first screen (course list):** under 150 KB of editor JavaScript on top of the shared site chunks.
- **Editor inside a course (canvas, one page window, inspector):** under 300 KB total JavaScript compressed for that route, CSS under 40 KB.
- Interaction: pan and zoom at 60 fps with 50 pages on the canvas (culling off-screen pages); an op round trip under 150 ms on the same continent.

How:
- `React.lazy(() => import('./editor/EditorApp'))` on a single `/edit/*` route in `SiteApp.tsx`; Vite makes it a separate chunk tree. Course ops and the socket client load only there.
- Heavy optional parts (KaTeX editing, image tools, the AI panel) as further lazy chunks.
- CI: `vite build` writes a manifest (`build.manifest: true`); a small script in `scripts/` sums gzip and brotli sizes per entry and per route chunk group, fails the job if a budget is exceeded, and **fails if any learner entry's import graph contains a module under `src/editor/`**. `size-limit` (MIT) can do the byte part if preferred; `rollup-plugin-visualizer` for humans on demand. Lighthouse CI or a Playwright run (already a dev dependency) records load time on the preview build.

## 6. Recommended stack

- **Editor inside the website, lazy `/edit` route.** One app, one sign-in, one set of tokens; learners never download it because of the route split and the CI import check. Rejected: a separate editor app (two deploys, duplicated shell), the old `canvas/` client.
- **Custom canvas viewport (CSS transforms), xyflow as fallback.** Pages are real React components from the course renderer; a few hundred owned lines beat adopting a graph or drawing library. Rejected: tldraw (licence key, own document model), Excalidraw and Konva (`<canvas>` drawing, not DOM).
- **Own op log over WebSocket, server authoritative.** Only this lets the core refuse a change or return a fix before anyone sees it; it is the model the old Canvas proved. Rejected: Yjs, Automerge (cannot refuse), Liveblocks (vendor), Zero, Replicache, ElectricSQL (large engines for one document).
- **Hono server, TypeScript, same course core as the client.** Runs unchanged on Node, Workers or functions, so the hosting choice is not locked in. Rejected: Express (old style, no portability), Fastify (Node only; fine but not needed).
- **Postgres plus drizzle.** Known from Canvas, typed, PGlite for tests. One row per course plus an op table whose unique (course, version) key is the concurrency lock.
- **Clerk everywhere, `@clerk/backend` on the server.** One identity for site, editor and MCP; Better Auth and the bridge are deleted.
- **React 19, Zustand, zod-driven inspector, Base UI for new primitives, lucide icons.** Small, current, already partly in use. Rejected: signals (fight React), form libraries (ops replace form state), Ark (heavier).
- **Size budgets in CI from the Vite manifest.** Numbers fail the build, and so does any editor import reachable from a learner route.

## 7. Where the server runs (owner ruling of 2026-12-11)

The site stays a static build on GitHub Pages. Course data, live sync and the MCP endpoint need a server next to it. Options:

| Option | Live sync | Cost and ops | Notes |
| --- | --- | --- | --- |
| A. **Cloudflare Workers plus one Durable Object per course** (Hono on Workers; PartyKit is this) | Native: the DO holds the socket room, keeps the doc in memory, applies ops serially, writes to Postgres (Neon or Hyperdrive) or DO SQLite | Free tier then small per-request cost; no machine to run | Serial per course for free (no lock code). MCP over streamable HTTP runs on Workers (Cloudflare ships MCP server helpers). The course core must avoid Node-only APIs (it already does). |
| B. **Small Node service** (Hono on `@hono/node-server`, `ws`) on Fly.io, Railway, Render or a VPS, Postgres beside it | Native, one process; several processes need Postgres `LISTEN/NOTIFY` or Redis to fan out | One always-on machine, about 5 to 10 USD a month; we run deploys and uptime | Closest to the old Canvas; easiest to debug; same code runs locally with PGlite. |
| C. **Serverless functions** (Vercel, Netlify) | Poor: no long-lived sockets; would need a third party (Liveblocks, Ably, Pusher) for live updates | Cheap | Splits the core check and the live push across vendors. Rejected. |
| D. **Supabase** (Postgres, auth, realtime, edge functions) | Realtime broadcasts rows, but checks would live in edge functions or SQL | Hosted | Duplicates Clerk; second auth system. Rejected. |
| E. The review box (Iris) | Works | Free | Not public infrastructure; fine for previews only. |

**Recommendation: A, Cloudflare Workers with a Durable Object per course, Hono as the router, Postgres (Neon) for durable rows, written so the same Hono app also runs as option B on Node.** A Durable Object is exactly "one authoritative room per course, ops applied in order", which is the hardest part of the sync design, and removes server operations work. Keeping the code runtime-neutral (Hono, web-standard APIs, drizzle with a swappable driver) means falling back to B is a deploy change, not a rewrite. Local development runs the Node build with PGlite, so nobody needs a Cloudflare account to work on the editor.

Endpoints, all under one origin such as `api.syntax...`:
- `GET/POST /courses` (list, create), `GET /courses/:id` (doc plus version),
- `WS /courses/:id/live` (ops, presence),
- `POST /courses/:id/ops` (same path for AI and scripts, without a socket),
- `POST /mcp` (streamable HTTP MCP; tools call the same op path, so AI edits appear live),
- `POST /courses/:id/publish`.

The site's `VITE_SYNTAX_CANVAS_URL` (`src/site/deprecated/canvas/canvasLink.ts`) becomes a `VITE_SYNTAX_API_URL`. CORS allows the Pages origins only; Clerk tokens carry identity.

## Open questions for the owner

1. Is a paid or hosted service acceptable (Cloudflare, Neon), or must everything run on machines the project owns?
2. Should the React 19 upgrade happen before the editor work starts (recommended) or after?
3. Should course documents ever be editable offline? If yes, the op log already supports it (queue and rebase), but the refusal UX needs design.
