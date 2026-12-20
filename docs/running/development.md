---
title: Working on Syntax
description: Run it, test it and build it on your own computer.
---

You need Node 26 and npm.

```sh
git clone https://github.com/syntax-platform/syntax
cd syntax
npm ci
```

`npm ci` also downloads Syntax's own courses from the [official course repository](https://github.com/syntax-platform/syntax-official-extensions/tree/main/courses) into `courses/`, once per computer. `npm run courses` does it again.

## Run It

| Command | What opens |
|---|---|
| `npm run dev` | The app, on port 5189. Add `VITE_SYNTAX_SAMPLES=1` in front to see the sample courses. |
| `npm run dev:website` | This website and its pages, on port 5194. |
| `npm run dev:docs` | These docs, on port 5196. |

The course server runs on its own; `server/README.md` says how.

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

`build` makes one folder, `dist/`: the website at its top, the docs in `dist/docs/` and the app in `dist/app/`. `preview` serves that folder the way it will be hosted, on port 5195, so you can open the website and the app together. Where they live is decided by one setting; see [Addresses](./addresses.md).

## Before a Pull Request

Read `AGENTS.md` at the top of the repository. It is short, and it lists the few rules that protect learners' progress and the project.
