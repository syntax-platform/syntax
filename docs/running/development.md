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

`npm ci` also downloads Syntax's own courses from the [official course repository](https://github.com/syntax-platform/syntax-official-extensions/tree/main/courses) into `courses/`, once per computer. `npm run courses` does it again.

## Run It

| Command | What opens |
|---|---|
| `npm run dev` | The app, on port 5189, already signed in as the dev account, with the course server beside it in memory. States, in the menu (or Ctrl and the full stop), opens any state a screen can be in, with real courses. |
| `npm run dev:website` | This website and its pages, on port 5194. |
| `npm run dev:docs` | These docs, on port 5196. They are not published for now. |

Dev starts the course server for you, with an in-memory database that starts empty each time, and signs the app in as the dev account: no Clerk, no Postgres. The dev account takes the same path as a real sign-in: the device becomes its own, and the Library waits for the course server before it shows (N149). The first run installs the server's packages (`npm ci --prefix server`). Signing out stays signed out until you press Sign In as the Dev Account. `VITE_SYNTAX_DEV_ACCOUNT=0 npm run dev` uses the real sign-in and whatever server `VITE_SYNTAX_SERVER_URL` names instead. None of this can reach a build: `npm run build` ends by checking that the built app holds no trace of the dev account (`scripts/check-build.mjs`).

The full course server, with Postgres and Clerk, is for the released sites; `server/README.md` says how to run it on its own.

## Dev, Beta and the Public Site

A copy on your own computer is Dev, and its top bar is a teal and blue sky with blueprint lines: day in light mode, night in dark mode. Beta's is violet, with stars. The public site's bar is plain.

The address decides which one it is (`src/site/core/channel.ts`). `VITE_SYNTAX_CHANNEL` (`dev`, `beta` or `stable`) decides it for you: `VITE_SYNTAX_CHANNEL=stable npm run dev` shows the plain bar.

## Check It

```sh
npx tsc -b            # types
npm run test:changed  # only the tests your change reaches
npm test              # every test
```

## Build It

```sh
npm run build
npm run preview
```

`build` makes one folder, `dist/`: the website at its top and the app in `dist/app/`. It clears the folder first, so a build that stops halfway never leaves an older version to be served. `preview` serves that folder the way it will be hosted, on port 5195, so you can open the website and the app together. It prints the commit each was built from, and says Syntax is being built while either is missing. Where they live is decided by one setting; see [Addresses](./addresses.md).

## Before a Pull Request

Read `AGENTS.md` at the top of the repository. It is short, and it lists the few rules that protect learners' progress and the project.
