# Syntax

Syntax is a learning site where a lesson is something you do: you touch an idea, get it wrong, and the lesson tells you why. The app is React and Vite (`src/site/`), the server is Hono, Drizzle and Postgres (`server/`), and both use one rulebook for courses (`packages/course/`). People make courses with their own AI, through the MCP.

**Read [docs/words.md](docs/words.md) before you act on anything the owner said.** They speak their messages, so words arrive misheard and still mean one exact thing on screen, and "glitchy" or "make it better" have meanings too.

[plan/VISION.md](plan/VISION.md) is what we are after. [plan/DECISIONS.md](plan/DECISIONS.md) is what still binds: search it before you change something.

## What we never compromise on

1. **The lesson is the product.** Anything tuned by hand (forgiving answers, how a graph moves, the keyboard) never gets worse. Every way to answer is perfect before it ships, and is held against the code of the best lessons, never a picture: [lesson-types](.claude/skills/lesson-types/SKILL.md).
2. **Fast, calm and finished**, on a computer and a phone, in light and dark. Nothing kept may look generated.
3. **A small AI succeeds on its first or second try.** Every door uses the same checked actions.
4. **Only our own work ships.** Never another product's code, fonts, art, sounds or words. Openly licensed work comes with its credit in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). That includes osu! code (MIT) and osu! resources (CC BY-NC 4.0, with a note of changes); never the osu! or ppy name or logo on screen. The one package without an open license is tldraw, the paper of a full lesson: never hide its mark or block what it asks for (N227).

## The owner

Not a developer; judges by looking.

> "Simple, because making complex stuff simple at the low level is massively what makes good projects."

> "It's about us being on the same page, with you interpreting and outputting something that I will like and be happy with. That is the ultimate goal, not just satisfying the criteria of everything I've said."

So: decide as a senior engineer and designer would, ask no technical questions, show something real early, and check the facts before agreeing with a doubt. Change what was named and nothing that is liked. Delete before you add. What the owner wants overrides this file; if a rule here fights the task, say so first.

## The six ways to hurt yourself

1. **Killing by pattern.** Never run `pkill -f`, `pgrep | kill`, or kill a PID matched by a name, path, or worktree string. Your own agent process has this worktree's path in its argv, and this machine runs several dev servers at once. Stop only PIDs you captured at spawn.
2. **Deploying to Stable or deploying by hand.** Every hosted deploy is a release made by `.github/workflows/release.yml`: a merge to `main` runs its checks and releases nothing, and once a day the newest commit becomes Beta, once it passed its tests and a rehearsal. Beta is what everybody uses (`beta.syntax1.one`, `api.syntax1.one`). Stable is closed until 1.0. Never open or start Stable (`STABLE_OPEN`, `channel=stable`), push a `v*` tag, push to `stable`, `railway up`, `wrangler pages deploy`, or move or delete `baseline-original` without explicit owner approval. See [deploy-syntax](.claude/skills/deploy-syntax/SKILL.md) and [docs/running/releases.md](docs/running/releases.md).
3. **Baking origins into dev.** Never hardcode `http://localhost:...` or bake a remote server URL into local dev. Local dev is single-origin: Vite proxies `/api` and WebSockets to the local course server (`scripts/dev-server.mjs`), so LAN and Tailscale browsers keep working.
4. **Bringing back removed history.** On 2026-12-21 `main` was rewritten to drop the imported Doop project's own history (its credit stays in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)). Any branch made before that still carries it: move its work onto `main` with `git rebase --onto origin/main <old base>` or cherry-picks, never a merge, and check `git merge-base --is-ancestor 1c126d75e8 <branch>` fails before pushing.
5. **Losing saved progress or leaking Dev.** Whatever the current Beta saves in a browser must still load ([N186](plan/DECISIONS.md)); `olderShapes.test.ts` proves it with a real copy. Register every browser storage key in [src/site/core/storage/saved.ts](src/site/core/storage/saved.ts) first (tests fail otherwise), and never remove a learning key. `scripts/check-build.mjs` proves Dev's local account and test markers never enter a released bundle.
6. **Loops without an end.** A script that builds, measures or replays in a loop has a time limit and a count. Other agents work on this computer too, and filling it stops theirs.

## Before you call it done

The usual fault here is a change that works only on the path you tried. Walk this list:

- **Screens:** computer (1440x900), phone (390x844, and the owner's iPhone XR at 414x896 in Safari), light and dark.
- **Pop-ups:** `Sheet`, `MenuPanel`, `Dialog` or `ConfirmDialog` from [ui](src/site/ui/README.md), so a swipe down closes them on a phone. Never a one-off.
- **Way back:** everything that opens, turns on or is added can be closed, turned off or removed.
- **Input:** mouse, touch and keyboard. A lesson can be finished with the keyboard alone.
- **Motion:** only `transform` and `opacity`; nothing loops off screen; no blur over something that scrolls, but for the small surfaces of acrylic (`src/site/ui/README.md`); no layout reads while scrolling or animating. Reduced motion and sound off are honoured.
- **States:** offline, signed out, signed in, empty, failed. Each says what happened and what to do next, and is logged.
- **Unfinished work** is a Lab in the one list of what can be chosen, [choices.ts](src/site/core/choices.ts).
- **Documents** your change makes untrue are fixed in the same change.

## Run and check

- `npm run setup` (what a new copy needs, quickly, from another copy on this computer when it can), then `npm run dev`: the app and its server together, signed in as Dev's own account. The main checkout is port 5189; a worktree gets its own. **Dev** in the menu (or Ctrl and the full stop, anywhere) is its own page, `/dev`: every state a screen can be in, the courses put in, every setting, and the logs. `npm run dev:website` is the landing page.
- `npm run dev:course my.syntax` checks a course and puts it straight in Dev, with a link to every lesson. `npm run dev:set` lists and changes every setting, Lab and part of a version. Use these, not the screens; [test-syntax](.claude/skills/test-syntax/SKILL.md) says how.
- While working: `npm run test:changed` and `npx tsc -b`. Before handing over: `npm run check`, everything your change touches in one go.
- Before a pull request: `npx tsc -b`, `npm test`, `npm run build`, and `cd server && npm ci && npm run typecheck && npm test` when `server/` or `packages/course/` changed.
- Look at it in a real browser: [test-syntax](.claude/skills/test-syntax/SKILL.md), or [test-syntax-phone](.claude/skills/test-syntax-phone/SKILL.md) for Safari's bars, swipes and keyboard.
- Test behaviour, not wiring.
- Something lags, or the Speed comment on a pull request says slower: [make-it-faster](.claude/skills/make-it-faster/SKILL.md).
- Say what you ran and saw, and what you did not.

## Pull requests

Only when asked. One concern each, with a title like `fix(lesson): keep graph slider responsive on phone`. Say the problem, the change, what you checked and did not. Before and after pictures, or a clip for motion, go in the pull request, never the repository.

## Where things are

| For | Read first |
| --- | --- |
| Anything a learner sees, handles or reads in a lesson | [lesson-types](.claude/skills/lesson-types/SKILL.md), which names the skill for the job: [find a library](.claude/skills/find-a-library/SKILL.md) first, then [plan](.claude/skills/plan-lesson-type/SKILL.md), [build](.claude/skills/build-lesson-type/SKILL.md), [lay out](.claude/skills/lay-out-lesson/SKILL.md), [judge](.claude/skills/judge-lesson-type/SKILL.md) or [remove](.claude/skills/remove-lesson-type/SKILL.md) |
| Courses: format, checker, lesson types, actions | [packages/course](packages/course/README.md), [actions.ts](packages/course/src/actions.ts) |
| Server, sign-in for AIs, live updates | [server](server/README.md), [door.ts](server/src/door.ts) |
| MCP | [packages/mcp](packages/mcp/README.md), mounted by [mcp.ts](server/src/mcp.ts). What AIs are told is there too: plain files in [guidance](packages/mcp/guidance/README.md), sent by [teach.ts](packages/mcp/src/teach.ts). A subject is one file. syntax-mcp on GitHub is a copy: never edited |
| Admins | [admin.md](docs/running/admin.md), [admin.ts](server/src/admin.ts) |
| Simulations with Check (PhET's) | `packages/course/src/lesson-types/<subject>/simulation/`, one lesson type for each subject and one file for each simulation; what they share is in `core/simulation/`. Decision N248. `node scripts/simulations.mjs` puts them in place, and `node scripts/try-simulations.mjs <folder>` sets everything in every one and photographs it |
| The app's shared controls | [ui](src/site/ui/README.md), live at `/dev/ui` |
| Lesson components, live | `src/showcase/`, at `/showcase` |
| Assignments (a Lab): a teacher's own question, and paper to type and draw on | `src/site/assignments/`, decision N225 |
| What is new in a version, for the app, GitHub and the website | [write-an-update](.claude/skills/write-an-update/SKILL.md) |
| Landing page and changelog | `website/` |
| What is on, what it costs, and changing either | [What's Running](docs/running/whats-running.md): `npm run running` |
| Addresses, releases, hosting | [addresses](docs/running/addresses.md), [releases](docs/running/releases.md), [railway](docs/running/railway.md) |
| Clerk, Railway, Cloudflare | the skills [clerk](.claude/skills/clerk/SKILL.md), [railway](.claude/skills/railway/SKILL.md), [cloudflare-pages](.claude/skills/cloudflare-pages/SKILL.md) |

`courses/` is fetched by `npm ci`; do not edit it here.

## Words and taste

- **Course** is the whole thing, **lesson** one sitting, **page** one step. Never call a course a lesson. **Learner** takes courses, **author** (a person or an AI) makes them, **builder** changes Syntax. **Dev** is this computer, **Beta** what everyone uses until 1.0, **Stable** what everyone uses after it.
- One way to do each thing. Course rules live only in `packages/course/`.
- **No backwards compatibility, unless it is hugely necessary** (N231). Rename or replace something and the old one goes in the same change, everywhere: no second name, no "if it is an older one". Hugely necessary means a person would lose something: progress and courses they saved must still open. If you think a case is, say why where it stands.
- Infer types; avoid `any`. Effects only talk to something outside React.
- No comment unless the code cannot show it. No plans or finished-work records here.
- Plain English everywhere, labels in Title Case, no em dashes.
