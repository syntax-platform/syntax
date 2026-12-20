# Syntax's courses from the official repository

The owner: "Why are Syntax course files in the code? Starter courses should live in the official repo." Syntax's eight Library courses and its starter course now live in `courses/` of [syntax-official-extensions](https://github.com/syntax-platform/syntax-official-extensions) (its pull request 11 brought them). A leaf part: the readers of `courses/` are unchanged.

## What it is

- `courses/official.json`, kept in this repository: the official repository, one commit of it, and each file's SHA-256.
- `scripts/courses.mjs`: puts exactly those files in `courses/`. Plain Node with no packages. A file already there with the right hash is left; otherwise it comes from the cache (`~/.cache/syntax/courses/<sha256>`, or under `XDG_CACHE_HOME`), otherwise from `raw.githubusercontent.com` at that commit, checked against its hash. `--update [ref]` names the newest commit of the official repository (or the ref given) and lists its course files. A `.syntax` file in `courses/` that is not listed is reported, never deleted.
- It runs from `npm ci` (`postinstall`), from `npm run courses`, and in CI before the course core's and the server's jobs, which install on their own.
- `vite.config.ts` stops Dev, the build and the tests with "Run: npm run courses" when the files are missing, because an app with no courses opens with an empty Library and no error.
- `/courses/**/*.syntax` is ignored by git.

## Why this way

Ranked by what it can do, how reliably, how simply:

- **A pinned list of hashes, fetched on install (chosen).** Every reader keeps its path; the release workflow, which must not be edited, already runs `npm ci`. Builds are the same every time, offline after the first install, and a changed or missing file is refused.
- **A git submodule.** No script, but every checkout and worktree must init it, and the release workflow's checkout does not, so the live site would build with no courses.
- **Loading the courses in the browser from the official repository.** A fix reaches learners without a release, but the Library would depend on GitHub answering, tests would need a second copy, and a course could change under a learner's saved place without Syntax's tests ever seeing it.
- **An npm package from the git repository.** Needs a `package.json` there, downloads the whole repository's extensions too, and three separate installs (the app, the course core, the server) would each need it.

## Moving to a new version of the courses

Change the course in the official repository and merge it there. Then here: `npm run courses -- --update`, run the tests (they play every official course), and open a pull request with the new `courses/official.json`. Course ids never change: saved progress is kept by them.

## Traps

- The list names `89741e05`, the merge of the official repository's pull request 11 on `main` (2026-12-20). A course changed there reaches Syntax only when `npm run courses -- --update` is run and committed.
- Checking out an older commit that still tracks the course files, over a checkout that downloaded them, makes git refuse to overwrite them. Delete `courses/*.syntax` and `courses/starters/`, then check out.
- `raw.githubusercontent.com` without a token is enough: nine files, once per machine.

## Tested by

Every test that reads an official course (the real-courses tests, the course core's lesson test, the server's reference and outline tests) reads the downloaded files, so a missing or changed file fails them. By hand: files removed and put back from the cache with no download; `--update` against the pull request's branch gave the same nine hashes; a wrong hash is refused.
