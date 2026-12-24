# Syntax

Syntax is an open interactive learning platform where a lesson is something you do, not something you read: you see an idea, touch it, get it wrong, and the lesson tells you why. A Hono + Drizzle + Postgres + MCP course server (`server/`) pairs with a React/Vite web app (`src/site/`) and a shared course rulebook (`packages/course/`) so a teacher, a student, or a small AI can build interactive courses that feel as good as the best learning apps in the world.

Read [plan/VISION.md](plan/VISION.md) for the product vision and [plan/DECISIONS.md](plan/DECISIONS.md) for durable architectural decisions.

## What makes Syntax special?

These are the four things we never compromise on.

### 1. The lesson is the product

Everything else exists to get a learner into a great lesson, or an author to one faster. Lessons, interactive components, and tuned mechanics (answer forgiveness, graph motion, keyboard flow) are held to the highest craft bar. Anything tuned by hand never gets worse.

### 2. Performance and craft without compromise

Syntax should feel fast, calm, and intentional on both desktop and phone, in light and dark mode. We audit for jank, oversized payloads, off-screen loops, backdrop blur over scrolling content, and layout reads during scroll or animation. Nothing kept may look generated or half-finished.

### 3. AI-native and open at the core

Courses, tools, and extensions are real code with real power, and core Syntax keeps working even if an extension breaks. Every course action flows through one shared rulebook (`packages/course/`) and one server door (`server/src/door.ts`), exposed identically to the web app, CLI, and MCP clients like ChatGPT and Claude so even a small AI succeeds on its first or second try.

### 4. Only our own work ships

We study great products to understand why they work, then build in our own code and style. Never bring in third-party proprietary code, fonts, artwork, sounds, stylesheets, or wording. Openly licensed material is allowed only with attribution recorded in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

osu! code (MIT) may be ported with ppy's notice kept beside it, and osu! resources (CC BY-NC 4.0, non-commercial) only with attribution and a note of changes, both listed in THIRD-PARTY-NOTICES.md; never the osu! or ppy name or logo on screen. The commits converted from are named there.

## A note from the owner

The owner is not a developer and dictates by voice, so read their messages for intent rather than literal transcription.

> "Simple, because making complex stuff simple at the low level is massively what makes good projects."

> "It's about us being on the same page, with you interpreting and outputting something that I will like and be happy with. That is the ultimate goal, not just satisfying the criteria of everything I've said."

Do not preserve complexity or dead code just because it already exists. Do not add machinery because it looks architecturally impressive. Understand the real constraint, delete before you add, and fight for the smallest model that makes the right behavior obvious.

Think of this document less as rigid bureaucracy and more as strong defaults. The owner's preferences always override anything written here. Decide as a senior engineer and designer would, show a real running thing early, do not ask the owner technical questions, check the facts before agreeing with a doubt, and write in plain English without internal jargon.

## Terminology

- **you** = the agent reading this file. **the owner** = owns Syntax and judges the result. **we** = everyone building Syntax.
- **course** = the whole thing a learner adds, opens, and finishes. **lesson** = one activity inside a course. **page** = one step inside a lesson. Never call a whole course a lesson, on screen or in code.
- **learner** takes courses. **author** (a person or an AI) makes them. **builder** changes Syntax itself.
- **extension** = a course, tool, or mod written as real code (never say "plugin").
- **component** = an interactive piece on a lesson page in `packages/course/`; **control** = a shared UI button, menu, or dialog on Syntax's own screens in `src/site/ui/`.
- **channel** = **dev** (local only), **beta** (`beta.syntax1.one`, sharing Stable's account server `api.syntax1.one`), or **stable** (`app.syntax1.one`, `syntax1.one` + Railway `production`).

## The five ways to hurt yourself

1. **Killing by pattern.** Never run `pkill -f`, `pgrep | kill`, or kill a PID matched by a name, path, or worktree string. Your own agent process has this worktree's path in its argv, and this machine runs several dev servers at once. Stop only PIDs you captured at spawn.
2. **Deploying to Stable or deploying by hand.** Every hosted deploy is a release made by `.github/workflows/release.yml`: a merge to `main` cuts a Beta (`beta.syntax1.one` and Railway `beta`) by itself. Beta's site talks to Stable's account server (`api.syntax1.one`), so a server change only reaches it through a Stable release. Never start a Stable release (`channel=stable`), push a `v*` tag, `railway up`, `wrangler pages deploy`, or move or delete `baseline-original` without explicit owner approval. See [deploy-syntax](.claude/skills/deploy-syntax/SKILL.md) and [docs/running/releases.md](docs/running/releases.md).
3. **Baking origins into dev.** Never hardcode `http://localhost:...` or bake a remote server URL into local dev. Local dev is single-origin: Vite proxies `/api` and WebSockets to the local course server (`scripts/dev-server.mjs`), so LAN and Tailscale browsers keep working.
4. **Bringing back removed history.** On 2026-12-21 `main` was rewritten to drop the imported Doop project's own history (its credit stays in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)). Any branch made before that still carries it: move its work onto `main` with `git rebase --onto origin/main <old base>` or cherry-picks, never a merge, and check `git merge-base --is-ancestor 1c126d75e8 <branch>` fails before pushing.
5. **Losing saved progress or leaking Dev.** Whatever the current Stable saves in a browser must still load ([N186](plan/DECISIONS.md)); `olderShapes.test.ts` proves it with a real copy. Register every browser storage key in [src/site/core/storage/saved.ts](src/site/core/storage/saved.ts) first (tests fail otherwise), and never remove a learning key. `scripts/check-build.mjs` proves Dev's local account and test markers never enter Beta or Stable bundles.

## Hit every surface

The most common defect in this repo is a change that works on the one path you tested and breaks everywhere else. Before calling any feature or fix done, walk this list:

- **The three people.** Learner, author, and builder. Better for one and worse for another is not done.
- **Screens.** Desk (`1440x900`) and phone (`390x844`), light and dark.
- **Phone pop-ups.** Every pop-up on a phone closes with a swipe down. Use `Sheet`, `MenuPanel`, `Dialog`, or `ConfirmDialog` from `src/site/ui/`; never build a one-off modal (`popups-swipe.test.ts` fails otherwise).
- **Reverse states.** Every way in needs a way out and a way to see it (enable/disable, switch Beta/Stable, open/close). A one-way door is a bug.
- **Shared logic.** Course schema, checker, edits, page kinds, and action contracts live in `packages/course/`, never duplicated across `src/site/` and `server/`.
- **Input and accessibility.** Mouse, touch, and keyboard. A lesson must be finishable with keyboard alone.
- **Motion, sound, and smoothness.** Honor reduced motion and sound off. Animate only `transform` and `opacity`; nothing loops off screen; no backdrop blur over scrolling content; no layout reads in scroll handlers or animation loops.
- **Account and network states.** Offline, signed-out, signed-in, and Dev's local account. Unusual states need a plain message, a next step, and a log entry. Nothing fails silently.
- **Saved progress and broken extensions.** Progress survives reloads, updates, and extension removal. A broken extension never breaks core Syntax.
- **Channels and Labs.** Experimental or rolling-out UI goes behind a typed flag in [src/site/core/labs.ts](src/site/core/labs.ts) with a `rollout` stage (`'opt-in'` while early, `'beta'` once it should be on by default in Beta while Stable keeps the previous design, `'default'` before deleting the flag) and toggles in **Settings -> Labs**.
- **A small AI.** Could a small, cheap model use this MCP tool or course API correctly on its first or second try?
- **Docs.** If your change makes anything in `docs/` or `AGENTS.md` untrue, fix it in the same change.

## Channels and releases

Syntax uses three channels modeled on T3 Code, all released by `.github/workflows/release.yml` ([docs/running/releases.md](docs/running/releases.md)):

- **Dev (`dev` / `local`):** Local testing only (`npm run dev`, per-worktree `.syntax-dev/`). Includes Dev's local account and States menu; `scripts/check-build.mjs` proves these never leak into Beta or Stable.
- **Beta (`beta`):** Hosted on Cloudflare Pages (`https://beta.syntax1.one/`, project `syntax-beta`). Shares the unified account and MCP server (`https://api.syntax1.one`) with Stable so learners keep the same AI connections, courses, and progress when switching channels. Railway's `beta` environment (`https://api-beta.syntax1.one`) is a staging server with its own database, where server and database changes run before Stable. A numbered Beta (`v0.1.1-beta.20261221.42`) is cut by itself from every merge to `main`.
- **Stable (`stable`):** Production on Cloudflare Pages (`https://syntax1.one/` landing via `syntax-web`, `https://app.syntax1.one/` app via `syntax-app`) backed by Railway `production` (`https://api.syntax1.one`, isolated Postgres + `syntax-server`). A numbered release (`v0.1.1`) that ships the commit the newest Beta shipped, started by hand only with the owner's yes.

Always read [deploy-syntax](.claude/skills/deploy-syntax/SKILL.md) before deploying or promoting a build.

## Dev servers and test data

- `npm ci` installs root dependencies and syncs built-in courses (`scripts/courses.mjs`). Run `cd server && npm ci` when working on `server/`.
- `npm run dev` starts Vite and the local embedded-Postgres (`pglite`) course server together. The main checkout uses port `5189`; linked worktrees derive a stable port of their own (`scripts/dev-home.mjs`) with isolated state in gitignored `.syntax-dev/`.
- Dev opens signed in as its own local account with isolated browser storage (`syntax-dev/`), kept completely apart from any real account. Use **States** in the menu (or `Ctrl + .`) to jump directly to any screen state with real courses.
- `npm run dev:website` serves the Astro landing site; `npm run preview` serves built `dist/`.
- Start dev servers and builds in your own shell and stop only the PIDs you tracked.

## Verifying

- Iterate fast on what you touched: `npm run test:changed` (or `npx vitest run <files>`) and `npx tsc -b`.
- Before finishing a larger change, deploying, or opening a PR, run the full checks: `npx tsc -b`, `npm test`, `cd server && npm run typecheck && npm test` (when `server/` or `packages/course/` changed), and `npm run build` (which runs `scripts/check-build.mjs`).
- Test meaningful logic and observable behavior. Do not render components just to assert prop wiring or mirror implementation details; zero new tests is valid when existing coverage already proves the change.
- Give user-visible frontend changes one integrated pass in a real browser using [test-syntax](.claude/skills/test-syntax/SKILL.md) (desk `1440x900` and phone `390x844`, light and dark) and [test-syntax-phone](.claude/skills/test-syntax-phone/SKILL.md) for native mobile browser behavior (Safari bars, swipes, keyboard, home indicator). Subagents do not launch extra browsers unasked.
- Always state what you actually ran and saw, and what you did not run; "not run" is acceptable, a guess is not.

## Pull requests

- Never open a PR unless asked. Keep PRs small and focused on one concern.
- Conventional commit titles in plain language: `fix(lesson): keep graph slider responsive on phone`.
- PR body states the problem, what changed, what was verified, what was not checked, and ends with the model that did the work.
- UI changes need before/after screenshots; motion or timing changes need a short clip (`record-feature-clip`). Upload evidence to the PR; never commit PR-only screenshots or recordings.
- Verify every review finding against source before changing code: fix real bugs, dismiss false positives with a concrete reason.

## Documentation

Most code changes do not need a documentation update. Agents can read the code.

- `docs/` is for learners, authors, and builders, read on GitHub: keep it current, short, and useful. Plans, research and records of finished work do not stay in the repository; git history keeps them.
- Write down durable decisions and their reasons, cross-boundary constraints, and traps the code cannot show. Do not narrate control flow or maintain redundant file catalogs.
- When a documented constraint changes, rewrite or remove the old text in place. The exception is [plan/DECISIONS.md](plan/DECISIONS.md), where the old entry stays and links to the new one.
- Plain English everywhere. No em dashes anywhere: code comments, UI copy, docs, or commit messages.

## Where code lives

- `src/site/` - React/Vite web app: screens (`home/`, `library/`, `community/`, `profile/`, `search/`, `settings/`, `welcome/`, `create/`, `whatsNew/`, `pages/`), frame (`frame/`), shared controls (`ui/`, catalog at `/dev/ui`), core services (`core/`), courses, auth, and extension slots (`slots/`).
- `src/showcase/` - The live page of every lesson component (`/showcase`).
- `packages/course/` - Shared course rulebook: document schema, checker, checked edits, interactive page kinds, server action contracts, and `syntax-course` CLI.
- `server/` - Hono + Drizzle + Postgres course server, migrations (`server/drizzle/`), live WebSocket rooms and OAuth. `server/src/admin/` runs Syntax: one door for the portal (`/admin`) and the admin MCP (`/mcp/admin`).
- `server/mcp/` - The two released versions of the MCP the server runs at `/mcp`, Stable's and Beta's. The MCP's code is in its own repository, [syntax-platform/syntax-mcp](https://github.com/syntax-platform/syntax-mcp). Take a release with `scripts/mcp/take.mjs`; never edit it here.
- `courses/` - Built-in official courses synced by `scripts/courses.mjs`.
- `website/` - Astro landing site and changelog.
- `docs/` - Learner, author, and operations guides (`docs/running/`).
- `plan/` - [plan/VISION.md](plan/VISION.md) and [plan/DECISIONS.md](plan/DECISIONS.md) (what still binds, and why). `plan/archive/` holds only what the review service reads.
- `.claude/skills/` (mirrored at `.agents/skills/`) - Project skills (`deploy-syntax`, `test-syntax`, `test-syntax-phone`, `review-a-change`, `council`, `record-feature-clip`, `launch-video`), Syntax-specific guides to our hosting (`clerk`, `railway`, `cloudflare-pages`), and the official vendor skills unchanged: Clerk (`clerk-cli`, `clerk-react-patterns`, `clerk-custom-ui`, `clerk-mcp-server`, `clerk-testing`), Railway (`use-railway`), and Cloudflare (`wrangler`, `frameworks-on-cloudflare`).

### Docs and entry points by area

Read the matching file before making non-trivial changes in that area:

| Area | Read first |
| --- | --- |
| Course schema, page kinds, actions & CLI | [packages/course/README.md](packages/course/README.md), [packages/course/src/actions.ts](packages/course/src/actions.ts) |
| Course server, MCP, OAuth & WebSockets | [server/README.md](server/README.md), [server/src/door.ts](server/src/door.ts), [server/src/mcp.ts](server/src/mcp.ts) |
| Admins, bans, reviews & the admin MCP | [docs/running/admin.md](docs/running/admin.md), [server/src/admin/contract.ts](server/src/admin/contract.ts) |
| Web UI primitives, sheets & swipe pop-ups | [src/site/ui/README.md](src/site/ui/README.md) |
| Browser storage keys & backups | [src/site/core/storage/saved.ts](src/site/core/storage/saved.ts) |
| Experimental features (Labs) | [src/site/core/labs.ts](src/site/core/labs.ts) |
| Release channels, addresses & domains | [address.ts](address.ts), [docs/running/addresses.md](docs/running/addresses.md), [docs/running/railway.md](docs/running/railway.md) |
| Deploying to Beta & promoting Stable | [deploy-syntax](.claude/skills/deploy-syntax/SKILL.md) |
| Local dev servers & public builds | [docs/running/development.md](docs/running/development.md), [docs/running/public-build.md](docs/running/public-build.md) |
| Clerk auth, Railway & Cloudflare | [clerk](.claude/skills/clerk/SKILL.md), [railway](.claude/skills/railway/SKILL.md), [cloudflare-pages](.claude/skills/cloudflare-pages/SKILL.md), then the vendor skills for anything they do not cover |

## Taste

- Complexity belongs at the boundary. Keep `packages/course/` pure, server handlers thin around `server/src/door.ts`, and UI components focused on rendering.
- The best change removes an idea. One way to do each thing; a second way needs a clear reason.
- Shared UI parts in `src/site/ui/` own their look and swipe/focus behavior. Use them instead of building one-offs.
- Gate unfinished or experimental features behind `src/site/core/labs.ts` (`rollout: 'opt-in'`, moving to `'beta'` once Beta should run it by default) rather than leaving half-baked UI turned on.
- Inferred types over redundant annotations. `any` is the enemy.
- Default to no comment. Write one only for a constraint, external quirk, or invariant the code cannot show (1-4 lines max).
- React effects are only for synchronizing with external systems. Derive state in render and act in event handlers.
- No continuously repainting off-screen animations, no layout reads during scroll, and no backdrop blur over scrolling content.
- User-facing copy says what happened and what to do next in plain words; labels use Title Case.
- If a rule here fights the task in front of you, say so plainly and get owner sign-off before breaking it.
