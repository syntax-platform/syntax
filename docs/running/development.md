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
| `npm run dev` | The app, on port 5189. States, in the menu, opens the sign-in and welcome screens again and empties the account. |
| `npm run dev:website` | This website and its pages, on port 5194. |
| `npm run dev:docs` | These docs, on port 5196. They are not published for now. |

The course server runs on its own; `server/README.md` says how.

## Dev, Beta and the Public Site

A copy on your own computer is Dev, and its top bar is near-black space in teal, with faint blueprint lines. Beta's is the same night in violet. The public site's bar is plain.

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
