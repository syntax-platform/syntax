# Syntax

Syntax is an open interactive learning platform. A lesson is something you do, not something you read: you see an idea, touch it, get it wrong, and the lesson tells you exactly why. A Hono + Drizzle + Postgres + MCP course server (`server/`) pairs with a React/Vite web app (`src/site/`) and a shared course rulebook (`packages/course/`) so a teacher, a student, or a small AI can build courses that look and work like the best.

This rebuild lives on `next`. The original app, the example of what the owner wants, stays untouched at the tag `baseline-original` and on `main`. Read [plan/VISION.md](plan/VISION.md) for what we are building, [plan/STATE.md](plan/STATE.md) for what is happening now, and [plan/PROCESS.md](plan/PROCESS.md) for how work is done.

## What makes Syntax special?

These are the six things we never compromise on.

### 1. The lesson is the product

Everything else exists to get a learner into a great lesson, or an author to one faster. Lessons are held to the standard of the best interactive learning products in the world, built in our own style.

### 2. Nothing the owner tuned may get worse

How forgiving a wrong answer is and how a graph moves were tuned by hand over many sessions. Any change that touches them is proved side by side against the original. The lesson page itself is the one exception the owner made: it is rebuilt to a higher standard, keeping only the graph with its slider (DECISIONS N36).

### 3. Simple all the way down

The simplest thing that fully works, in every layer. Fewer ideas, each one obvious. Use a proven library when a good one exists. Delete before you add. Complexity is how earlier attempts failed.

### 4. Every line is planned, reviewed, and proved before it is kept

Nothing is kept just because it works. Each part gets a reviewed blueprint in `plan/blueprints/` before its kept code, and every change is read line by line against that blueprint.

### 5. Extensions are real code, and they can never break Syntax

A course, a tool, or a change to Syntax is real code with real power, like a mod in a game. Core Syntax keeps working whatever an extension does.

### 6. Only our own work ships

We study the best products to understand why they work, and we apply what we learn in our own code and style. Someone else's code, stylesheets, wording, artwork, sounds, fonts, or name never go in, nor anything of unknown origin. Openly licensed work is the sole exception, with attribution kept in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) (DECISIONS N10).

## A note from the owner

The owner is not a developer and dictates by voice, so read their messages for meaning. In their words:

> "Simple, because making complex stuff simple at the low level is massively what makes good projects."

> "It's about us being on the same page, with you interpreting and outputting something that I will like and be happy with. That is the ultimate goal, not just satisfying the criteria of everything I've said."

Decide as a senior engineer and designer would, and show a real thing the owner can open. When choices compete, rank them by what it can do, then how reliably it works, then how simple it is, then how easy it is to extend. Do not ask the owner technical questions. Check the facts before agreeing with a doubt. Write so a non-developer can follow: plain words, no inside names, and explain a term the first time you use it.

## A small glossary

When communicating or naming code, use this language:

- **you** means the agent reading this file. **The owner** owns Syntax and judges the result. **We** means everyone building Syntax.
- **course** means the whole thing a learner adds, opens, and finishes. **lesson** means one activity inside a course. **page** means one step inside a lesson. Never call a whole course a lesson, on screen or in code.
- **learner** takes courses. **author** (a person or an AI) makes them. **builder** changes Syntax itself.
- **extension** means a course, tool, or change to Syntax written as real code. Never say "plugin".
- **component** means one ready-made interactive thing an author puts on a lesson page (such as the graph with sliders or tiles to order), living in `packages/course/`. Its smaller pieces (a slider, an axis) are its **parts**. Buttons, menus, and dialogs on Syntax's own screens are **controls**.
- **player** means what a question sits in during a lesson: the check, tries, feedback, and moving on.
- **channel** means one of Syntax's three environments: **dev** (local testing only), **beta** (nightly-equivalent, hosted on Railway `beta`), or **stable** (production, hosted on Railway `production`).
- **blueprint** means the reviewed plan for one small part (`plan/blueprints/`). **council** means independent critics attacking one decision from different seats. **trial** means throwaway code on a `trial/` branch that never enters `next`.
- **the original** means the app at `baseline-original` and `main`. **the reference build** is the original running at a private address (`LINKS.md` in `../syntax-next-planning`).
- **the product study** means the private study of another product (N11, N32). You may look at it running, never read its code (N83).

## The ways to hurt yourself

1. **Killing by pattern.** Never run `pkill -f`, `pgrep | kill`, or kill a PID matched by a name, path, or worktree string. Your own agent process has this worktree's path in its argv, and this machine runs other dev servers at once. Stop only PIDs you captured at spawn.
2. **Touching the original or triggering a release.** Never move or delete `baseline-original`, never push to `main`, never push a `v*.*.*` tag, and never run `.github/workflows/release.yml` by hand. Compare against the original via the reference build or `git show baseline-original:<path>`.
3. **Baking origins into dev.** Never hardcode `http://localhost:...` or bake a remote server URL into local dev. Local dev is single-origin: Vite proxies `/api` (and WebSockets) to the local course server (`scripts/dev-server.mjs`), so browsers on the local network or Tailscale keep working.
4. **Bringing in someone else's material.** Never carry forward proprietary fonts, course catalogues, images, lesson text, sounds, or animations from the original or from private captures. Code from the product study enters only after its origin check with commit, origin entry, and checking thread recorded in its blueprint (N32, N35).
5. **Losing saved progress.** Code that reads saved browser data must keep reading every older shape. Register every browser storage key in [src/site/core/storage/saved.ts](src/site/core/storage/saved.ts) first (tests fail otherwise), and never remove a learning key.
6. **Keeping code without a blueprint.** All kept code (product, scripts, services, workflows) needs a blueprint in `plan/blueprints/`. Shared foundations get their blueprint merged first; leaf parts include it in the same PR. Use the `write-a-blueprint` skill.

## Hit every surface

The most common defect in this repo is a change that works on the one path you tested and breaks everywhere else. Before calling work done, walk this list and note which entries applied:

- **The three people.** Learner, author, and builder. Better for one and worse for another is not done.
- **Against the original.** Side by side wherever the original does the same job.
- **Screens.** Desk (`1440x900`) and phone (`390x844`), light and dark.
- **Phone pop-ups.** Every pop-up on a phone closes with a swipe down (N93). Use `Sheet`, `MenuPanel`, `Dialog`, or `ConfirmDialog` from `src/site/ui/`; never build a one-off modal (`popups-swipe.test.ts` fails otherwise).
- **Input.** Mouse, touch, and keyboard. A lesson must be finishable with keyboard alone.
- **Motion, sound, and smoothness.** Honour reduced motion and sound off. Animate only `transform` and `opacity`; nothing loops off screen; no backdrop blur over scrolling content; no layout reads in scroll handlers or animation loops (N41). Page changes need a scroll trace at 4x CPU slowdown with Paint near 0 while scrolling.
- **Account and network states.** Offline, signed-out, and signed-in (plus Dev's local account). Unusual situations need a plain message, a next step, and a log entry. Nothing fails silently.
- **Saved progress.** Never lost across reloads, updates, or extension removal.
- **A broken extension.** Core Syntax keeps working.
- **A small AI.** Could a small, cheap model use this correctly on its first or second try?
- **The record.** If your change makes anything in `plan/` or `docs/` untrue, fix it in the same PR.

## Channels

Syntax has three channels modeled on T3 Code's split ([plan/blueprints/release-channels.md](plan/blueprints/release-channels.md), DECISIONS N170):

- **Dev (`dev` / `local`):** Local testing only (`npm run dev`, per-worktree `.syntax-dev/`). There is no hosted `syntax-dev` repository or CI deploy for Dev. Dev builds include Dev's own local account and States menu; `scripts/check-build.mjs` proves these never leak into Beta or Stable builds.
- **Beta (`beta`):** Syntax's nightly-equivalent pre-release channel, hosted on Cloudflare Pages (`https://beta.syntax1.one/`, project `syntax-beta`) and backed by Railway's `beta` environment (`https://api-beta.syntax1.one`, isolated Postgres + `syntax-server`). Built by `.github/workflows/beta.yml` on push to `beta`, on a 6-hour schedule, or by manual dispatch. **Routine deploys always target Beta only.**
- **Stable (`stable`):** Production, hosted on Cloudflare Pages (`https://syntax1.one/` landing site + `https://app.syntax1.one/` app, projects `syntax-web` and `syntax-app`) and backed by Railway's `production` environment (`https://api.syntax1.one`, isolated Postgres + `syntax-server`). Built by `.github/workflows/release.yml` on `v*.*.*` tags or manual dispatch. **Never deploy to Stable casually or alongside Beta; follow the `deploy-syntax` skill and get explicit owner approval first.**
- **Labs (`src/site/core/labs.ts`):** Experimental features (such as Pixel Page Banners) stay disabled by default behind typed flags in `src/site/core/labs.ts` and are toggled in **Settings -> Labs**.

See [docs/running/railway.md](docs/running/railway.md) for Railway environments, GitHub autodeploys, and custom domains.

## Dev servers

- `npm ci` installs root dependencies (and syncs built-in courses via `scripts/courses.mjs`). Run `cd server && npm ci` when working on `server/`.
- `npm run dev` starts Vite and the local course server together. The main checkout uses port `5189`; linked worktrees derive a stable port of their own (`scripts/dev-home.mjs`) and store isolated server state in the worktree's gitignored `.syntax-dev/`.
- Dev is single-origin: Vite proxies `/api` and WebSockets to the local course server (`scripts/dev-server.mjs`). Dev opens signed in as its own local account with isolated browser storage (`syntax-dev/`), kept completely apart from any real account ([plan/blueprints/dev-home.md](plan/blueprints/dev-home.md)).
- Use **States** in the menu (or `Ctrl + .`) to jump directly to any screen state with real courses rather than clicking through setup flows.
- `npm run dev:website` serves the Astro landing site; `npm run dev:docs` serves the blume docs; `npm run preview` serves built `dist/` as hosted ([docs/running/development.md](docs/running/development.md)).
- Stop only the processes you started, using the PIDs you tracked. See rule 1.

## Verifying

- Start with the smallest proof: `npm run test:changed` (or `npx vitest run <files>`) for the files you touched, and `npx tsc -b` for typechecking.
- Before finishing or opening a PR, run the full checks: `npx tsc -b`, `npm test`, `cd server && npm run typecheck && npm test` (when server or course core changed), and `npm run build` (which runs `scripts/check-build.mjs`).
- Test meaningful logic and observable behavior. Do not render components just to assert prop wiring or mirror implementation details.
- For user-visible frontend changes, verify once in a real browser using the `test-syntax` skill (desk `1440x900` and phone `390x844`, light and dark) and `test-syntax-phone` when testing native phone browser behavior (Safari bars, swipes, on-screen keyboard, home indicator). Subagents do not spin up extra browsers unasked.
- Visual proof must actually be seen ([plan/PROCESS.md](plan/PROCESS.md) section 7). Always state what you checked and what you did not; "not run" is acceptable, a guess is not.

## Pull requests

- Small pull requests into `next`; never commit to `next` directly. One concern per PR.
- Conventional commit titles in plain language: `fix(lesson): keep graph slider responsive on phone`.
- PR body states the problem, what changed, what was checked, what was not checked, and ends with the model that did the work.
- UI changes need before/after screenshots; motion or timing changes need a short clip. Upload evidence to the PR; never commit PR-only screenshots or recordings.
- Every PR is reviewed against [REVIEW.md](REVIEW.md) by the review service and an independent agent (`review-a-change` skill). If a ready PR has no review after an hour, check `.review-service/HOW-IT-RUNS.md`. Verify every finding against source, fix real ones, answer the rest with reasons. Two rounds at most.

## Documentation

Most code changes do not need a documentation update. Agents can read the code.

- `docs/` is for learners, authors, and builders: what is true today, few pages and good ones. The website builds and publishes it.
- Write down decisions and their reasons, constraints that span boundaries, and traps the code cannot show. Do not narrate control flow or maintain redundant file catalogs.
- When a decision or constraint changes, rewrite or remove the old text in place. The exception is [plan/DECISIONS.md](plan/DECISIONS.md), where the old entry stays and both entries link to each other.
- Plain English everywhere. No em dashes anywhere: code comments, UI copy, docs, plans, or commit messages.

## Plans and work artifacts

- `plan/` lives in the repository on purpose: it holds [plan/VISION.md](plan/VISION.md), [plan/STATE.md](plan/STATE.md), [plan/PROCESS.md](plan/PROCESS.md), [plan/DECISIONS.md](plan/DECISIONS.md), and `plan/blueprints/` so any session can pick up cleanly from files alone.
- Research notes, agent scratch files, private reference captures, and raw copies of the owner's messages stay in `../syntax-next-planning` outside the checkout. Never commit them.

## How it works

Syntax's shared course rulebook lives in `packages/course/`: it defines the course document schema, checker, checked edits, interactive page kinds, and every action the course server supports ([packages/course/src/actions.ts](packages/course/src/actions.ts)).

The backend (`server/`) is a Hono + Drizzle + Postgres server that runs every action through one door ([server/src/door.ts](server/src/door.ts)), exposes live WebSocket rooms, and serves the same actions as MCP tools for AI authors. Local dev runs the exact same server against an embedded Postgres (`pglite`) inside `.syntax-dev/`.

The web app (`src/site/`) is React + Vite + TanStack Query. It calls server actions through `callAction` in [src/site/core/server.ts](src/site/core/server.ts), keeps local progress and course state behind a single store (`src/site/courses/courseStateStore.ts`), registers all browser storage keys in [src/site/core/storage/saved.ts](src/site/core/storage/saved.ts), and resolves environment addresses from `ADDRESS` in `address.ts` ([docs/running/addresses.md](docs/running/addresses.md)).

## Where code lives

- `src/site/` - React/Vite web app: screens (`home/`, `library/`, `community/`, `profile/`, `search/`, `settings/`, `welcome/`, `create/`, `pages/`), site frame (`frame/`), shared controls (`ui/`, catalog at `#/dev/ui`, guide in [src/site/ui/README.md](src/site/ui/README.md)), Sema (`sema/`, behind `semaSwitch.tsx`), auth, courses, and extension slots (`slots/`).
- `packages/course/` - Shared course core: document schema, checker, edits, page kinds, server actions, and `syntax-course` CLI.
- `server/` - Hono + Drizzle + Postgres course server, migrations (`server/drizzle/`), live rooms, and MCP endpoint.
- `courses/` - Syntax's own built-in courses.
- `website/` - Astro landing page, changelog, and blume docs build (reads `docs/`).
- `docs/` - Guides for learners, authors, and builders, plus operations docs (`docs/running/`).
- `plan/` - Vision, state, process, decisions, and `plan/blueprints/`.
- `.claude/skills/` (mirrored in `.agents/skills/`) - Project skills: `deploy-syntax`, `write-a-blueprint`, `review-a-change`, `council`, `test-syntax`, `test-syntax-phone`, `record-feature-clip`, `launch-video`, plus official vendor skills for `clerk` (`clerk-cli`, `clerk-react-patterns`, `clerk-custom-ui`, `clerk-mcp-server`, `clerk-testing`), `use-railway`, and Cloudflare (`wrangler`, `frameworks-on-cloudflare`).
- `.review-service/` - Automated PR reviewer running on the owner's machine. Read [.review-service/HOW-IT-RUNS.md](.review-service/HOW-IT-RUNS.md) before changing it.

## Taste

- The best change removes an idea. One way to do each thing; a second way needs a written reason.
- Names are chosen, not accepted. If a name needs a comment to explain it, pick a better name.
- Decide what the person sees before designing what is underneath.
- Inferred types over redundant annotations. `any` is the enemy.
- A message says what happened and what to do next, in words the person would use. Labels are in Title Case.
- Nothing kept may look generated or unfinished: icons, motion, spacing, wording.
- Small pieces that can each be made perfect, not large ones that are roughly right.
- Never show the owner a toy, or a document alone.
- If a rule here fights the task in front of you, say so plainly and record the decision before breaking it.
