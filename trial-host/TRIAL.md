# Trial: the chat card on Skybridge (2026-12-20, MCP builder). Never merged.

Question: should the card use Skybridge (alpic-ai/skybridge 2.1.3) instead of `@modelcontextprotocol/ext-apps` 2.2.0 directly?

What was done: `skybridge@2.1.3` installed; `src/site/create/aiWindow/skybridgeApp.tsx` puts the same `SyntaxCourseAppCore` on
Skybridge's `useToolInfo`, `useDisplayMode`, `useHostContext` and `getAdaptor`; `sky.html` + `vite.sky.config.ts` build it.
`trial-host/` is a small host made with ext-apps' own `AppBridge`: it sends partial input, input and a result with
`_meta.syntax` (four pages) to each bundle in headless Chrome and reads what the card shows.

Measured:
- Install: refused without `--legacy-peer-deps` (needs vite >= 7.3.1, we have 7.1.7, and a `nodemon` peer). Adds 97 packages,
  among them express, oclif, ink and `posthog-node` (telemetry for its command line). npm says ISC, the repository says MIT.
- Bundle, same node_modules: ext-apps entry 2,784,841 bytes (scripts 1,119,566); Skybridge entry 2,800,854 (scripts 1,135,579).
  Skybridge adds 16 KB and removes nothing: it is a layer over ext-apps' `App`.
- Code: the Skybridge entry is 60 lines, the same as `mcpApp.tsx`. Nothing in the card gets shorter.
- Both bundles drew the same four pages in the trial host, no errors (pictures in the MCP builder's report).
- What the card loses on Skybridge: partial and final input arrive as one `input` (the card cannot tell streaming from done);
  a refused tool (`isError`) shows as `success`; the result's `content` text is not exposed; `containerDimensions.width`
  is not exposed (only `maxHeight`); its server half is Express plus MCP SDK v2 `McpServer`, while ours is Hono plus SDK v1 with
  our own sessions, runs, auth and origin checks.
- What it would give: `window.openai` extras for ChatGPT (widget state, modals, files) and a dev tunnel. ChatGPT runs plain
  MCP Apps since 22 Feb 2026, and ext-apps 2.2.0 has its own React hooks and `setViewState`.

Verdict: keep ext-apps. Study Skybridge's `server/skills.ts` (MIT) for Skills over MCP.
