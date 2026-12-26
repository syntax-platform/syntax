# Syntax dev fixtures and isolated state

Load this reference only to set a learner's progress, add States presets, or look at what `.syntax-dev/` holds. To put a course in or change a setting, use the commands in [SKILL.md](../SKILL.md).

## Isolated browser storage (`syntax-dev/`)

Every Dev page runs `src/site/core/dev/devHomeScript.ts` before the app boots. It intercepts `localStorage` and `sessionStorage` so all keys live under the `syntax-dev/` prefix. Nothing done in Dev can read, overwrite, or clear a real account's saved progress.

## Built-in States presets

`src/site/core/dev/devStates.ts` defines real, repeatable presets for Sign In, Welcome, Home, Library, Course, Create, Community, and Problems. Each preset starts a fresh dev account, writes real Syntax courses (`courses/`), and opens the target route.

Open one at `/?state=<id>`, or open the panel with `Ctrl + .` or **States** in the site menu. If a screen state you need is missing, add a preset in `src/site/core/dev/devStates.ts` (`dev-states.test.tsx` verifies coverage).

## A learner's progress

- In the browser: load `src/site/core/dev/savedWork.ts` from the dev server to save specific courses at chosen lesson progress points.
- In Vitest tests: use `src/site/__tests__/savedCourses.ts` to seed real courses without duplicating fixtures.
- For sample progress previews: add `?homePreview=forty-samples` when testing high-count Home and Profile layouts.

## Isolated course server state (`.syntax-dev/`)

When `npm run dev` starts, `scripts/dev-server.mjs` launches `server/src/main.ts` against an isolated database inside `<worktree>/.syntax-dev/` (held under an exclusive lock `dev-lock.sqlite` so two dev servers never corrupt the same folder).

- `shown/` holds what was chosen for this checkout and the courses put in it (`scripts/dev-setup.mjs`). It can change while Dev runs, through its commands.
- Stop the dev server before deleting or inspecting files in `.syntax-dev/`.
- To reset local server state cleanly, stop `npm run dev` and remove `.syntax-dev/` inside your worktree only. Never touch another checkout's `.syntax-dev/`.
- For backend behavior checks, prefer `server` tests (`cd server && npm test`) or real `callAction` requests over manual database edits.
