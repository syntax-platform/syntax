# How Doop works (the base of Syntax Canvas)

Read from syntax-platform/syntax-canvas at 3266fab (Doop 0.18.0 plus Syntax's commits), 2026-12-11. Doop is open source; nothing here is private.

## Size

About 1,960 files. Server 67k lines, shared 10k, web client 105k, tests 109k, plus a desktop app (Tauri), iOS and Android apps, a CLI, and plugins for Chrome, VS Code, Cursor, Claude and ChatGPT.

## The model

- **Canvas** (`canvases`): a document with a name, an owner, ordered `pages` (jsonb), link sharing, an optional workspace and folder, and a preview frame.
- **Page**: an entry in the canvas's `pages` list. Frames carry `pageId`.
- **Frame** (`frames`): an artboard at x, y, width, height that holds one HTML document (`html` text). It also has a z order, rotation, hidden and locked flags, and an `approval` (sign-off for development).
- **Frame versions** (`frame_versions`): the HTML a burst of edits replaced. It is append-only and pruned, and can be restored over REST and MCP.
- **People**: `canvas_members` with a role (edit, comment, view), workspaces with members and seats, folders with grants, user groups. Link sharing can be view, comment or edit.
- **Around the frames**: comments (on a frame or an element, stamped with `data-doop-id`), assets and fonts, components and libraries, design tokens and themes, guides, prototypes.
- **AI**: tasks (a board of cards for agents), agent keys, a "resident" agent that runs on the server using the person's own model account (`model_accounts`: a ChatGPT subscription over OAuth, or OpenAI, Anthropic, Gemini, OpenRouter and other keys), custom agents, skills, guidelines, decisions and memory. Local agents (Claude Code, Codex) connect from the desktop.
- **Outside services**: Slack, Linear, GitHub, Stripe billing, outbound webhooks, Storybook import, design sync (`/ingest`), a community gallery, and live activities (iOS).

## How a change travels

1. A person (REST) or an agent (MCP, or the resident agent's tools) calls the action layer (`server/actions.ts`, 4,200 lines).
2. The action checks the role (`canvasRole`, `access.ts`) and writes through `server/store.ts`. The store is an in-memory mirror of held canvases over Postgres, and the server is the authority. Writes are whole frames: set, append (streaming), or edit by string patch. A save against an older `updatedAt` is a conflict, not a merge. Undo is a journal (`journal.ts`).
3. The store broadcasts to the canvas's WebSocket room (`frame:created`, `frame:updated`, `frame:streaming`, `frame:deleted`, `canvas:pages` and others). Every open browser re-renders the frame. This is "you see the AI change it live".
4. After the commit, the event bus (`server/events.ts`) tells people who are not in the room: email, webhooks.

The room's incoming messages are checked with zod (`shared/roomSchemas.ts`). A message that does not parse is dropped.

## How a frame is drawn

`src/components/FrameView.tsx` puts each frame in an `<iframe sandbox="allow-scripts">` with a fixed bootstrap `srcDoc`. The frame's HTML is sent into the iframe, which runs scripts but has an opaque origin. Thumbnails, screenshots and exports render the same HTML in a headless browser (`renderBrowser.ts`).

## How AI connects

- **The other way in**: an outside assistant adds Doop's MCP server. Claude gets a connector install link (`claude.ai/customize/connectors`, with the URL prefilled) or a desktop extension. ChatGPT gets its plugins page and a guide; it has no prefill. Cursor and Codex have their own steps. Every one of these needs a public URL; localhost cannot be reached by those clouds.
- **Inside**: the resident agent runs on the person's connected model account.

## What this means for Syntax

- What Doop does well is exactly what course making needs: live multiplayer frames, an agent's edits appearing as it works, versions, comments, roles, a server that is the single authority, and checked room messages.
- What Doop has that courses do not need is most of the code: integrations, mobile apps, plugins, the design-tool features (components, tokens, prototypes, Storybook, guides) and the gallery.
- A frame holds HTML, but a Syntax course page is data checked by the course core. The core has to be the only thing that changes a page, and Canvas has to draw pages with Syntax's own renderer.
