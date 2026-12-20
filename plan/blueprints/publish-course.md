# Putting the course tool on npm

So an AI anywhere can make a Syntax course with one line, `npx -y @syntax-platform/course <command>`, and a person can try it with `npx @syntax-platform/course play <file>`. A leaf part: nothing in Syntax is built on the published copy; the app and the server keep using `packages/course` from the repository.

## What is published

One package, `@syntax-platform/course`, from `packages/course`: the course core (the library the app and server import) and the `syntax-course` command (its only bin, so `npx` runs it). It is under the Apache License 2.0 (the owner's choice for the tool alone; the rest of Syntax has no licence yet), with `LICENSE` and a `NOTICE` that anyone passing it on must keep. It also ships `skills/make-a-syntax-course/SKILL.md`, the skill an AI reads first, beside the code it describes so the two always match. A `skills/` folder of `SKILL.md` files at the package root is the convention the skill tools read ([skills-npm proposal](https://github.com/antfu/skills-npm/blob/main/PROPOSAL.md)). T3 Code does the same for a tool its app uses: its repository skill only says where the installed package keeps the real one.

The scope is the GitHub organisation's name, so the name on npm and the repository match and nobody can take a look-alike inside it.

## How a version goes out

`.github/workflows/publish-course.yml` runs on every push to `next` that touches `packages/course`. If npm already has the version in `package.json`, it stops and says so. If not, it tests the package and publishes it. A new version is therefore a pull request that raises the number, reviewed like any other. No tags (a `v` tag would start `release.yml`), no button, no stored token.

npm trusts the workflow file itself ([trusted publishing](https://docs.npmjs.com/trusted-publishers/)): GitHub signs the run in, npm checks it is this file in this repository in the `npm` environment, and adds a public record of which commit built it. The `npm` environment admits only `next`.

## Setting it up, once

npm will only trust a workflow for a package that exists, so the first version goes from the owner's machine:

1. The owner signs in to npm (`npm login`, in a browser) with two-step sign-in on, and makes the free organisation `syntax-platform` on npmjs.com.
2. `npm publish --auth-type=web` in `packages/course`, from a clean build, confirmed in the browser. It must run in a terminal: without one npm hides the link and stops. Done for 0.1.0 on 2026-12-20. npm also lists `0.0.0-stage`, its own placeholder made when a package is first created; it is not ours to remove.
3. When the pull request that first raises the version is ready to merge: `npm trust github @syntax-platform/course --file publish-course.yml --repo syntax-platform/syntax --env npm --allow-publish`, confirmed in the browser. A trust that has not published within two days lapses and is made again, so it is made then, not before.
4. In GitHub, the `npm` environment, limited to `next` (made 2026-12-19).

## Edge cases

- `npm view` failing for a network reason reads as "not published", and `npm publish` then refuses the existing version loudly. Nothing is published twice.
- An older `dist/` could hold files whose source is gone, so the first publish is from a fresh build; the workflow always starts fresh.

## Other ways

- **An unscoped `syntax-course` package.** A shorter `npx` line, but a second name for one thing, and it would mean renaming the package across the app and server, or a launcher package to keep in step.
- **A separate repository for the tool.** The tool and the core are one package used by the app and the server in this repository; a second repository would copy it.
- **A token in the repository's secrets.** It can leak and expires; trusted publishing has neither problem.
- **Publishing on a tag.** `v` tags belong to `release.yml`; a raised version number needs nothing else.

## Tested by

`npm pack` and an install of the tarball in an empty folder on Node 22: `new`, `check`, `check --json` and the shipped skill. The workflow is checked as YAML; it has not run.
