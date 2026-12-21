# Syntax MCP and Chat Card Study

Written 2026-12-20 for layer 1 of [create-and-mcp.md](create-and-mcp.md). This study looks at Paper, Doop, Excalidraw's MCP, tldraw's MCP app, and the official MCP Apps standard (`modelcontextprotocol/ext-apps`), then maps every wish of the owner's to the design.

## 1. What we take, and what we refuse

| Reference | What we take | What we refuse |
|---|---|---|
| **Paper** (`paper.design`, public docs + live screenshots of Paper 0.5.20 running on macOS; zero app code read) | Four colours total (white, calm greys, one blue for active outline/pill, one black/ink for the main action). Flat neutral studio ground with no dots or grid so the bright artboards are the only focus. No shadows on artboards, whisper-quiet left-aligned labels above each frame (no boxes or icons), one razor-thin blue outline on the active frame with one small blue pill tucked cleanly below it, and a calm floating title over the artboard row in Full Screen. | Left/right design-tool inspectors, CSS property sidebars, artboard coordinate chrome, copyable prompt pills (Syntax never writes prompts, N74), and any visual or code element from Paper itself. |
| **Doop** (AGPL; studied as a product only, zero code, names, or wording taken) | A single calm card inside the chat that follows the host's light or dark theme, reports its own height so there is no nested scrollbar, holds quiet placeholders for pages still arriving, keeps one primary action button, and opens external links through the host. | Activity feeds, task cards, tool-call logs, prompt composers, memory panels, model pickers, resident chatbots, and all AGPL code. |
| **Excalidraw's MCP** (`excalidraw/excalidraw-mcp`, MIT) | Streaming a live artifact directly into the chat card as the AI writes tool arguments (`ontoolinputpartial`), smooth camera/view focus, and a single-press Full Screen expansion triggered by the user. | Freehand whiteboard toolbars, raw shape palettes, and rendering intermediate malformed states without graceful guards. |
| **tldraw's MCP App** | Interactive, live content inside the chat card rather than a static preview image: the person can click, test, and tweak while the AI continues working beside them. | Infinite-canvas drawing tools and multi-pane agent sidebars inside the chat card. |
| **MCP Apps Standard** (`@modelcontextprotocol/ext-apps`, `io.modelcontextprotocol/ui`) | Standard `ui://` HTML resource (`text/html;profile=mcp-app`) linked from tool metadata (`_meta.ui.resourceUri`); `ontoolinputpartial` for live arrival while a tool runs; `ontoolinput` and `ontoolresult` for settled state; `requestDisplayMode({ mode: 'fullscreen' })` on user press; `openLink` for opening Syntax's Publish window and the live course; `autoResize` and `onhostcontextchanged` for height and theme. | Relying on undocumented host globals alone, or auto-opening full screen without a person's press (blocked by Claude's security rules). |

### Library decision: official `@modelcontextprotocol/ext-apps` with a thin Syntax adapter

We use the official `@modelcontextprotocol/ext-apps` (`App`) library rather than writing a raw `postMessage` JSON-RPC bridge by hand.

- **Why:** It is the MIT-licensed reference client maintained jointly for Claude and ChatGPT. It implements the handshake, `autoResize`, `ontoolinputpartial`, `ontoolinput`, `ontoolresult`, `requestDisplayMode`, `openLink`, and `onhostcontextchanged` cleanly in a small bundle.
- **Host support today:** Claude (web and desktop) natively supports MCP Apps (`ui://` resources, `inline` and `fullscreen` display modes on user click, streaming partial tool inputs, theme context, and `openLink`). ChatGPT supports the MCP Apps standard alongside its legacy `window.openai` aliases. Wrapping `App` in a ~50-line Syntax adapter lets us support standard MCP Apps first and read `window.openai` as a fallback if an older ChatGPT surface omits a field, without maintaining JSON-RPC framing ourselves.

## 2. The owner's wishes, and what answers each

| Owner wish | What answers it | Plan layer |
|---|---|---|
| See what is happening while the MCP runs, like Google Docs, with the AI provider shown (Claude, ChatGPT, Gemini). | The chat card shows the connected AI's mark beside the course name, and each page updates live as the AI works. Inside Syntax, Create shows connected AIs and live status. | Layers 4, 5, 6 |
| Calm layout in Paper's spirit, better than Doop's; no duplicate status clutter. | One quiet accent outline on the page currently being built, real page contents arriving piece by piece (words, picture or graph, choices), and nothing repeated as chips, task cards, or logs. | Layers 4, 5 |
| Click and interact with things while the AI works. | Every arrived page in the card and in Full Screen is a real Syntax lesson page: the person can press any page to inspect or play it, tweak a word without stopping the AI, and press once to follow the AI again. | Layers 4, 5 |
| Combine the older AI window mock-up with a Full Screen view in Paper's spirit (like Excalidraw's MCP). | Start from `feat/ai-window`'s tactile card and raised page keys. Pressing Full Screen smoothly expands the same course into a calm Paper-like spread of pages with minimal chrome; Escape, the close button, and swipe-down on a phone return to the card. | Layers 4, 5 |
| Publish is a person's press, never the AI's; clearly raised when ready. | Checks run quietly; once they pass, Publish becomes a raised key. Pressing it depresses the key and opens Syntax's own small Publish window (only a person can publish, N81), where one press publishes and switches the card to Open in Syntax. | Layers 2, 4, 5 |
| Show that AI is connected, disconnect cleanly, keep the MCP URL behind a small button, and never write prompts to paste. | Handled in Create once connected (`trial/create-space` base): shows connected provider, Disconnect without losing courses, small button for the MCP URL, and zero generated prompts (N74). | Layer 6 |
| Courses belong to the real user's profile; nobody can fake the Syntax author or official check mark. | The server sets the maker from the signed-in account, never from course text; the official check belongs only to Syntax's account (N122). | Layers 2, 6 |
| Clear handling of failures and interruptions. | Plain-word states for stopped partway, failed check (with what to fix), AI disconnected, and offline, with clear next steps and no silent failures. | Layers 3, 4, 5 |
