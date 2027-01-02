---
title: Working on Syntax
description: Run it, test it and build it on your own computer.
---

You need Node 26 and npm. The website's own tool refuses some older versions, so `npm run build` and `npm run dev:website` use a newer Node installed on the computer when the one running is too old.

```sh
git clone https://github.com/syntax-platform/syntax
cd syntax
npm ci
```

`npm ci` also downloads Syntax's own courses from the [official course repository](https://github.com/syntax-platform/syntax-official-extensions/tree/main/courses) into `courses/`, once per computer. `npm run courses` does it again. For a second copy of the repository on the same computer, `npm run setup` is quicker: it takes what is already installed in another copy.

## Run It

| Command | What opens |
|---|---|
| `npm run dev` | The app, on port 5189 (a git worktree gets a port of its own), already signed in as Dev's own account, with the course server beside it. Dev, in the menu (or Ctrl and the full stop from anywhere, a lesson and the sign-in screen too), is a page of its own at `/dev`: which copy this is, any state a screen can be in, the courses put in, everything that can be chosen, and the logs. The same press goes back to where you were. |
| `npm run dev:set` | Nothing: it lists all that can be chosen in Dev, which is the parts only some versions have, Labs and every setting. `npm run dev:set theme dark` changes one, and open pages follow. |
| `VOICE_URL=http://127.0.0.1:8880 npm run dev` | `server/voice/serve.py` running on that port. The robot in a lesson speaks, and **Voice** at the foot of `/dev/setup` says any words with any setting. What sounds right goes in `server/voice/profile.json`. |
| `npm run dev:course my.syntax` | Nothing: it checks a course you wrote, puts it in Dev and prints a link to every lesson, and one to How It Was Made. |
| `npm run dev:website` | The landing page and the changelog, on port 5194. |

Dev has an account and saved data of its own, in the browser and on its course server, apart from any real account: no Clerk, no Postgres. That is true of a build you make on your own computer too. The course server keeps its data in `.syntax-dev/`; delete that folder to start again. The first run installs the server's packages (`npm ci --prefix server`). Signing out stays signed out until you press Sign In as the Dev Account.

To test signing in, press Use a Real Account on the Dev page. It lasts for that tab, and needs `VITE_CLERK_PUBLISHABLE_KEY`. Pressing any state goes back to Dev's own account and leaves the real one as it is.

None of this is in a Beta or public build, which `npm run build` checks as it ends (`scripts/check-build.mjs`). A build made for a site must say its channel, below.

The full course server, with Postgres and Clerk, is for the released sites; `server/README.md` says how to run it on its own.

## Dev, Alpha, Beta and Stable

A copy on your own computer is Dev, and its top bar is a teal and blue sky with blueprint lines: day in light mode, night in dark mode. Alpha's is a sunrise, Beta's is violet, with stars, and Stable's is plain.

The address decides which one it is (`src/site/core/channel.ts`). `VITE_SYNTAX_CHANNEL` (`dev`, `alpha`, `beta` or `stable`) decides it for you: `VITE_SYNTAX_CHANNEL=stable npm run dev` shows the plain bar.

## Check It

```sh
npx tsc -b            # types
npm run test:changed  # only the tests your change reaches
npm run check         # types and tests of every part your change touches
npm test              # every test
```

To compare the speed of two builds, `node scripts/measure.mjs --phone --dist <new build> --against <old build>`. A pull request that touches the app gets the same comparison with `main` as a comment.

## Build It

```sh
npm run build
npm run preview
```

`build` makes one folder, `dist/`: the website at its top and the app in `dist/app/`. It clears the folder first, so a build that stops halfway never leaves an older version to be served. `preview` serves that folder the way it will be hosted, on port 5195, so you can open the website and the app together. It prints the commit each was built from, and says Syntax is being built while either is missing. Where they live is decided by one setting; see [Addresses](./addresses.md).

## Before a Pull Request

Read `AGENTS.md` at the top of the repository. It is short, and it lists the few rules that protect learners' progress and the project.
