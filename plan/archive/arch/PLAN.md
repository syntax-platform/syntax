# The plan for Syntax's data layer and architecture rework

Refreshed 2026-12-21 for branch `arch/data-layer-v2` (continuing decision N101). Builds on the foundation already merged into `origin/feat/mcp-core` (single `saved.ts` key list, `packages/course/src/actions.ts`, `server/src/door.ts`, `src/site/core/server.ts`, starter course file) and executes the remaining slices cleanly without overlapping the parallel UI Overhaul branch (`feat/ui-overhaul-v3`).

## Slices

### Slice 0: Refresh the data and architecture audit
- Carry forward Railway hosting advice ([HOSTING.md](HOSTING.md)) and update [BOARD.md](BOARD.md), [MAP.md](MAP.md), and this plan against `origin/feat/mcp-core`.

### Slice 1: Unify progress, recency, finished lessons and course metadata
- Blueprint: `plan/blueprints/unified-progress-and-activity.md`.
- Put reading and writing of learner course progress, lesson finishes, recency, and derived metadata behind one authoritative course-state and activity store (`src/site/courses/courseStateStore.ts`) while keeping 100% lossless migration and full backwards compatibility with `syntax.site.progress.v1`, `syntax.home.recency.v1`, `syntax.lesson-activity.v1`, and `syntax.lesson.loop.v1`.
- Expose first-class derived fields and selectors for Library and Home:
  - `lastPlayedAt` (set only when a learner opens or finishes a lesson, distinct from viewing a course page or adding a course),
  - `createdAt` / `addedAt`,
  - `origin` (`'madeWithAi' | 'community' | 'builtin' | 'imported'`) so newly AI-created courses can surface first cleanly.

### Slice 2: Clean course and extension storage boundary
- Blueprint: `plan/blueprints/course-storage-boundary.md`.
- Introduce typed selectors and single-writer mutations in `src/site/courses/courseSelectors.ts` so callers do not dig into raw `syntax.site.extensions.v1` arrays or re-derive course metadata.
- Make official-course document resolution explicit and cleanly separated from `extensionToSiteCourse`, while preserving every existing exported type, signature, and behavior.

### Slice 3: Prune dead legacy Create / AI sprawl and modularize `SiteApp.tsx`
- Blueprint: `plan/blueprints/siteapp-and-legacy-prune.md`.
- Audit the import graph of `src/site/create/` (excluding active `space/`, `workspace/`, and `PageWordsEditor.tsx`) and `src/site/ai/`. Delete only genuinely dead, unreferenced legacy generations (`flow/`, `drafts/`, or dead remnants) and prove with tests that nothing live breaks.
- Extract self-contained hooks from `src/site/SiteApp.tsx` into `src/site/core/` and `src/site/frame/` (theme/color-mode sync, cloud/server sync, global keyboard shortcuts) while keeping edits in `SiteApp.tsx` minimal and preserving every route contract.

### Slice 4: Server data layer, MCP extension readiness and learner progress sync
- Blueprint: `plan/blueprints/server-learner-progress.md`.
- Integrate clean, self-contained server and package improvements from `refs/carried/mcp-extension-wip` where well-tested (such as stateless `last_ai_call_at` on `ai_connections` via migration `0010_ai_calls.sql` and door/presence cleanup).
- Add Postgres-backed learner progress storage (`learner_progress` table) exposed cleanly through `server/src/door.ts` (`read_progress`, `sync_progress`) and wired into the client sync layer so learner progress is no longer constrained by Clerk's 8 KB metadata ceiling.

## Guardrails

- **Zero UI overlap:** never edit `src/site/home/`, `src/site/library/`, `src/site/community/`, `src/site/connect/`, `src/site/create/space/`, `src/site/create/workspace/`, `src/site/create/PageWordsEditor.tsx`, or Profile / Profile menu.
- **Backwards-compatible exports:** additive fields and compatibility wrappers in `src/site/courses/` and `src/site/core/storage/` so `arch/data-layer-v2` and `feat/ui-overhaul-v3` merge cleanly.
- **Zero data loss:** every existing localStorage key migrates losslessly, and old readers keep working.
