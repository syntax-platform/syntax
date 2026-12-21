# Syntax MCP Card Research

Research for redesigning Syntax's MCP App course card inside Claude, ChatGPT, and other MCP Apps hosts.
Ideas and principles only: no code, words, or visuals copied from any reference.

---

## 1. Mobbin MCP: Why It Is the Gold Standard

Sources:
- Mobbin MCP official page: https://mobbin.com/mcp
- Mobbin MCP guides & reviews (Contrast UX, Griffin Wooldridge, Gumloop, DesignerUp)

What makes Mobbin's MCP feel effortless while most MCPs feel clunky:

1. **Glanceable, horizontal-first inline galleries (never a vertical scroll trap).**
   In chat, Mobbin renders a crisp horizontal strip of real shipped screens you can flick sideways. It never drops a tall, internally-scrolling box that steals your mouse wheel or thumb while you scroll the chat thread.
2. **Every tool call produces a purpose-built artifact.**
   `search_screens` renders a visual grid/strip; `search_flows` renders a sequential filmstrip; `list_collections` renders a tidy shelf; `save_content` and `add_comment` give calm, immediate confirmation. Nothing falls back to raw JSON or a one-size-fits-all giant widget.
3. **Dual-layer payload (tiny for the model, rich for the person).**
   The model receives compact structured metadata and low-resolution previews so context stays small. The human sees crisp, high-craft UI rendered by the host, with canonical deep links (`mobbin_url`) to open the full product when needed.
4. **Grounded, structured model steering.**
   Mobbin's tool descriptions and results steer the AI toward real patterns (annotations on why a screen works, exact taxonomy, clear next steps) so the model stops guessing and outputs high-taste work on the first try.
5. **Effortless auth and host integration.**
   Hosted Streamable HTTP + OAuth 2.1, zero local setup, and native respect for the host's light/dark theme and viewport width.

### What Syntax Takes from Mobbin
- **Horizontal filmstrip for pages and courses** inside inline chat: quick view of every page as it is made, flick sideways, zero vertical scroll hijacking.
- **One designed card per tool call**: `list_courses`, `list_kinds` / skills, `read_outline`, `check_course`, `create_course`, `edit_course`, `undo` / `redo`, `publish_course` each get their own tailored, compact visual state.
- **Tiny model payload, rich human UI**: keep `_meta.syntax` carrying the snapshot while model text stays short.

---

## 2. Excalidraw MCP & Official MCP Apps Examples

Sources:
- `@modelcontextprotocol/ext-apps` (v2.2.0, installed in repo `node_modules/@modelcontextprotocol/ext-apps`)
- MCP Apps Specification (`2026-01-26`): https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx
- Official examples (`quickstart`, `map-server`, `pdf-server`, `basic-server-react`): https://github.com/modelcontextprotocol/ext-apps/tree/main/examples
- Excalidraw MCP App architecture (GitHub `excalidraw-mcp-app`, Claude Connectors)

Key lessons from Excalidraw MCP and official `ext-apps` examples:

1. **Smooth incremental streaming without flicker (`tool-input-partial`).**
   Excalidraw avoids re-mounting the whole UI on every partial chunk. It diffs incrementally so new elements appear calmly while the rest stays rock-steady.
   *For Syntax:* As `create_course` or `edit_course` streams pages in, existing pages never jump; each newly arriving page **pixelizes in** cleanly on its own tile and stage.
2. **Explicit inline vs. fullscreen separation.**
   Inline mode is compact and bounded with card radii (`border-radius: 18-22px`) and auto-reported height (`ui/notifications/size-changed`). Fullscreen strips outer chrome (`border-radius: 0`), expands into a calm workspace, and returns cleanly on `Escape` or host close.
3. **State persistence across host re-renders.**
   Inline chat widgets can remount as you scroll long threads. Good MCP Apps persist view state (`useViewState` / `localStorage` keyed by course/checkpoint) so the person's active page, solved answers, and Follow toggle never reset unexpectedly.
4. **Where Excalidraw's pattern does NOT fit Syntax.**
   Excalidraw is a drawing canvas, so pan/zoom/hand toolbars make sense there. Syntax's previous card copied that canvas-tool-rail pattern — which made a **course player** feel like a cramped Figma clone. Syntax must feel like a **small, beautiful player of the course**, never a tool panel.

---

## 3. MCP Apps Specification (`io.modelcontextprotocol/ui`)

Verified directly against `node_modules/@modelcontextprotocol/ext-apps/dist/src/spec.types.d.ts` (protocol version `2026-01-26`):

| Mechanism | Method / Field | How Syntax Uses It |
|---|---|---|
| Tool identity | `hostContext.toolInfo.tool.name` | One single-file bundle renders a bespoke state for every tool call (`list_courses`, `list_kinds`, `check_course`, `create_course`, `edit_course`, `publish_course`, etc.). |
| Display modes | `McpUiDisplayMode`: `"inline" \| "fullscreen" \| "pip"` | Inline = compact mini player + filmstrip. Side panel (`fullscreen` at 420-680px width) = single-column full player with working Publish sheet. Full screen (`fullscreen` at 900-1440px) = calm Lesson Rail + centered 640px player. Phone (`390px`) = 1:1 mobile player with bottom safe-area inset above chat reply bar. |
| Switching modes | `app.requestDisplayMode({ mode })` | **Show Preview** button requests `fullscreen` (opening side panel or full screen depending on host); `Escape` or Back returns to `inline`. |
| Height reporting | `ui/notifications/size-changed` | Inline cards report their exact natural height and NEVER use internal vertical scrollbars, eliminating the chat scroll trap. |
| Live streaming | `ui/notifications/tool-input-partial`, `tool-input`, `tool-result`, `tool-cancelled` | Drives the pixelize-in arrival animation as pages stream, locks in real version on result, and shows calm stopped state on cancel. |
| One-line AI prompt & Publish | `ui/message` (`app.sendMessage`) | Powers both the 1-line "Tell Claude..." bar on the card and sending the person's Publish permission (`allow_publish` guide) into chat. |
| Silent context sync | `ui/update-model-context` | Silently informs the model when the person edits words in place (`person_edit`) or switches versions/pages, without cluttering chat. |
| App-only tools | `_meta.ui.visibility: ["app"]` | `person_edit`, `allow_publish`, `take_back`, and version inspection run directly from the card without bloating the model's tool list. |
| Host theming & safe areas | `hostContext.theme`, `hostContext.safeAreaInsets`, `hostContext.containerDimensions` | Syncs Syntax's light/dark tokens (`data-theme`) and clears phone notches and bottom chat composer bars. |
| Skills visibility | `io.modelcontextprotocol/skills` (SEP-2640) | `server/src/mcp.ts` already serves `SKILLS` (`make-a-course`) and `GUIDE_TOPICS`. Surfacing them inside the card lets the person see the exact craft rules their AI is following. |
