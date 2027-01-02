---
name: test-syntax
description: Test Syntax's web UI through the built-in Browser panel against isolated per-worktree development state, on desk (1440x900) and phone width (390x844), light and dark. Use for browser verification, to put a course you wrote straight into Dev and open it, to change any setting or Lab, States presets, and visual proof. Use test-syntax-phone for a real phone or simulator.
---

# Test Syntax in a browser

Use the built-in Browser panel (`preview_*` tools) for verification. Follow the recovery steps below before declaring it unavailable. If `preview_*` tools are absent or `preview_open` reports unavailable, explain the blocker and stop verification (or fall back to the repository's own `playwright-core` with Chrome only when explicitly requested). Do not install another automation system. Start every browser of your own with `withBrowser` from [scripts/browser.mjs](../../../scripts/browser.mjs): it makes no sound and is always closed, also when your script fails or is stopped. macOS keeps the speaker open for a test browser that was cut off, and its sound service once grew to 12 GB. For native phone browser testing, use [test-syntax-phone](../test-syntax-phone/SKILL.md).

## Start the app

Reuse this task's healthy dev server. Otherwise run `npm run dev` from the repository root and retain its terminal session. Read the actual port from its output: the main checkout uses `5189` and every linked worktree derives its own stable port (`scripts/dev-home.mjs`), so several worktrees can run at once. Pass `npm run dev -- --port <port>` to pick a specific port.

Dev is single-origin: Vite proxies `/api` and WebSockets to the local course server (`scripts/dev-server.mjs`), which keeps its isolated database in the worktree's gitignored `.syntax-dev/`. Never set `VITE_SYNTAX_SERVER_URL` to localhost in dev, because that breaks remote and Tailscale browsers.

Dev opens signed in as its own local account (`dev@localhost`), with browser storage isolated under `syntax-dev/` (`src/site/core/dev/devHomeScript.ts`). Never press **Use a Real Account** in a test unless signing in is what you are testing.

To test a production-like build as hosted:

```bash
VITE_BASE=/ npm run build
VITE_BASE=/ PORT=<port> node scripts/serve-dist.mjs
```

## Put a course in

Never add a course by pressing through the app, and never put one in `courses/`, which holds Syntax's own. Write the file anywhere outside the repository, then:

```bash
npm run dev:course my.syntax          # checks it, works out its answers, puts it in, prints a link to every lesson
npm run dev:course                    # what is in, with the links
npm run dev:course remove my-course
# /dev/courses/<id>/made is how it was made: what each page teaches, uses and was refused for. The top of scripts/dev-course.mjs says what a file holds for it.
```

A course with a problem is not put in, and each problem says where it is and what to write. Run it again after every edit: an open page shows the new version by itself. A link to a lesson opens and plays in any browser, with nothing to add or finish first, and `?page=3` starts it on a page. It is checked against this checkout's own code, so a lesson type you just made counts.

To learn how a course is written: `node packages/course/dist/cli.js types`, then `types <type>` for one whole with an example. For the look of one type alone, open `/dev/parts?lesson=<kind>`. Every type with a real page of its own is on `/dev/catalogue`; after a type looks different, take its pictures again with `node scripts/catalogue-pictures.mjs <Dev address> <kind>`.

## Change what Dev shows, and any setting

`npm run dev` prints everything that can be chosen and how it is now. The list is [choices.ts](../../../src/site/core/choices.ts): parts that only some versions have, Labs, and every setting.

```bash
npm run dev:set                       # the list
npm run dev:set theme dark questionSide top planProblems on
npm run dev:set reset                 # all of it back; do this when you are done
```

Open pages change by themselves, and it holds for every browser that opens this Dev. A person does the same at `/dev/setup`.

## Open a state

`/?state=library-full` opens any screen with real courses, in Dev's own new account. The ids are in `src/site/core/dev/devStates.ts`; if a screen state has none, add it there. A person uses the Dev page: **Dev** in the menu, or `Ctrl + .`, which goes back again too.

## Read what happened

`/dev/logs` lists what the app noted down since the page loaded, newest first, with each one's details. `/dev` says which branch and commit this is.

Read [references/dev-fixtures.md](references/dev-fixtures.md) only to set a learner's progress, look at the course server's data, or reset it. Stop the dev server before you edit its database.

## Use the Browser panel

Call `preview_status`. If no tab can be automated, call `preview_open`, including when status reports `available: false` or `tabId: null` (status can report unavailable simply because no tab exists yet; opening a tab needs no user action). Stop verification and explain the blocker only if the tools are absent or `preview_open` fails.

Open the dev server with `target: { kind: "environment-port", port }` (or `preview_navigate` to the local dev URL), then use `preview_snapshot` and the interaction tools. Keep using the same tab.

Check the surfaces that apply with `preview_resize`:
- Desk: `1440x900` (light and dark)
- Phone width: `390x844` (light and dark)

## Verify and retain

Exercise the affected flow end to end and capture the state that proves it works. Actually inspect the rendered result as a learner or author using the feature: check layout, visual hierarchy, alignment, keyboard flow, and smooth scrolling (DECISIONS N41: animate only `transform` and `opacity`, Paint near 0 while scrolling). Iterate on anything that feels awkward or unfinished before handing back.

Keep the server, state, and panel available while the user inspects or iterates. An assistant turn ending is not teardown. Stop only processes you started, using retained terminal sessions or captured PIDs. Never kill processes by pattern (`pkill -f`, `pgrep | kill`).

## Wait for the owner's go

A change people will see goes from Dev to everybody only after the owner has looked. When Dev shows it and the next step is theirs, do not end on a message alone, and never go on without them:

1. Send the link, with the page to open and what to look at.
2. Start this in the background: `while curl -sfo /dev/null -m 10 http://localhost:<port>/; do sleep 30; done`. It ends only if Dev stops, which wakes you to start it again.
3. Call the wait tool with that task: in T3 Code `t3_background_wait` with `taskIds: ["<id>"]` and `needsUserAction: true`. The thread then says that it waits for the owner.
4. On their go, stop that task, call the tool with `waiting: false`, merge, and release as [deploy-syntax](../deploy-syntax/SKILL.md) says. On anything else, change it and wait again.

Dev listens on the network so another device can open the printed Network URL. Keep tokens and credentials out of screenshots, commits, and replies.
