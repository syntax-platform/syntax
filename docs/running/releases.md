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
| Course server | Railway `beta` (`api-beta.syntax1.one`) | Railway `production` (`api.syntax1.one`) |
| On GitHub | A prerelease titled `Syntax Beta 0.1.1-beta.20261221.42 (commit)` | The Latest release, titled `Syntax v0.1.1` |

Both websites sign in to `api.syntax1.one`, so a person's account, courses, progress and AI connections are the same on Beta and Stable. The Railway `beta` server has a database of its own: it is where a new server and its database changes run first, before a Stable release puts them on `api.syntax1.one`.

Numbers started again from 0 on 2026-12-21. The first Stable is `v0.1.0`. After a Stable, the next Betas aim at one patch more (`0.1.1`). To aim higher, raise `version` in `package.json` in a pull request, or type a version when starting Stable.

## Release Stable

1. Open the newest Beta at `beta.syntax1.one` and check it.
2. On GitHub, open **Actions, Release, Run workflow**, keep the branch `main`, choose `stable`, and leave the version empty (or type one, such as `0.2.0`).
3. The run tests the site and the server, deploys the server, waits for it, deploys both websites, then publishes the release. What's New shows it from the next build.

Starting Stable is the owner's decision. Agents never start it, push a `v` tag, or deploy production by hand without the owner's yes.

## Every release checks itself

- The site's tests and the server's tests pass on the release's commit first.
- The server is told its release in `server/build.json`, and the run waits until `/health` names that release. `curl https://api.syntax1.one/health` shows what is live; `"release": null` means the server was put up by hand, not by a release.
- The websites carry their commit in `<meta name="syntax-build">`, and **Settings, About** shows the release.
- A release is published only after its deploys succeed, so a published release is always live.
- A Beta run that is re-run late never deploys over a newer Beta.
- **Run workflow** with `preview` tests the whole workflow from any branch: it makes a draft release and deploys nothing. Delete the draft afterwards.

To stop the Beta that each merge makes, set the repository variable `PAUSE_BETA` to `true`. Betas started by hand still run.

## Main is protected

Changes reach `main` only by pull request, and only once the one check called **CI** passes (`.github/workflows/ci.yml`). No review is required yet, because the owner works alone with agents. When Stable has users, turn on **Require approvals** in the `main` branch rule.

There are no Railway environments per pull request. The server is deployed by this workflow, not by Railway watching GitHub, and each such environment would be a server and a database to pay for. Pull requests already get a website preview (`.github/workflows/preview.yml`).

## Set up once

Each GitHub environment holds a Railway project token for its own Railway environment only, so a Beta can never deploy production:

| GitHub environment | Secret | Railway token for |
|---|---|---|
| `syntax-beta` | `RAILWAY_TOKEN` | project `syntax`, environment `beta` |
| `production` | `RAILWAY_TOKEN` | project `syntax`, environment `production` |

Make each token in Railway under **Project Settings, Tokens**. The Cloudflare secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and the variables `SYNTAX_PROD_SERVER_URL`, `SYNTAX_BETA_SERVER_URL`, `SYNTAX_BETA_ORIGIN` and `VITE_CLERK_PUBLISHABLE_KEY` are repository-wide.

## Old releases

Releases made before the numbers started again are kept, titled `Old system: ...`, marked as prereleases and moved to tags under `old/` (for example `old/v0.2.0`). They are never Latest, never counted by `scripts/release.mjs`, and never shown in What's New.
