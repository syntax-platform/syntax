---
title: Releasing Syntax
description: How Beta and Stable are numbered, built, deployed and checked.
---

Syntax releases the way T3 Code does: every change becomes a numbered Beta by itself, and Stable is a Beta the owner chooses to promote. One workflow, `.github/workflows/release.yml`, does all of it, and `scripts/release.mjs` decides each number.

| | Beta | Stable |
|---|---|---|
| Made | By itself, from every merge to `main` | When the owner starts it |
| Number | `v0.1.1-beta.20261221.42`: the next Stable's number, the day, the run | `v0.1.1` |
| Commit | The merge | The commit the newest Beta shipped, so Stable only ships what Beta already ran |
| Website | `beta.syntax1.one` | `app.syntax1.one` and `syntax1.one` |
| Course server | Railway `beta` (`api-beta.syntax1.one`), which follows `main` | Railway `production` (`api.syntax1.one`), which follows the branch `stable` |
| On GitHub | A prerelease titled `Syntax Beta 0.1.1-beta.20261221.42 (commit)` | The Latest release, titled `Syntax v0.1.1` |

Both websites sign in to `api.syntax1.one`, so a person's account, courses, progress and AI connections are the same on Beta and Stable. The Railway `beta` server has a database of its own: it is where a new server and its database changes run first, before a Stable release puts them on `api.syntax1.one`.

Numbers started again from 0 on 2026-12-21. The first Stable is `v0.1.0`. After a Stable, the next Betas aim at one patch more (`0.1.1`). To aim higher, raise `version` in `package.json` in a pull request, or type a version when starting Stable. A new look, a new part of Syntax or a new database shape raises the middle number; fixes raise only the last.

Beta and Stable ship the same commit, so a design still being tried is a Lab with `rollout: 'beta'` in `src/site/core/labs.ts`: on by default in Beta and Dev, and off by default in Stable (learners on either channel can still toggle it in Settings -> Labs).

## Release Stable

1. Open the newest Beta at `beta.syntax1.one` and check it.
2. On GitHub, open **Actions, Release, Run workflow**, keep the branch `main`, choose `stable`, and leave the version empty (or type one, such as `0.2.0`).
3. The run tests the site and the server, writes the release notes into the build (for both Beta and Stable), deploys the server, waits for it, deploys both websites, then publishes the release with those same notes. What's New includes each update in its own build, so returning learners see it right away.

Starting Stable is the owner's decision. Agents never start it, push a `v` tag, or deploy production by hand without the owner's yes.

## Classic, the design before this one

Settings, General, **Design** opens Classic: Stable 0.2.1 (commit `0cecb74a`), built once and served beside Syntax at `/classic/` on the same address, so the account and everything saved in the browser are the same. Its source is not on `main`. `scripts/classic.mjs` holds how it was made and what is written into its page while it is put in place.

- The build is `syntax-classic-0.2.1.tar.gz` on the GitHub prerelease `classic-0.2.1`. Without that file a release stops. To carry no Classic any more, take **Fetch Classic** and `SYNTAX_CLASSIC` out of `release.yml`: whoever had chosen it is back in today's Syntax.
- As long as Classic is served, the course server keeps answering what Stable 0.2.1 asks it, and `syntax.course.state.v1` and `syntax.site.extensions.v1` keep their shape: a field may be added, never renamed.
- To try it: `SYNTAX_CLASSIC=<the file> npm run build`, then `npm run preview`. Dev and pull request previews do not carry it, so the row is not in their Settings.

## Every release checks itself

- The site's tests and the server's tests pass on the release's commit first.
- Railway builds the server from GitHub and tells it its commit. The run waits until `/health` reports the release's commit (on Beta, that commit or a newer one from `main`). `curl https://api.syntax1.one/health` shows what is live; `"commit": null` means the server was uploaded by hand.
- The websites carry their commit in `<meta name="syntax-build">`. The run waits until each one serves the release's commit. **Settings, About** shows the release.
- A release is published only after its deploys succeed, so a published release is always live.
- A Beta run that is re-run late never deploys over a newer Beta.
- **Run workflow** with `preview` tests the whole workflow from any branch: it makes a draft release and deploys nothing. Delete the draft afterwards.

To stop the Beta that each merge makes, set the repository variable `PAUSE_BETA` to `true`. Betas started by hand still run.

## The MCP's own repository

[syntax-platform/syntax-mcp](https://github.com/syntax-platform/syntax-mcp) holds the MCP by itself, so anyone can run it. Nothing is edited there: `.github/workflows/mcp.yml` writes it.

- A merge that changes the MCP updates its `main`. A Stable release updates its `stable`, with a tag of the same version.
- Before sending, the run installs the published form, tests it, and has a real MCP client make a course through it, on this server and on Stable's. If any of that fails, nothing is sent and the run is red.
- Each commit there ends with `Syntax-Commit`, the commit it came from.
- **Actions, MCP, Run workflow** is a dry run. Type a version to try a Stable release.

It pushes with a deploy key that can write to that repository only. To replace or remove it: delete the key under **syntax-mcp, Settings, Deploy keys**, and the secret `SYNTAX_MCP_DEPLOY_KEY` under **syntax, Settings, Secrets and variables, Actions**.

## Main is protected

Changes reach `main` only by pull request, and only once the one check called **CI** passes (`.github/workflows/ci.yml`). No review is required yet, because the owner works alone with agents. When Stable has users, turn on **Require approvals** in the `main` branch rule.

There are no Railway environments per pull request: each would be a server and a database to pay for, and pull requests already get a website preview (`.github/workflows/preview.yml`).

## How the server is deployed

Railway deploys `syntax-server` from GitHub by itself, so no Railway key is kept anywhere:

| Railway environment | Follows | Moved by |
|---|---|---|
| `beta` | `main` | Every merge |
| `production` | the branch `stable` | Only the Stable release, which pushes its commit to `stable` |

Never push to `stable` by hand: that is a production deploy. Railway's GitHub link belongs to the owner's Railway account, which must stay connected to GitHub. The Cloudflare secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and the variables `SYNTAX_PROD_SERVER_URL`, `SYNTAX_BETA_SERVER_URL`, `SYNTAX_BETA_ORIGIN` and `VITE_CLERK_PUBLISHABLE_KEY` are repository-wide.

## Old releases

Releases made before the numbers started again are kept, titled `Old system: ...`, marked as prereleases and moved to tags under `old/` (for example `old/v0.2.0`). They are never Latest, never counted by `scripts/release.mjs`, and never shown in What's New.
