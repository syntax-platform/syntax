# Syntax dev fixtures and isolated state

Load this reference only when seeding custom course libraries, adding States presets, or inspecting local `.syntax-dev/` state directly.

## Isolated browser storage (`syntax-dev/`)

Every Dev page runs `src/site/core/dev/devHomeScript.ts` before the app boots. It intercepts `localStorage` and `sessionStorage` so all keys live under the `syntax-dev/` prefix. Nothing done in Dev can read, overwrite, or clear a real account's saved progress.

## Built-in States presets

`src/site/core/dev/devStates.ts` defines real, repeatable presets for Sign In, Welcome, Home, Library, Course, Create, Community, and Problems. Each preset starts a fresh dev account, writes real Syntax courses (`courses/`), and opens the target route.

Open the panel with `Ctrl + .` or **States** in the site menu. If a screen state you need is missing, add a preset in `src/site/core/dev/devStates.ts` (`dev-states.test.tsx` verifies coverage).

## Seeding custom course libraries

- In the browser: load `src/site/core/dev/savedWork.ts` from the dev server (see `scripts/fill.mjs` for an example) to save specific courses at chosen lesson progress points.
- In Vitest tests: use `src/site/__tests__/savedCourses.ts` to seed real courses without duplicating fixtures.
- For sample progress previews: add `?homePreview=forty-samples` when testing high-count Home and Profile layouts.

## Isolated course server state (`.syntax-dev/`)

When `npm run dev` starts, `scripts/dev-server.mjs` launches `server/src/main.ts` against an isolated database inside `<worktree>/.syntax-dev/` (held under an exclusive lock `dev-lock.sqlite` so two dev servers never corrupt the same folder).

- Stop the dev server before deleting or inspecting files in `.syntax-dev/`.
- To reset local server state cleanly, stop `npm run dev` and remove `.syntax-dev/` inside your worktree only. Never touch another checkout's `.syntax-dev/`.
- For backend behavior checks, prefer `server` tests (`cd server && npm test`) or real `callAction` requests over manual database edits.
