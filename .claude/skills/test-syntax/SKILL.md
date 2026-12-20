---
name: test-syntax
description: Test Syntax in a browser against Dev's own account and saved data, on a desk and at phone width. Use for browser verification, for reaching a screen in a given state, and for screenshots of a change. Use test-syntax-phone for a real phone or simulator.
---

# Test Syntax in a browser

Use the built-in Browser panel (`preview_*` tools) for verification. Follow the recovery steps below before
declaring it unavailable. Without those tools, use the repository's own `playwright-core` with Chrome; do not
install another automation system. For a phone, use [test-syntax-phone](../test-syntax-phone/SKILL.md).

## Start the app

Reuse this task's healthy dev server. Otherwise run `npm run dev` from the repository root and retain its
terminal session. Read the actual port from its output: the main checkout uses 5189 and every worktree has a
port of its own, so several can run at once. `npm run dev -- --port <port>` chooses one.

Dev opens signed in as its own account. What it saves in the browser is kept apart from any real account's
(`src/site/core/dev/devHomeScript.ts`), and its course server keeps its data in the checkout's ignored
`.syntax-dev`. Never press Use a Real Account in a test unless signing in is what you are testing.

To test a build the way it is hosted: `VITE_BASE=/ npm run build`, then
`VITE_BASE=/ PORT=<port> node scripts/serve-dist.mjs`. The app is at `/app/`, and it has Dev's account too.

## Reach a state

Do not click through the app to set up a screen. States opens any of them with real courses: Ctrl and the full
stop, or States in the menu. Every state a screen can be in has a preset (`src/site/core/dev/devStates.ts`);
if yours has none, add it there. For a library of your own making, load `src/site/core/dev/savedWork.ts` into
the page from the dev server, as `scripts/fill.mjs` does.

## Use the Browser panel

Call `preview_status`. If no tab can be automated, call `preview_open`, including when status reports
`available: false` or `tabId: null`. Status can report unavailable simply because no tab exists yet; opening a
tab needs no user action. Stop verification and explain the blocker only if the tools are absent or
`preview_open` reports unavailable or fails.

Open the dev server with `target: { kind: "environment-port", port }`, then use `preview_snapshot` and the
interaction tools. Keep using the same tab. `preview_resize` gives the two sizes every change is judged at,
1440x900 and 390x844; check each in light and dark.

## Verify and retain

Exercise the affected flow and capture the state that proves it works. Actually look at the rendered result
and think as a learner using the feature: check layout, visual hierarchy, alignment, and end-to-end flow, and
iterate on anything that feels awkward or unfinished until you are satisfied before handing back. Keep the
server, state, and panel available while the user inspects or iterates. An assistant turn ending is not
teardown. Stop only processes you started, using retained terminal sessions or captured PIDs.

Dev listens on the network, so anyone on it can open the Network address it prints. Keep credentials out of
screenshots, commits, and replies.
