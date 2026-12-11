# The course editor, rewritten inside Syntax (N63)

Status: decided 2026-12-11; research running. This replaces the "inside a course", "big cut" and "preview" steps of `monorepo.md`. Its data layer section (one checked document per course, an ordered change log, one door for the editor, AIs, the CLI and the MCP) still holds, and so does `packages/course` as the one core.

## What the owner asked

See N63 in `plan/DECISIONS.md` for the owner's words. In short: rewrite it, with the original as reference, only the features we want, properly, looking good; research completely; the editor lives in Syntax and the old Canvas leaves the repo.

## Order

1. **Remove the old Canvas** from the repository (`canvas/`). It stays in git history and in the archived fork.
2. **Research**, five studies, each a file in `plan/research/editor/`:
   - `doop-client.md`: every feature of Doop's editor, how it is built, keep, rebuild simpler or drop.
   - `doop-server.md`: auth, sync, data, history, MCP; a proposed minimal server.
   - `products.md`: how other products let authors build lessons; a recommended author experience.
   - `tech.md`: canvas, sync, server and front-end choices; where the editor fits in the website; a load budget.
   - `ai-and-look.md`: AIs over MCP and the read-only AI steps panel; Syntax's tokens and components for the editor.
3. **The plan:** this file grows a screen-by-screen plan (every element, where it sits, what clicking it does, which component it uses), the server and its MCP tools, and the build order in small PRs.
4. **Build**, in small PRs into `next`, each with a preview link and screenshots.
